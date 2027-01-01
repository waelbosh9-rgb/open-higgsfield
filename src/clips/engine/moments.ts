import type { Signals, SoundEvent, Transcript } from "../types.ts";
import { shorten, toHashtag, toSentences, type Sentence } from "./text.ts";

/* Moment picking from what can be measured: how loud it suddenly gets, how much
   moves, what viewers replayed, where people laugh, how fast they talk. It runs
   on every project — as the whole answer when no Claude key is set, and as the
   evidence handed to Claude when one is. */

export interface Moment {
  start: number;
  end: number;
  score: number;
  reasons: string[];
  hook: string;
  title: string;
  description: string;
  hashtags: string[];
}

export interface Limits {
  count: number;
  minSeconds: number;
  maxSeconds: number;
  duration: number;
  /** Adverts, intros and outros, where they are known. */
  avoid?: readonly { start: number; end: number }[];
}

/** True when a window takes in more than a moment of an advert. */
export function touchesAvoided(window: { start: number; end: number }, avoid: Limits["avoid"]): boolean {
  return (avoid ?? []).some((a) => Math.min(a.end, window.end) - Math.max(a.start, window.start) > 1.5);
}

const REACTION = /laugh|applau|cheer|gasp|scream|crowd|rire|risa|lach|ضحك|تصفيق|笑|拍手|掌声/i;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1]!;
}

/** Scale to 0..1 against the 98th percentile, so one clipped peak does not
    flatten the rest of the video. */
export function normalise(values: readonly number[]): number[] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.05)]!;
  const high = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))]!;
  if (high - low < 1e-9) return values.map(() => 0);
  return values.map((value) => clamp((value - low) / (high - low), 0, 1));
}

/** How far each step rises above the usual level around it. A loud video is not
    interesting throughout; the jump is. */
export function surge(values: readonly number[], step: number, windowSeconds = 40): number[] {
  const half = Math.max(1, Math.round(windowSeconds / 2 / step));
  /* The baseline drifts slowly, so it is sampled rather than recomputed at
     every step — a four-hour stream has thirty thousand of them. */
  const stride = Math.max(1, Math.floor(half / 4));
  const base: number[] = [];
  for (let i = 0; i < values.length; i += stride) {
    base.push(median(values.slice(Math.max(0, i - half), i + half + 1)));
  }
  return values.map((value, i) => Math.max(0, value - base[Math.floor(i / stride)]!));
}

function mean(values: readonly number[], from: number, to: number): number {
  const a = clamp(Math.floor(from), 0, values.length);
  const b = clamp(Math.ceil(to), a, values.length);
  if (b === a) return 0;
  let sum = 0;
  for (let i = a; i < b; i += 1) sum += values[i]!;
  return sum / (b - a);
}

function peak(values: readonly number[], from: number, to: number): number {
  let best = 0;
  const b = clamp(Math.ceil(to), 0, values.length);
  for (let i = clamp(Math.floor(from), 0, values.length); i < b; i += 1) best = Math.max(best, values[i]!);
  return best;
}

/** Replays as peaks above their surroundings. Many viewers jump to the end, so
    on a lot of videos the curve climbs from the last scene right through the
    credits. That climb says nothing about what is in it and is left out. */
export function replayPeaks(replay: readonly number[], step: number): number[] {
  const total = replay.length;
  const top = Math.max(...Array.from(replay), 1e-9);
  let end = total;
  const tail = Math.floor(total * 0.97);
  if (Math.max(...replay.slice(tail)) > top * 0.9) {
    let low = replay[tail]!;
    end = tail;
    /* Walk back while it keeps falling; a real bump rises again. */
    for (let i = tail; i > 0; i -= 1) {
      const value = replay[i]!;
      if (value > low + top * 0.06) break;
      if (value < low - top * 0.01) {
        low = value;
        end = i;
      }
      if (low < top * 0.2 && end - i > total * 0.03) break;
    }
  }
  const kept = replay.slice(0, end);
  const peaks = normalise(surge(kept, step, Math.max(60, total * step * 0.15)));
  return Array.from({ length: total }, (_, i) => (i < total * 0.01 ? 0.3 : 1) * (peaks[i] ?? 0));
}

interface Rated {
  start: number;
  end: number;
  raw: number;
  reasons: string[];
}

