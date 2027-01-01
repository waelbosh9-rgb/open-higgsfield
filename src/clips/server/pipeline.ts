import { readdirSync, rmSync } from "node:fs";
import path from "node:path";

import Anthropic from "@anthropic-ai/sdk";

import { pickFromSignals, type Limits, type Moment } from "../engine/moments.ts";
import type { Clip, Project, ProjectOptions, Source, Stage, Transcript } from "../types.ts";
import { pickWithClaude } from "./brain.ts";
import { FFMPEG, PROJECT_SLOTS, readJson, RENDER_SLOTS, secret, writeJson } from "./config.ts";
import { createLimiter, run, ToolError } from "./exec.ts";
import { renderClip } from "./render.ts";
import { condense, readSignals } from "./signals.ts";
import { fetchLink, probe, type Fetched } from "./source.ts";
import {
  abortSignal,
  addProject,
  clipFile,
  getProject,
  loadTranscript,
  newId,
  projectDir,
  save,
  saveTranscript,
  sourceFile,
} from "./store.ts";
import { transcribe } from "./voice.ts";

const shared = globalThis as typeof globalThis & {
  __clipsQueues?: { projects: ReturnType<typeof createLimiter>; renders: ReturnType<typeof createLimiter> };
};
const queues = (shared.__clipsQueues ??= {
  projects: createLimiter(PROJECT_SLOTS),
  renders: createLimiter(RENDER_SLOTS),
});

export function createProject(source: Partial<Source> & { kind: Source["kind"] }, options: ProjectOptions): Project {
  const project: Project = {
    id: newId(),
    createdAt: Date.now(),
    options,
    source: {
      url: null,
      title: source.url ?? "Video",
      author: null,
      platform: "",
      license: null,
      duration: 0,
      width: 0,
      height: 0,
      hasAudio: true,
      ...source,
    },
    stage: "queued",
    progress: 0,
    error: null,
    notes: [],
    pickedBy: null,
    language: null,
    topic: null,
    signals: null,
    clips: [],
  };
  addProject(project);
  return project;
}

