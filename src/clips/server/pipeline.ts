import { existsSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import Anthropic from "@anthropic-ai/sdk";

import { pickFromSignals, type Limits, type Moment } from "../engine/moments.ts";
import type { Clip, Project, ProjectOptions, Source, Stage, Transcript } from "../types.ts";
import { pickWithClaude } from "./brain.ts";
import { FFMPEG, LEAN, PROJECT_SLOTS, readJson, RENDER_SLOTS, secret, writeJson } from "./config.ts";
import { createLimiter, run, ToolError } from "./exec.ts";
import { renderClip } from "./render.ts";
import { condense, readSignals } from "./signals.ts";
import { DISK_FULL, fetchLink, fetchSection, probe, RefusedError, type Fetched } from "./source.ts";
import {
  abortSignal,
  addProject,
  clipFile,
  freeBytes,
  getProject,
  loadTranscript,
  newId,
  projectDir,
  save,
  saveTranscript,
  shelveClips,
  sourceFile,
  takeUnfinished,
} from "./store.ts";
import { CannotTranslate, subtitlesFor } from "./translate.ts";
import { transcribe } from "./voice.ts";

const shared = globalThis as typeof globalThis & {
  __clipsQueues?: Record<"projects" | "cuts" | "renders", ReturnType<typeof createLimiter>>;
};
const queues = (shared.__clipsQueues ??= {
  projects: createLimiter(PROJECT_SLOTS),
  /* Sites hand out a piece at about playing speed, so the pieces are fetched
     side by side and wait for their turn to be cut. Not more than a few: a
     server that asks for much at once is soon taken for a robot. */
  cuts: createLimiter(Math.max(3, RENDER_SLOTS + 1)),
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
    if (/No space left/i.test(error.stderr)) return DISK_FULL;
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
  shelveClips(project);
  save(project);
  const signal = abortSignal(project.id);
  /* The slot covers finding the moments only. Cutting has a queue of its own, so
     a slow download does not hold up the next video. */
  void queues.projects(() => work(project, signal)).then(() => finish(project, signal)).catch((error: unknown) => {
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

  const { file, replay, captions, avoid } = await getSource(project, dir, signal, stage);
  checkRights(project);
  if (LEAN && options.maxHeight > 1080) {
    project.notes.push("This server is too small for 4K, so the clips are cut from 1080p.");
  }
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
    project.source.kind === "link" && project.source.hasAudio ? keepSound(project, file, dir, signal) : null,
  ]);

  /* Once the moments can be found, a preview has done its work. */
  if (project.source.preview) rmSync(file, { force: true });

  if (options.listenOnly) {
    project.topic = null;
    stage("cutting");
    return;
  }

  stage("picking");
  const limits: Limits = {
    count: options.count,
    minSeconds: options.minSeconds,
    maxSeconds: options.maxSeconds,
    duration: project.source.duration,
    avoid,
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
  if (options.subtitles) await subtitle(project, signal);
  stage("cutting");
}

async function finish(project: Project, signal: AbortSignal): Promise<void> {
  await Promise.all(project.clips.filter((c) => c.status === "queued").map((clip) => cut(project, clip, signal)));
  signal.throwIfAborted();
  project.stage = "ready";
  project.progress = 1;
  project.resumes = 0;
  save(project);
}

/** Picks up what a restart interrupted: finished clips stay, the rest go on. */
export function resumeAll(): void {
  for (const project of takeUnfinished()) {
    console.info(`[clips] ${project.id} goes on after a restart`);
    const cutting = project.stage === "cutting" || project.stage === "ready";
    if (!cutting) {
      startProject(project);
      continue;
    }
    const signal = abortSignal(project.id);
    void finish(project, signal).catch((error: unknown) => {
      if (signal.aborted) return;
      project.stage = "failed";
      project.error = explain(error);
      save(project);
    });
  }
}

/** Puts every clip's captions in the language asked for. */
async function subtitle(project: Project, signal: AbortSignal): Promise<void> {
  try {
    const edited = await subtitlesFor(project, project.clips, project.options.subtitles, signal);
    project.clips.forEach((clip, i) => (clip.edited = edited[i]));
  } catch (error) {
    if (signal.aborted) throw error;
    project.notes.push(
      error instanceof CannotTranslate
        ? `${error.message} The captions are in the language spoken.`
        : `${explain(error)} The subtitles were not translated.`,
    );
  }
}

/** A refusal usually passes. Rather than hand it to the person, wait and go
    again, twice. */
async function patiently<T>(signal: AbortSignal, job: () => Promise<T>): Promise<T> {
  for (const wait of [20_000, 60_000]) {
    try {
      return await job();
    } catch (error) {
      if (signal.aborted || !(error instanceof RefusedError)) throw error;
      await new Promise((resolve) => setTimeout(resolve, wait));
      signal.throwIfAborted();
    }
  }
  return job();
}

async function getSource(project: Project, dir: string, signal: AbortSignal, stage: (s: Stage) => void) {
  const saved = path.join(dir, "fetched.json");
  const existing = sourceFile(project.id);
  if (existing && (project.source.kind === "file" || readJson(saved))) {
    Object.assign(project.source, await probe(existing, signal));
    const kept = readJson<Pick<Fetched, "replay" | "captions" | "avoid">>(saved);
    return { file: existing, replay: kept?.replay ?? null, captions: kept?.captions ?? null, avoid: kept?.avoid ?? [] };
  }
  if (!project.source.url) throw new Error("The video file is missing. Upload it again.");
  stage("fetching");
  /* Leftovers of an earlier attempt could be mistaken for the finished file. */
  for (const name of readdirSync(dir)) {
    if (/^(source|captions|translated)\./.test(name)) rmSync(path.join(dir, name), { force: true });
  }
  const url = project.source.url;
  const fetched = await patiently(signal, () => fetchLink(
    url,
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
  ));
  project.source = fetched.source;
  writeJson(saved, { replay: fetched.replay, captions: fetched.captions, avoid: fetched.avoid, translated: fetched.translated });
  return fetched;
}

export const NOT_CC =
  "The site does not list this video as Creative Commons, so publishing is locked. Change the rights if you have permission.";

/** "Creative Commons" is a fact the site states, so it is checked, not taken on
    trust. The other answers are the person's own to give. */
export function checkRights(project: Project): void {
  if (project.options.rights !== "cc" || project.source.kind === "file") return;
  if (/creative commons|cc[ -]by|public domain/i.test(project.source.license ?? "")) return;
  project.options.rights = "unsure";
  project.notes.push(NOT_CC);
}

const soundTrack = (id: string) => path.join(projectDir(id), "reference.ogg");

/** A small copy of the sound outlives the video. It places the full-quality
    pieces, now and when a clip is cut again after the video was dropped. */
async function keepSound(project: Project, file: string, dir: string, signal: AbortSignal): Promise<void> {
  const part = path.join(dir, "reference.part.ogg");
  await run(FFMPEG, ["-v", "error", "-y", "-i", file, "-map", "0:a:0", "-ac", "1", "-ar", "8000", "-c:a", "libopus", "-b:a", "16k", "-compression_level", "0", part], { signal });
  renameSync(part, soundTrack(project.id));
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
  /* Listening costs money, so what was heard is kept. Captions cost nothing and
     are taken fresh, in case a better track was chosen this time. */
  const known = loadTranscript(project.id);
  if (known?.source === "elevenlabs") return known;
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
  await queues.cuts(async () => {
    if (signal.aborted) return;
    clip.status = "rendering";
    clip.progress = 0;
    clip.error = null;
    save(project);
    let scratch: string | null = null;
    try {
      const dir = projectDir(project.id);
      /* Every clip still to be cut gets its share of the disk. */
      const waiting = project.clips
        .filter((c) => c.status === "queued" || c.status === "rendering")
        .reduce((sum, c) => sum + c.end - c.start, 0);
      const rate = ((freeBytes(dir) - 30e6) * 0.9 * 8) / waiting - 200e3;
      if (rate < 1e6) throw new Error(DISK_FULL);

      let file = project.source.preview ? null : sourceFile(project.id);
      let seek = clip.start;
      let source = project.source;
      if (!file) {
        if (!source.url) throw new Error("The video file is missing. Upload it again.");
        clip.fetching = true;
        scratch = mkdtempSync(path.join(process.env.CLIPS_TEMP_DIR || tmpdir(), "clips-"));
        const reference = soundTrack(project.id);
        const began = Date.now();
        const from = source.url;
        const into = scratch;
        const section = await patiently(signal, () => fetchSection(
          from,
          into,
          clip,
          project.options.maxHeight,
          existsSync(reference) ? reference : null,
          signal,
        ));
        console.info(`[clips] ${clip.id} fetched ${Math.round(clip.end - clip.start)}s in ${Math.round((Date.now() - began) / 1000)}s`);
        clip.fetching = false;
        file = section.file;
        seek = section.seek;
        source = { ...source, ...section.picture, duration: source.duration };
      }
      const ready = file;
      const { note } = await queues.renders(() =>
        renderClip({
          file: ready,
          seek,
          maxRate: rate < 16e6 ? Math.round(rate) : null,
          source,
          clip,
          aspect: project.options.aspect,
          transcript: loadTranscript(project.id),
          output: clipFile(project.id, clip.id, "mp4"),
          poster: clipFile(project.id, clip.id, "jpg"),
          plain: clipFile(project.id, clip.id, "plain.mp4"),
          workDir: path.join(projectDir(project.id), `work-${clip.id}`),
          signal,
          onProgress: (fraction) => {
            clip.progress = fraction;
          },
        }),
      );
      if (note && !project.notes.includes(note)) project.notes.push(note);
      clip.status = "ready";
      clip.progress = 1;
      clip.version += 1;
      clip.stored = true;
      clip.cutAt = Date.now();
    } catch (error) {
      if (signal.aborted) return;
      console.error(`[clips] ${project.id}/${clip.id}`, error instanceof ToolError ? `${error.message} ${error.stderr}` : error);
      clip.status = "failed";
      clip.error = explain(error);
    } finally {
      clip.fetching = false;
      if (scratch) rmSync(scratch, { recursive: true, force: true });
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