export function createRater(signals: Signals, transcript: Transcript | null) {
  const { step } = signals;
  const energy = normalise(surge(signals.energy, step));
  const motion = normalise(surge(signals.motion, step));
  const replay = signals.replay ? replayPeaks(signals.replay, step) : null;
  const events: SoundEvent[] = (transcript?.events ?? []).filter((e) => REACTION.test(e.label));

  const words = transcript?.words ?? [];
  const span = words.length > 1 ? words.at(-1)!.end - words[0]!.start : 0;
  const usualRate = span > 0 ? words.length / span : 0;

  return (start: number, end: number): Rated => {
    const a = start / step;
    const b = end / step;
    const opening = Math.min(b, a + 3 / step);
    const reasons: string[] = [];

    const loud = 0.6 * peak(energy, a, b) + 0.4 * mean(energy, a, b);
    const busy = 0.5 * peak(motion, a, b) + 0.5 * mean(motion, a, b);
    const opens = Math.max(peak(energy, a, opening), peak(motion, a, opening) * 0.8);

    const spoken = words.filter((w) => w.start >= start && w.end <= end);
    const rate = spoken.length / Math.max(1, end - start);
    const fast = usualRate > 0 && spoken.length >= 15 ? clamp((rate / usualRate - 1) / 0.6, 0, 1) : 0;
    const heard = events.filter((e) => e.start < end && e.end > start).length;
    const reaction = clamp(heard / 2, 0, 1);
    const asks = spoken.some((w) => /[?？؟!！]/u.test(w.text)) ? 1 : 0;

    let total = 0.3 * loud + 0.14 * busy + 0.2 * opens + 0.12 * fast + 0.18 * reaction + 0.06 * asks;
    if (replay) {
      const again = 0.6 * peak(replay, a, b) + 0.4 * mean(replay, a, b);
      total = 0.5 * total + 0.5 * again;
      if (again > 0.55) reasons.push("Viewers replayed this part");
    }
    if (heard > 0) reasons.push("Laughter or applause");
    if (loud > 0.5) reasons.push("Sudden jump in volume");
    if (opens > 0.6) reasons.push("Strong first three seconds");
    if (busy > 0.5) reasons.push("A lot happens on screen");
    if (fast > 0.4) reasons.push("Fast, excited talking");
    /* Dead air is what loses a viewer, so a mostly silent window in a video
       that does have speech pays for it. */
    if (usualRate > 0.5 && rate < usualRate * 0.35) total *= 0.6;
    if (reasons.length === 0) reasons.push("Best of a steady video");
    return { start, end, raw: total, reasons };
  };
}

function overlap(a: { start: number; end: number }, b: { start: number; end: number }): number {
  const shared = Math.min(a.end, b.end) - Math.max(a.start, b.start);
  return shared <= 0 ? 0 : shared / Math.min(a.end - a.start, b.end - b.start);
}

export function dedupe<T extends { start: number; end: number }>(ranked: readonly T[], count: number): T[] {
  const kept: T[] = [];
  for (const item of ranked) {
    if (kept.length >= count) break;
    if (kept.every((other) => overlap(item, other) < 0.2)) kept.push(item);
  }
  return kept;
}

function speechWindows(sentences: readonly Sentence[], { minSeconds, maxSeconds }: Limits) {
  const windows: { start: number; end: number }[] = [];
  const target = (minSeconds + maxSeconds) / 2;
  sentences.forEach((first, i) => {
    let nearTarget: { start: number; end: number } | null = null;
    let shortest: { start: number; end: number } | null = null;
    for (let j = i; j < sentences.length; j += 1) {
      const end = sentences[j]!.end;
      const length = end - first.start;
      if (length > maxSeconds) break;
      if (length < minSeconds) continue;
      const window = { start: first.start, end };
      shortest ??= window;
      if (!nearTarget || Math.abs(length - target) < Math.abs(nearTarget.end - nearTarget.start - target)) {
        nearTarget = window;
      }
    }
    if (shortest) windows.push(shortest);
    if (nearTarget && nearTarget !== shortest) windows.push(nearTarget);
  });
  return windows;
}

function plainWindows({ minSeconds, maxSeconds, duration }: Limits, cuts: readonly number[]) {
  const windows: { start: number; end: number }[] = [];
  const lengths = [...new Set([minSeconds, (minSeconds + maxSeconds) / 2])];
  const hop = Math.max(1, minSeconds / 6);
  for (const length of lengths) {
    for (let at = 0; at + length <= duration + 0.01; at += hop) {
      /* Starting on a camera cut looks intended; starting just after one looks
         like a mistake. */
      const cut = cuts.find((c) => Math.abs(c - at) < hop / 2 && c + length <= duration);
      const start = cut ?? at;
      windows.push({ start, end: Math.min(duration, start + length) });
    }
  }
  return windows;
}