function explain(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return "The Claude key was not accepted.";
  if (error instanceof Anthropic.RateLimitError) return "Claude is over its rate limit.";
  if (error instanceof Anthropic.APIConnectionError) return "Claude could not be reached.";
  if (error instanceof Anthropic.APIError) return `Claude answered with an error (${error.status ?? "unknown"}).`;
  if (error instanceof ToolError) {
    if (error.killed) return "The server ran out of memory. Give it more, or choose 1080p instead of 4K.";
    if (/No space left/i.test(error.stderr)) return "The server's disk is full. Delete old videos and try again.";
    const last = error.stderr.trim().split("\n").at(-1);
    return last ? `${error.message}: ${last.slice(0, 200)}` : error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong";
}

/** Start or restart a project in the background. */
export function startProject(project: Project): void {
  project.stage = "queued";
  project.progress = 0;
  project.error = null;
  project.notes = [];
  project.clips = [];
  save(project);
  const signal = abortSignal(project.id);
  void queues.projects(() => work(project, signal)).catch((error: unknown) => {
    if (signal.aborted) return;
    console.error(`[clips] ${project.id}`, error instanceof ToolError ? `${error.message} ${error.stderr}` : error);
    project.stage = "failed";
    project.error = explain(error);
    save(project);
  });
}

async function work(project: Project, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  const { options } = project;
  const dir = projectDir(project.id);
  const stage = (next: Stage) => {
    project.stage = next;
    project.progress = 0;
    save(project);
  };

  const { file, replay, captions } = await getSource(project, dir, signal, stage);
  checkRights(project);
  signal.throwIfAborted();

  /* Listening, watching and transcribing do not need each other. */
  stage("listening");
  const [signals, transcript] = await Promise.all([
    readSignals(file, project.source.duration, project.source.hasAudio, replay ?? null, signal).then((s) => {
      project.signals = condense(s);
      if (project.stage === "listening") stage("watching");
      return s;
    }),
    hear(project, file, dir, captions, signal),
  ]);

  stage("picking");
  const limits: Limits = {
    count: options.count,
    minSeconds: options.minSeconds,
    maxSeconds: options.maxSeconds,
    duration: project.source.duration,
  };
  let moments: Moment[] | null = null;
  if (secret("anthropicApiKey") && transcript && transcript.words.length >= 20) {
    try {
      const picked = await pickWithClaude({ source: project.source, options, transcript, signals, limits }, signal);
      moments = picked.moments;
      project.language = picked.language;
      project.topic = picked.topic;
      project.pickedBy = "claude";
    } catch (error) {
      if (signal.aborted) throw error;
      project.notes.push(`${explain(error)} Moments were picked from sound and picture instead.`);
    }
  }
  if (!moments) {
    moments = pickFromSignals(signals, transcript, limits, project.source.title);
    project.pickedBy = "signals";
    project.language ??= transcript?.language ?? null;
    if (options.language !== "auto" || options.audience) {
      project.notes.push("Titles and descriptions stay in the video's own words. Writing for another language, dialect or country needs a Claude key and speech in the video.");
    }
  }

  const credit = options.rights !== "mine" && project.source.url
    ? `Credit: ${project.source.author ?? project.source.title} ${project.source.url}`
    : "";
  project.clips = moments.map((moment) => ({
    id: newId(),
    start: moment.start,
    end: moment.end,
    score: moment.score,
    reasons: moment.reasons,
    hook: moment.hook,
    title: moment.title,
    description: [moment.description, credit].filter(Boolean).join("\n\n"),
    hashtags: moment.hashtags,
    reframe: options.reframe,
    captions: options.captions,
    showHook: options.hook,
    enhance: options.enhance,
    status: "queued",
    progress: 0,
    error: null,
    version: 0,
    publications: [],
  }));
  stage("cutting");
  await Promise.all(project.clips.map((clip) => cut(project, clip, signal)));
  signal.throwIfAborted();
  project.stage = "ready";
  project.progress = 1;
  save(project);
}

async function getSource(project: Project, dir: string, signal: AbortSignal, stage: (s: Stage) => void) {
  const saved = path.join(dir, "fetched.json");
  const existing = sourceFile(project.id);
  if (existing && (project.source.kind === "file" || readJson(saved))) {
    Object.assign(project.source, await probe(existing, signal));
    const kept = readJson<Pick<Fetched, "replay" | "captions">>(saved);
    return { file: existing, replay: kept?.replay ?? null, captions: kept?.captions ?? null };
  }
  if (!project.source.url) throw new Error("The video file is missing. Upload it again.");
  stage("fetching");
  /* Leftovers of an earlier attempt could be mistaken for the finished file. */
  for (const name of readdirSync(dir)) {
    if (/^(source|captions)\./.test(name)) rmSync(path.join(dir, name), { force: true });
  }
  const fetched = await fetchLink(
    project.source.url,
    dir,
    project.options,
    signal,
    (about) => {
      Object.assign(project.source, about);
      save(project);
    },
    (fraction) => {
      project.progress = fraction;
    },
  );
  project.source = fetched.source;
  writeJson(saved, { replay: fetched.replay, captions: fetched.captions });
  return fetched;
}

export const NOT_CC =
  "The site does not list this video as Creative Commons, so publishing is locked. Change the rights if you have permission.";

const refetching = new Map<string, Promise<string>>();

function refetch(project: Project, signal: AbortSignal): Promise<string> {
  const running = refetching.get(project.id);
  if (running) return running;
  const job = getSource(project, projectDir(project.id), signal, () => {})
    .then(({ file }) => file)
    .finally(() => refetching.delete(project.id));
  refetching.set(project.id, job);
  return job;
}

/** "Creative Commons" is a fact the site states, so it is checked, not taken on
    trust. The other answers are the person's own to give. */
export function checkRights(project: Project): void {
  if (project.options.rights !== "cc" || project.source.kind === "file") return;
  if (/creative commons|cc[ -]by|public domain/i.test(project.source.license ?? "")) return;
  project.options.rights = "unsure";
  project.notes.push(NOT_CC);
}

/** The sound on its own, lifted out as it is where the format allows. Encoding
    it again takes longer on a long video than transcribing it does. */
async function speechTrack(file: string, dir: string, signal: AbortSignal): Promise<string> {
  const lift = async (name: string, codec: string[]) => {
    const audio = path.join(dir, name);
    await run(FFMPEG, ["-v", "error", "-y", "-i", file, "-map", "0:a:0", ...codec, audio], { signal });
    return audio;
  };
  for (const name of ["speech.m4a", "speech.ogg"]) {
    try {
      return await lift(name, ["-c:a", "copy"]);
    } catch {
      signal.throwIfAborted();
    }
  }
  return lift("speech.mp3", ["-ac", "1", "-ar", "16000", "-b:a", "48k"]);
}

async function hear(
  project: Project,
  file: string,
  dir: string,
  captions: Transcript | null,
  signal: AbortSignal,
): Promise<Transcript | null> {
  const known = loadTranscript(project.id);
  if (known && (known.source === "elevenlabs" || !secret("elevenlabsApiKey"))) return known;
  let transcript = captions;
  if (project.source.hasAudio && secret("elevenlabsApiKey")) {
    try {
      transcript = await transcribe(await speechTrack(file, dir, signal), signal);
    } catch (error) {
      if (signal.aborted) throw error;
      project.notes.push(`${explain(error)} ${captions ? "The site's own captions were used." : "There are no captions."}`);
    } finally {
      for (const name of readdirSync(dir)) {
        if (name.startsWith("speech.")) rmSync(path.join(dir, name), { force: true });
      }
    }
  } else if (!captions && project.source.hasAudio) {
    project.notes.push("Captions need an ElevenLabs key for this video, because the site has none to read.");
  }
  if (!transcript || transcript.words.length === 0) return transcript;
  project.language = transcript.language;
  saveTranscript(project.id, transcript);
  return transcript;
}

async function cut(project: Project, clip: Clip, signal: AbortSignal): Promise<void> {
  await queues.renders(async () => {
    if (signal.aborted) return;
    clip.status = "rendering";
    clip.progress = 0;
    clip.error = null;
    save(project);
    try {
      /* The source may have been dropped to make room; bring it back. */
      const file = sourceFile(project.id) ?? (await refetch(project, signal));
      const { note } = await renderClip({
        file,
        source: project.source,
        clip,
        aspect: project.options.aspect,
        transcript: loadTranscript(project.id),
        output: clipFile(project.id, clip.id, "mp4"),
        poster: clipFile(project.id, clip.id, "jpg"),
        workDir: path.join(projectDir(project.id), `work-${clip.id}`),
        signal,
        onProgress: (fraction) => {
          clip.progress = fraction;
        },
      });
      if (note && !project.notes.includes(note)) project.notes.push(note);
      clip.status = "ready";
      clip.progress = 1;
      clip.version += 1;
    } catch (error) {
      if (signal.aborted) return;
      console.error(`[clips] ${project.id}/${clip.id}`, error instanceof ToolError ? `${error.message} ${error.stderr}` : error);
      clip.status = "failed";
      clip.error = explain(error);
    }
    save(project);
  });
}

export function recut(project: Project, clip: Clip): void {
  clip.status = "queued";
  clip.progress = 0;
  clip.error = null;
  save(project);
  void cut(project, clip, abortSignal(project.id));
}

export function isBusy(id: string): boolean {
  const project = getProject(id);
  return Boolean(project && project.stage !== "ready" && project.stage !== "failed");
}
