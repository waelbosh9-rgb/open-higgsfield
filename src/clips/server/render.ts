import { existsSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { buildAss } from "../engine/captions.ts";
import { clamp } from "../engine/moments.ts";
import { ANALYSIS, holdExpression, planHolds } from "../engine/reframe.ts";
import type { Aspect, Clip, Source, Transcript } from "../types.ts";
import { ensureDir, FFMPEG, LEAN, RENDER_THREADS, secret } from "./config.ts";
import { run } from "./exec.ts";
import { greyFrames } from "./signals.ts";
import { isolateVoice } from "./voice.ts";

const SIZES: Record<Aspect, { width: number; height: number }> = {
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "16:9": { width: 1920, height: 1080 },
};

/* The desk a spoken voice goes through: rumble out, a little body, presence for
   phone speakers, hiss tamed, quiet words lifted level with loud ones. */
const DESK = [
  "highpass=f=80",
  "equalizer=f=200:t=q:w=1:g=1.2",
  "equalizer=f=3200:t=q:w=1.1:g=2.5",
  "deesser=i=0.35",
  "acompressor=threshold=-21dB:ratio=3.2:attack=8:release=160:makeup=2.5",
].join(",");
/* -14 LUFS is where YouTube and TikTok level playback. */
const LEVEL = "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000";

let encoder: Promise<string[]> | null = null;

/** The graphics card's encoder where one works, otherwise x264. */
function videoCodec(): Promise<string[]> {
  encoder ??= run(
    FFMPEG,
    ["-v", "error", "-f", "lavfi", "-i", "color=s=256x256:d=0.1", "-c:v", "h264_nvenc", "-f", "null", "-"],
    { timeoutMs: 15_000 },
  ).then(
    () => ["-c:v", "h264_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "19", "-b:v", "0"],
    () => ["-c:v", "libx264", "-preset", "fast", "-crf", "18", "-threads", String(RENDER_THREADS), ...(LEAN ? ["-x264-params", "rc-lookahead=15"] : [])],
  );
  return encoder;
}

export function pictureFilter(
  source: Pick<Source, "width" | "height">,
  aspect: Aspect,
  follow: { expression: string } | null,
): string {
  const { width, height } = SIZES[aspect];
  if (follow) {
    const crop = 2 * Math.floor((source.height * width) / height / 2);
    return `[0:v]crop=${crop}:${2 * Math.floor(source.height / 2)}:'${follow.expression}':0,scale=${width}:${height}:flags=lanczos,setsar=1`;
  }
  const same = Math.abs(source.width / source.height / (width / height) - 1) < 0.02;
  if (same) return `[0:v]scale=${width}:${height}:flags=lanczos,setsar=1`;
  /* The backdrop is blurred small and scaled up: same look, a tenth the work. */
  const w = width / 4;
  const h = height / 4;
  return [
    "[0:v]split=2[back][front]",
    `[back]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},gblur=sigma=9,eq=brightness=-0.12:saturation=0.85,scale=${width}:${height}:flags=bicubic,setsar=1[soft]`,
    `[front]scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,setsar=1[sharp]`,
    "[soft][sharp]overlay=(W-w)/2:(H-h)/2",
  ].join(";");
}

export interface RenderJob {
  file: string;
  source: Source;
  clip: Clip;
  aspect: Aspect;
  transcript: Transcript | null;
  output: string;
  poster: string;
  workDir: string;
  signal: AbortSignal;
  onProgress: (fraction: number) => void;
}

export async function renderClip(job: RenderJob): Promise<{ note: string | null }> {
  const { file, source, clip, aspect, signal, workDir } = job;
  const length = clip.end - clip.start;
  const { width, height } = SIZES[aspect];
  let note: string | null = null;
  rmSync(workDir, { recursive: true, force: true });
  ensureDir(workDir);
  try {
    const share = (source.height * width) / height / source.width;
    const [follow, clean] = await Promise.all([
      clip.reframe === "follow" && share < 0.98 ? findSubject(job, share, length) : null,
      clip.enhance && source.hasAudio
        ? cleanVoice(job, length).catch((error: unknown) => {
            if (signal.aborted) throw error;
            note = `Voice clean-up ran on this server instead. ${error instanceof Error ? error.message : ""}`.trim();
            return null;
          })
        : null,
    ]);

    let video = pictureFilter(source, aspect, follow);
    const script = buildAss({
      words: job.transcript?.words ?? [],
      offset: clip.start,
      length,
      style: clip.captions,
      hook: clip.showHook ? clip.hook : null,
      layout: { width, height, font: process.env.CLIPS_CAPTION_FONT || "Noto Sans" },
    });
    if (script) {
      writeFileSync(path.join(workDir, "text.ass"), script);
      video += ",ass=text.ass";
    }
    video += ",format=yuv420p[v]";

    const soundInput = !source.hasAudio
      ? ["-f", "lavfi", "-t", String(length), "-i", "anullsrc=r=48000:cl=stereo"]
      : clean
        ? ["-i", clean]
        : [];
    const denoise = clip.enhance && !clean ? "afftdn=nr=24:nf=-30:tn=1," : "";
    const audio = !source.hasAudio
      ? "[1:a]anull[a]"
      : `[${clean ? "1:a" : "0:a:0"}]${clip.enhance ? `${denoise}${DESK},` : ""}${LEVEL}[a]`;

    const partial = path.join(workDir, "out.mp4");
    await run(
      FFMPEG,
      [
        "-v",
        "error",
        "-nostdin",
        "-y",
        ...(LEAN ? ["-filter_complex_threads", "1", "-threads", "1"] : []),
        "-ss",
        String(clip.start),
        "-t",
        String(length),
        "-i",
        file,
        ...soundInput,
        "-filter_complex",
        `${video};${audio}`,
        "-map",
        "[v]",
        "-map",
        "[a]",
        ...(await videoCodec()),
        "-profile:v",
        "high",
        "-fps_mode",
        "cfr",
        "-fpsmax",
        "60",
        "-force_key_frames",
        "expr:gte(t,n_forced*2)",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-t",
        String(length),
        "-map_metadata",
        "-1",
        "-map_chapters",
        "-1",
        "-movflags",
        "+faststart",
        "-progress",
        "pipe:1",
        partial,
      ],
      {
        cwd: workDir,
        signal,
        onLine: (line) => {
          const at = /^out_time_us=(\d+)/.exec(line);
          if (at) job.onProgress(clamp(Number(at[1]) / 1e6 / length, 0, 0.99));
        },
      },
    );
    const still = path.join(workDir, "poster.jpg");
    await run(
      FFMPEG,
      ["-v", "error", "-y", "-ss", String(Math.min(1, length / 3)), "-i", partial, "-frames:v", "1", "-vf", "scale=540:-2", "-q:v", "3", still],
      { signal },
    );
    renameSync(partial, job.output);
    if (existsSync(still)) renameSync(still, job.poster);
    return { note };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

async function findSubject(job: RenderJob, share: number, length: number) {
  const frames: Uint8Array[] = [];
  await greyFrames(
    job.file,
    { start: job.clip.start, length, fps: ANALYSIS.fps, signal: job.signal },
    (frame) => frames.push(frame),
  );
  return { expression: holdExpression(planHolds(frames, share), job.source.width) };
}

/** Sends only the clip's own seconds, so a two-hour source costs nothing extra. */
async function cleanVoice(job: RenderJob, length: number): Promise<string | null> {
  if (!secret("elevenlabsApiKey")) return null;
  const raw = path.join(job.workDir, "voice.wav");
  const clean = path.join(job.workDir, "voice.mp3");
  await run(
    FFMPEG,
    ["-v", "error", "-y", "-ss", String(job.clip.start), "-t", String(length), "-i", job.file, "-map", "0:a:0", "-ac", "1", "-ar", "44100", raw],
    { signal: job.signal },
  );
  await isolateVoice(raw, clean, job.signal);
  return clean;
}