/** The strongest distinct windows, best first, with `raw` scores. */
export function rankWindows(
  signals: Signals,
  transcript: Transcript | null,
  limits: Limits,
  count = limits.count,
): Rated[] {
  const { duration, minSeconds } = limits;
  if (duration <= minSeconds) return [createRater(signals, transcript)(0, duration)];
  const sentences = transcript ? toSentences(transcript.words) : [];
  let windows = speechWindows(sentences, limits);
  /* Speech can cover only a corner of a video — a match with one interview — so
     the unspoken rest still competes. */
  const spoken = sentences.reduce((sum, s) => sum + s.end - s.start, 0);
  if (windows.length === 0 || spoken < duration * 0.35) {
    windows = windows.concat(plainWindows(limits, signals.cuts));
  }
  const clear = windows.filter((w) => !touchesAvoided(w, limits.avoid));
  if (clear.length > 0) windows = clear;
  const rate = createRater(signals, transcript);
  const ranked = windows.map((w) => rate(w.start, w.end)).sort((a, b) => b.raw - a.raw);
  return dedupe(ranked, count);
}

export function toScore(raw: number): number {
  return Math.round(clamp(35 + raw * 75, 1, 99));
}

const PAD_START = 0.12;
const PAD_END = 0.35;

/** Move both ends of a requested window onto speech, so no word is halved, and
    keep the length inside the limits. */
export function snap(start: number, end: number, sentences: readonly Sentence[], limits: Limits) {
  const { duration, minSeconds, maxSeconds } = limits;
  let a = clamp(start, 0, duration);
  let b = clamp(end, a, duration);
  if (sentences.length > 0) {
    const nearest = (at: number, edge: "start" | "end") =>
      sentences.reduce((best, s) => (Math.abs(s[edge] - at) < Math.abs(best - at) ? s[edge] : best), Infinity);
    /* A breath either side, but never into a neighbouring sentence. */
    const s = nearest(a, "start");
    if (Math.abs(s - a) <= 4) {
      const before = sentences.findLast((other) => other.end <= s + 0.01)?.end ?? 0;
      a = Math.max(0, before, s - PAD_START);
    }
    const e = nearest(b, "end");
    if (Math.abs(e - b) <= 4 && e > a) {
      const after = sentences.find((other) => other.start >= e - 0.01)?.start ?? duration;
      b = Math.max(e, Math.min(duration, after, e + PAD_END));
    }
  }
  /* Room for the padding, so a full-length window does not lose its last word. */
  if (b - a > maxSeconds + PAD_START + PAD_END) b = a + maxSeconds;
  if (b - a < minSeconds) b = Math.min(duration, a + minSeconds);
  if (b - a < minSeconds) a = Math.max(0, b - minSeconds);
  return { start: Number(a.toFixed(2)), end: Number(b.toFixed(2)) };
}

/** Longest distinctive words of the clip as tags. Works in any spaced script. */
function tagsFrom(text: string, title: string): string[] {
  const counts = new Map<string, number>();
  for (const word of `${text} ${title}`.toLowerCase().match(/[\p{L}\p{M}]{5,}/gu) ?? []) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] * b[0].length - a[1] * a[0].length)
    .slice(0, 4)
    .map(([word]) => toHashtag(word));
}

export function pickFromSignals(
  signals: Signals,
  transcript: Transcript | null,
  limits: Limits,
  sourceTitle: string,
): Moment[] {
  const sentences = transcript ? toSentences(transcript.words) : [];
  return rankWindows(signals, transcript, limits).map((window, i) => {
    const { start, end } = snap(window.start, window.end, sentences, limits);
    const inside = sentences.filter((s) => s.start >= start - 0.2 && s.end <= end + 0.5);
    /* A stray word makes a worse headline than none. */
    const line = inside.find((s) => [...s.text].length >= 18)?.text ?? inside.find((s) => [...s.text].length >= 8)?.text ?? "";
    const text = inside.map((s) => s.text).join(" ");
    return {
      start,
      end,
      score: toScore(window.raw),
      reasons: window.reasons,
      hook: shorten(line, 60),
      title: shorten(line || `${sourceTitle} (${i + 1})`, 90),
      description: shorten(line ? text : sourceTitle, 280),
      hashtags: tagsFrom(text, sourceTitle),
    };
  });
}
