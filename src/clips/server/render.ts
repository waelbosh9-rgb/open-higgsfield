import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";

import { buildAss, clipPhrases, defaultLook } from "../engine/captions.ts";
import { clamp } from "../engine/moments.ts";
import { ANALYSIS, holdExpression, planHolds } from "../engine/reframe.ts";
import type { Aspect, Clip, Source, Transcript } from "../types.ts";
import { DECODE, ensureDir, FFMPEG, LEAN, remove, RENDER_THREADS, replaceFile, secret } from "./config.ts";
import { run, ToolError } from "./exec.ts";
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

/** Points libass at the fonts that come with the studio. The path is written
    from the work folder, because a drive letter's colon ends a filter option. */
export function fontsOption(workDir: string): string {
  const fonts = process.env.CLIPS_FONTS_DIR;
  if (!fonts) return "";
  const from = path.relative(workDir, fonts).replace(/\\/g, "/");
  return `:fontsdir='${from.replace(/'/g, "'\\\\\\''").replace(/:/g, "\\:")}'`;
}

let encoder: Promise<string[]> | null = null;

/** The graphics card's encoder where one works, otherwise x264. */
function videoCodec(): Promise<string[]> {
  encoder ??= run(
    FFMPEG,
    ["-v", "error", "-f", "lavfi", "-i", "color=s=256x256:d=0.1", "-c:v", "h264_nvenc", "-f", "null", "-"],
    { timeoutMs: 15_000 },
  ).then(
    () => ["-c:v", "h264_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "19", "-b:v", "0"],
    () => ["-c:v", "libx264", "-preset", LEAN ? "veryfast" : "fast", "-crf", LEAN ? "20" : "18", "-threads", String(RENDER_THREADS), ...(LEAN ? ["-x264-params", "rc-lookahead=15"] : [])],
  );
  return encoder;
}

export function pictureFilter(
  source: Pick<Source, "width" | "height">,
  aspect: Aspect,
  follow: { expression: string } | null,
  /** 1 for the finished size, less for the editor's small copy. */
  scale = 1,
): string {
  const width = 2 * Math.round((SIZES[aspect].width * scale) / 2);
  const height = 2 * Math.round((SIZES[aspect].height * scale) / 2);
  if (follow) {
    const crop = 2 * Math.floor((source.height * width) / height / 2);
    return `[0:v]crop=${crop}:${2 * Math.floor(source.height / 2)}:'${follow.expression}':0,scale=${width}:${height}:flags=lanczos,setsar=1`;
  }
  const same = Math.abs(source.width / source.height / (width / height) - 1) < 0.02;
  if (same) return `[0:v]scale=${width}:${height}:flags=lanczos,setsar=1`;
  /* The backdrop is blurred small and scaled up: same look, a tenth the work. */
  const w = 2 * Math.round(width / 8);
  const h = 2 * Math.round(height / 8);
  return [
    "[0:v]split=2[back][front]",
    `[back]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},gblur=sigma=9,eq=brightness=-0.12:saturation=0.85,scale=${width}:${height}:flags=bicubic,setsar=1[soft]`,
    `[front]scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,setsar=1[sharp]`,
    "[soft][sharp]overlay=(W-w)/2:(H-h)/2",
  ].join(";");
}

export interface RenderJob {
  file: string;
  /** Where the clip starts in `file`: its own start, unless the file holds only
      a piece of the video. */
  seek: number;
  /** Most bits per second the disk has room for; null for no limit. */
  maxRate: number | null;
  source: Source;
  clip: Clip;
  aspect: Aspect;
  transcript: Transcript | null;
  output: string;
  poster: string;
  plain: string;
  workDir: string;
  signal: AbortSignal;
  onProgress: (fraction: number) => void;
}

export async function renderClip(job: RenderJob): Promise<{ note: string | null }> {
  const { file, seek, source, clip, aspect, signal, workDir } = job;
  const length = clip.end - clip.start;
  const { width, height } = SIZES[aspect];
  let note: string | null = null;
  remove(workDir);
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
    const look = clip.look ?? defaultLook(clip.captions, height > width);
    const script = buildAss({
      phrases: clipPhrases(job.transcript?.words ?? [], clip.edited, look, clip.start, clip.end),
      look,
      offset: clip.start,
      length,
      style: clip.captions,
      hook: clip.showHook ? clip.hook : null,
      layout: { width, height },
    });
    if (script) {
      writeFileSync(path.join(workDir, "text.ass"), script);
      video += `,ass=text.ass${fontsOption(workDir)}`;
    }
    video += ",format=yuv420p[v]";

    /* Sound first, on its own. Levelling looks three seconds ahead, and in one
       pass with the picture ffmpeg holds that many raw frames while it waits. */
    const sound = path.join(workDir, "sound.m4a");
    const filters = [
      ...(clip.enhance && source.hasAudio ? [clean ? "anull" : "afftdn=nr=24:nf=-30:tn=1", DESK] : []),
      ...(source.hasAudio ? [LEVEL] : ["anull"]),
    ].join(",");
    const soundInput = !source.hasAudio
      ? ["-f", "lavfi", "-t", String(length), "-i", "anullsrc=r=48000:cl=stereo"]
      : clean
        ? ["-i", clean]
        : ["-ss", String(seek), "-t", String(length), "-i", file];
    await run(
      FFMPEG,
      ["-v", "error", "-nostdin", "-y", ...soundInput, "-map", "0:a:0", "-af", filters, "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-t", String(length), sound],
      { signal },
    );

    const partial = path.join(workDir, "out.mp4");
    const encode = (light: boolean, codec: string[]) =>
      run(
        FFMPEG,
        [
          "-v",
          "error",
          "-nostdin",
          "-y",
          ...(light ? ["-filter_complex_threads", "1", "-threads", "1"] : LEAN ? ["-filter_complex_threads", "2", ...DECODE] : DECODE),
          "-ss",
          String(seek),
          "-t",
          String(length),
          "-i",
          file,
          "-i",
          sound,
          "-filter_complex",
          video,
          "-map",
          "[v]",
          "-map",
          "1:a:0",
          ...codec,
          ...(job.maxRate ? ["-maxrate", String(job.maxRate), "-bufsize", String(job.maxRate * 2)] : []),
          "-profile:v",
          "high",
          "-fps_mode",
          "cfr",
          "-fpsmax",
          light || LEAN ? "30" : "60",
          "-force_key_frames",
          "expr:gte(t,n_forced*2)",
          "-c:a",
          "copy",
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
    try {
      await encode(false, await videoCodec());
    } catch (error) {
      if (signal.aborted || !(error instanceof ToolError && error.killed)) throw error;
      /* Out of memory: the same picture at 30 frames with a smaller encoder. */
      await encode(true, ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-threads", "1", "-x264-params", "rc-lookahead=8"]);
    }
    /* A small copy without captions, for the caption editor to draw on. */
    const plain = path.join(workDir, "plain.mp4");
    await run(
      FFMPEG,
      ["-v", "error", "-nostdin", "-y", ...DECODE, "-ss", String(seek), "-t", String(length), "-i", file, "-i", sound,
        "-filter_complex", `${pictureFilter(source, aspect, follow, 0.375)},fps=24,format=yuv420p[v]`, "-map", "[v]", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "ultrafast", "-crf", "30", "-threads", "2", "-g", "24", "-c:a", "aac", "-b:a", "64k", "-ac", "1", "-t", String(length), "-movflags", "+faststart", plain],
      { signal },
    );
    const still = path.join(workDir, "poster.jpg");
    await run(
      FFMPEG,
      ["-v", "error", "-y", ...DECODE, "-ss", String(Math.min(1, length / 3)), "-i", partial, "-frames:v", "1", "-vf", "scale=540:-2", "-q:v", "3", still],
      { signal },
    );
    replaceFile(partial, job.output);
    replaceFile(plain, job.plain);
    if (existsSync(still)) replaceFile(still, job.poster);
    return { note };
  } finally {
    remove(workDir);
  }
}

async function findSubject(job: RenderJob, share: number, length: number) {
  const frames: Uint8Array[] = [];
  await greyFrames(
    job.file,
    { start: job.seek, length, fps: ANALYSIS.fps, signal: job.signal },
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
    ["-v", "error", "-y", "-ss", String(job.seek), "-t", String(length), "-i", job.file, "-map", "0:a:0", "-ac", "1", "-ar", "44100", raw],
    { signal: job.signal },
  );
  await isolateVoice(raw, clean, job.signal);
  return clean;
}
