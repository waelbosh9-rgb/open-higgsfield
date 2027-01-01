import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, rmSync, statfsSync } from "node:fs";
import path from "node:path";

import type { Clip, Project, Transcript } from "../types.ts";
import { DATA_DIR, ensureDir, readJson, writeJson } from "./config.ts";

/* One folder per project, one JSON file in it. The map is the live copy and the
   file is what survives a restart. It hangs off globalThis because the dev
   server loads this module once per route. */

interface Entry {
  project: Project;
  abort: AbortController;
}

const shared = globalThis as typeof globalThis & { __clipsStore?: Map<string, Entry> };

export function newId(): string {
  return randomBytes(8).toString("hex");
}

export function isId(value: string): boolean {
  return /^[0-9a-f]{16}$/.test(value);
}

const unfinished = new Set<string>();

/** Projects the last shutdown caught in the middle, handed out once. */
export function takeUnfinished(): Project[] {
  entries();
  const ids = [...unfinished];
  unfinished.clear();
  return ids.flatMap((id) => getProject(id) ?? []);
}

function stopUploads(project: Project): void {
  for (const { publications } of project.clips) {
    for (const publication of publications) {
      if (publication.state !== "uploading") continue;
      publication.state = "failed";
      publication.note = "The server restarted during the upload. Check the platform before sending it again.";
    }
  }
}

const root = () => path.join(DATA_DIR, "projects");

export function projectDir(id: string): string {
  if (!isId(id)) throw new Error("Bad project id");
  return path.join(root(), id);
}

function entries(): Map<string, Entry> {
  if (shared.__clipsStore) return shared.__clipsStore;
  const map = new Map<string, Entry>();
  shared.__clipsStore = map;
  if (!existsSync(root())) return map;
  for (const id of readdirSync(root())) {
    if (!isId(id)) continue;
    const project = readJson<Project>(path.join(root(), id, "project.json"));
    if (!project) continue;
    /* Work in flight died with the old process. It is picked up again at start,
       unless it keeps dying, which means it is what brings the server down. */
    const moving = project.stage !== "ready" && project.stage !== "failed";
    const cuts = project.clips.filter((c) => c.status === "queued" || c.status === "rendering");
    if (moving || cuts.length > 0) {
      project.resumes = (project.resumes ?? 0) + 1;
      if (project.resumes <= 3) {
        map.set(id, { project, abort: new AbortController() });
        unfinished.add(id);
        for (const clip of cuts) Object.assign(clip, { status: "queued", fetching: false, progress: 0 });
        stopUploads(project);
        continue;
      }
      if (moving) {
        project.stage = "failed";
        project.error = "The server restarted several times during this video. Press Try again.";
      }
    }
    for (const clip of project.clips) {
      if (clip.status === "queued" || clip.status === "rendering") {
        clip.status = "failed";
        clip.error = "The server restarted during this cut. Cut it again.";
      }
    }
    stopUploads(project);
    map.set(id, { project, abort: new AbortController() });
  }
  return map;
}

export function listProjects(): Project[] {
  return [...entries().values()].map((e) => e.project).sort((a, b) => b.createdAt - a.createdAt);
}

export function getProject(id: string): Project | null {
  return entries().get(id)?.project ?? null;
}

export function getClip(project: Project, clipId: string): Clip | null {
  return project.clips.find((clip) => clip.id === clipId) ?? null;
}

export function abortSignal(id: string): AbortSignal {
  const entry = entries().get(id);
  if (!entry) throw new Error("This project was deleted");
  return entry.abort.signal;
}

export function addProject(project: Project): void {
  ensureDir(projectDir(project.id));
  entries().set(project.id, { project, abort: new AbortController() });
  save(project);
}

export function save(project: Project): void {
  /* A deleted project must not write its folder back into existence. */
  if (entries().get(project.id)?.project !== project) return;
  writeJson(path.join(projectDir(project.id), "project.json"), project);
}

export function removeProject(id: string): void {
  const entry = entries().get(id);
  if (!entry) return;
  entry.abort.abort();
  entries().delete(id);
  rmSync(projectDir(id), { recursive: true, force: true, maxRetries: 3 });
}

export function saveTranscript(id: string, transcript: Transcript): void {
  writeJson(path.join(projectDir(id), "transcript.json"), transcript);
}

export function loadTranscript(id: string): Transcript | null {
  return readJson<Transcript>(path.join(projectDir(id), "transcript.json"));
}

export function sourceFile(id: string): string | null {
  const dir = projectDir(id);
  if (!existsSync(dir)) return null;
  const name = readdirSync(dir).find((file) => /^source\.(mp4|mkv|webm|mov|m4v|avi|ts|flv)$/.test(file));
  return name ? path.join(dir, name) : null;
}

export function clipFile(id: string, clipId: string, kind: "mp4" | "jpg" | "plain.mp4"): string {
  if (!isId(clipId)) throw new Error("Bad clip id");
  return path.join(projectDir(id), `${clipId}.${kind}`);
}

export function freeBytes(dir: string): number {
  const { bavail, bsize } = statfsSync(dir);
  return bavail * bsize;
}

/** Frees space by dropping the long source videos of finished links, oldest
    first. Their clips stay, and the source can be fetched again. Uploads are
    left alone: the server holds the only copy it knows of. */
export function makeRoom(dir: string, needed: number): number {
  for (const project of listProjects().reverse()) {
    if (freeBytes(dir) >= needed) break;
    const resting =
      project.stage === "failed" ||
      (project.stage === "ready" && project.clips.every((c) => c.status === "ready" || c.status === "failed"));
    if (project.source.kind !== "link" || !resting) continue;
    const file = sourceFile(project.id);
    if (file) rmSync(file, { force: true });
  }
  return freeBytes(dir);
}

const KEEP_EARLIER = 40;

/** Drops a clip's video and keeps everything known about it, picture included. */
export function dropVideo(project: Project, clip: Clip): void {
  for (const kind of ["mp4", "plain.mp4"] as const) rmSync(clipFile(project.id, clip.id, kind), { force: true });
  if (clip.version > 0) clip.stored = false;
}

/** Moves the clips of this pick into the history, to make place for new ones. */
export function shelveClips(project: Project): void {
  const cut = project.clips.filter((clip) => clip.version > 0);
  for (const clip of project.clips) {
    dropVideo(project, clip);
    if (clip.version === 0) rmSync(clipFile(project.id, clip.id, "jpg"), { force: true });
  }
  const all = [...cut, ...(project.earlier ?? [])];
  for (const old of all.slice(KEEP_EARLIER)) rmSync(clipFile(project.id, old.id, "jpg"), { force: true });
  project.earlier = all.slice(0, KEEP_EARLIER);
  project.clips = [];
}

/** Frees the disk without losing the history. An uploaded file stays, because
    the server could not get it back. */
export function lighten(project: Project): void {
  for (const clip of project.clips) {
    if (clip.status === "ready" || clip.status === "failed") dropVideo(project, clip);
  }
  if (project.source.kind === "link") {
    const file = sourceFile(project.id);
    if (file) rmSync(file, { force: true });
  }
  save(project);
}
