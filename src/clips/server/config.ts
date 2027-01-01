import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, totalmem } from "node:os";
import path from "node:path";

import { SECRET_FIELDS, type SecretField } from "../types.ts";

export const DATA_DIR = path.resolve(
  /* turbopackIgnore: true */ process.env.CLIPS_DATA_DIR || path.join(process.cwd(), "data", "clips"),
);
export const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
export const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";
export const YTDLP = process.env.YTDLP_PATH || "yt-dlp";

/** Longest source accepted. A day-long stream would fill the disk first. */
export const MAX_SOURCE_SECONDS = 12 * 60 * 60;
export const MAX_UPLOAD_BYTES = 20 * 1024 ** 3;

/** Processors this process may really use. In a container Node counts the whole
    host, which would start far more work than the plan allows. */
function processors(): number {
  try {
    const [quota, period] = readFileSync("/sys/fs/cgroup/cpu.max", "utf8").trim().split(" ").map(Number);
    if (quota && period) return Math.max(1, Math.min(availableParallelism(), Math.round(quota / period)));
  } catch {
    /* Not a Linux container. */
  }
  return availableParallelism();
}
const CORES = processors();

/** Memory this process may use, read from the container's limit where there is
    one. Going over it gets a cut killed halfway. */
const MEMORY = Math.min(process.constrainedMemory() || Infinity, totalmem());
/** Under this, each cut trades a little speed for a third less memory. */
export const LEAN = MEMORY < 2.5e9;
/* Measured at 1080p60: about 510 MB a cut, 385 MB lean. The app itself and the
   voice clean-up take the rest. */
const FIT = Math.max(1, Math.floor((MEMORY - 400e6) / (LEAN ? 420e6 : 560e6)));

/** Clips cut at once. x264 scales poorly past a few threads at this size, so a
    big machine is used by cutting more clips side by side. */
export const RENDER_SLOTS = Math.max(
  1,
  Number(process.env.CLIPS_RENDER_SLOTS) || Math.min(12, FIT, Math.max(2, Math.floor(CORES / 3))),
);
export const RENDER_THREADS = Math.max(2, Math.floor(CORES / RENDER_SLOTS));
/** Goes before an input. Left alone, ffmpeg opens a decoder thread per core of
    the whole host and every one of them holds pictures in memory. */
export const DECODE = ["-threads", String(LEAN ? 2 : Math.min(8, RENDER_THREADS + 1))];
export const PROJECT_SLOTS = Math.max(1, Number(process.env.CLIPS_PROJECT_SLOTS) || (LEAN ? 1 : 2));

const ENV_NAMES: Record<SecretField, string> = {
  anthropicApiKey: "ANTHROPIC_API_KEY",
  elevenlabsApiKey: "ELEVENLABS_API_KEY",
  youtubeClientId: "YOUTUBE_CLIENT_ID",
  youtubeClientSecret: "YOUTUBE_CLIENT_SECRET",
  tiktokClientKey: "TIKTOK_CLIENT_KEY",
  tiktokClientSecret: "TIKTOK_CLIENT_SECRET",
  facebookAppId: "FACEBOOK_APP_ID",
  facebookAppSecret: "FACEBOOK_APP_SECRET",
  siteCookies: "CLIPS_SITE_COOKIES",
};

export function ensureDir(dir: string): string {
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Puts a finished file in place of another. On Windows a file that is being
    played or scanned cannot be replaced for a moment, so this waits for it. */
export function replaceFile(from: string, to: string): void {
  for (let attempt = 0; ; attempt += 1) {
    try {
      renameSync(from, to);
      return;
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      if (attempt >= 12 || !["EPERM", "EBUSY", "EACCES"].includes(code ?? "")) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 * (attempt + 1));
    }
  }
}

/** Removes a file or folder, with the same patience. */
export function remove(target: string): void {
  rmSync(target, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
}

export function writeJson(file: string, value: unknown, mode = 0o600): void {
  ensureDir(path.dirname(file));
  const temp = `${file}.${randomBytes(4).toString("hex")}.tmp`;
  writeFileSync(temp, JSON.stringify(value), { mode });
  replaceFile(temp, file);
}

export function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
}

/* Keys and logins are locked with the studio password before they are written,
   so a copy of the disk alone gives nothing away. */
let lock: { from: string; key: Buffer } | null = null;

function lockKey(): Buffer | null {
  const from = process.env.CLIPS_PASSWORD;
  if (!from) return null;
  if (lock?.from !== from) lock = { from, key: scryptSync(from, "open-higgsfield clips v1", 32) };
  return lock.key;
}

interface Locked {
  locked: 1;
  iv: string;
  tag: string;
  data: string;
}

export function writeLocked(file: string, value: unknown): void {
  const key = lockKey();
  if (!key) return writeJson(file, value);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  writeJson(file, {
    locked: 1,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: data.toString("base64"),
  } satisfies Locked);
}

/** Null when there is no file, or when the password has changed since. */
export function readLocked<T>(file: string): T | null {
  const found = readJson<T | Locked>(file);
  if (!found || typeof found !== "object" || !("locked" in found)) return found as T | null;
  const key = lockKey();
  if (!key) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(found.iv, "base64"));
    decipher.setAuthTag(Buffer.from(found.tag, "base64"));
    const text = Buffer.concat([decipher.update(Buffer.from(found.data, "base64")), decipher.final()]);
    return JSON.parse(text.toString("utf8")) as T;
  } catch {
    return null;
  }
}

const secretsFile = () => path.join(DATA_DIR, "secrets.json");

/** A value set in the environment wins over one saved from the settings panel. */
export function secret(field: SecretField): string | null {
  const fromEnv = process.env[ENV_NAMES[field]]?.trim();
  if (fromEnv) return fromEnv;
  return readLocked<Partial<Record<SecretField, string>>>(secretsFile())?.[field]?.trim() || null;
}

export function saveSecrets(input: Record<string, unknown>): void {
  const current = readLocked<Partial<Record<SecretField, string>>>(secretsFile()) ?? {};
  for (const field of SECRET_FIELDS) {
    const value = input[field];
    if (typeof value !== "string") continue;
    if (value.trim()) current[field] = value.trim();
    else delete current[field];
  }
  writeLocked(secretsFile(), current);
}

/** yt-dlp takes cookies as a file, and rewrites the file it is given. */
export function cookiesFile(): string | null {
  const text = secret("siteCookies");
  if (!text) return null;
  const file = path.join(ensureDir(DATA_DIR), "cookies.txt");
  const body = text.startsWith("# ") ? text : `# Netscape HTTP Cookie File\n${text}`;
  if (!existsSync(file) || !readFileSync(file, "utf8").startsWith(body)) {
    writeFileSync(file, `${body}\n`, { mode: 0o600 });
    chmodSync(file, 0o600);
  }
  return file;
}

/** Above this, a link is not fetched whole: a preview finds the moments and
    only those are fetched in full quality. */
export const WHOLE_LIMIT = Number(process.env.CLIPS_WHOLE_LIMIT_MB || 700) * 1e6;
