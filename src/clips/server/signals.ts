import { ANALYSIS, frameDiff, isCut } from "../engine/reframe.ts";
import { clamp } from "../engine/moments.ts";
import type { Signals } from "../types.ts";
import { DECODE, FFMPEG } from "./config.ts";
import { run } from "./exec.ts";

const STEP = 0.5;
const RATE = 8000;

/** Loudness per half second, in decibels lifted so silence is 0. */
async function listen(file: string, signal: AbortSignal): Promise<number[]> {
  const block = RATE * STEP;
  const levels: number[] = [];
  let sum = 0;
  let count = 0;
  let odd: number | null = null;
  const add = (sample: number) => {
    sum += sample * sample;
    count += 1;
    if (count === block) {
      levels.push(Math.max(0, 60 + 20 * Math.log10(Math.sqrt(sum / count) / 32768 + 1e-9)));
      sum = 0;
      count = 0;
    }
  };
  await run(
    FFMPEG,
    ["-v", "error", ...DECODE, "-i", file, "-map", "0:a:0", "-ac", "1", "-ar", String(RATE), "-f", "s16le", "pipe:1"],
    {
      signal,
      onData: (chunk) => {
        let i = 0;
        /* A sample can be split across two chunks. */
        if (odd !== null) {
          const pair = odd | (chunk[0]! << 8);
          add(pair > 32767 ? pair - 65536 : pair);
          odd = null;
          i = 1;
        }
        for (; i + 1 < chunk.length; i += 2) add(chunk.readInt16LE(i));
        if (i < chunk.length) odd = chunk[i]!;
      },
    },
  );
  return levels;
}

/** Reads small grey frames off a file, one callback per frame. */
export async function greyFrames(
  file: string,
  options: { start?: number; length?: number; fps: number; keyOnly?: boolean; signal: AbortSignal },
  onFrame: (frame: Uint8Array) => void,
): Promise<void> {
  const size = ANALYSIS.width * ANALYSIS.height;
  let pending: Buffer = Buffer.alloc(0);
  await run(
    FFMPEG,
    [
      "-v",
      "error",
      ...DECODE,
      ...(options.keyOnly ? ["-skip_frame", "nokey"] : []),
      ...(options.start !== undefined ? ["-ss", String(options.start)] : []),
      ...(options.length !== undefined ? ["-t", String(options.length)] : []),
      "-i",
      file,
      "-map",
      "0:v:0",
      "-vf",
      `fps=${options.fps},scale=${ANALYSIS.width}:${ANALYSIS.height}:flags=fast_bilinear,format=gray`,
      "-f",
      "rawvideo",
      "pipe:1",
    ],
    {
      signal: options.signal,
      onData: (chunk) => {
        pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
        let at = 0;
        for (; at + size <= pending.length; at += size) {
          onFrame(new Uint8Array(pending.subarray(at, at + size)));
        }
        pending = pending.subarray(at);
      },
    },
  );
}

async function watch(file: string, duration: number, signal: AbortSignal) {
  /* Decoding every frame of a long video costs more than everything else put
     together. Its key frames alone still show where the picture changes. */
  const keyOnly = duration > 8 * 60;
  const motion: number[] = [];
  const cuts: number[] = [];
  let previous: Uint8Array | null = null;
  let recent: number[] = [];
  await greyFrames(file, { fps: 1 / STEP, keyOnly, signal }, (frame) => {
    const diff = previous ? frameDiff(previous, frame) : 0;
    if (!keyOnly && previous && isCut(diff, recent)) cuts.push(motion.length * STEP);
    recent = [...recent.slice(-7), diff];
    motion.push(diff);
    previous = frame;
  });
  if (!keyOnly) return { motion, cuts };
  /* Key frames sit seconds apart, so change arrives in lumps; spread them. */
  const reach = 6;
  return {
    motion: motion.map((_, i) => {
      const near = motion.slice(Math.max(0, i - reach), i + reach + 1);
      return near.reduce((a, b) => a + b, 0) / near.length;
    }),
    cuts,
  };
}

export async function readSignals(
  file: string,
  duration: number,
  hasAudio: boolean,
  replay: { start_time: number; end_time: number; value: number }[] | null,
  signal: AbortSignal,
): Promise<Signals> {
  const [energy, { motion, cuts }] = await Promise.all([
    hasAudio ? listen(file, signal) : Promise.resolve([]),
    watch(file, duration, signal),
  ]);
  const length = Math.max(1, Math.ceil(duration / STEP));
  const fit = (values: number[]) => Array.from({ length }, (_, i) => values[i] ?? 0);
  return {
    step: STEP,
    energy: fit(energy),
    motion: fit(motion),
    cuts,
    replay: replay
      ? Array.from({ length }, (_, i) => {
          const at = i * STEP;
          return clamp(replay.find((r) => at >= r.start_time && at < r.end_time)?.value ?? 0, 0, 1);
        })
      : null,
  };
}

/** Small enough to send to the page, keeping each bucket's peak. */
export function condense(signals: Signals, buckets = 480): Signals {
  const per = Math.max(1, Math.ceil(signals.energy.length / buckets));
  const squeeze = (values: number[]) => {
    const top = Math.max(...Array.from({ length: Math.ceil(values.length / per) }, (_, i) => Math.max(...values.slice(i * per, (i + 1) * per))), 1e-9);
    const out: number[] = [];
    for (let i = 0; i < values.length; i += per) {
      out.push(Number((Math.max(...values.slice(i, i + per)) / top).toFixed(3)));
    }
    return out;
  };
  return {
    step: signals.step * per,
    energy: squeeze(signals.energy),
    motion: squeeze(signals.motion),
    replay: signals.replay ? squeeze(signals.replay) : null,
    cuts: [],
  };
}
