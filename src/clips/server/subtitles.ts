import type { SoundEvent, Word } from "../types.ts";

export interface Parsed {
  words: Word[];
  events: SoundEvent[];
}

const SOUND = /^[[(（【♪].*[\])）】♪]$/u;

/** Split a caption that has one time for the whole line, sharing the time out
    by length. Unspaced scripts are split by the browser-grade segmenter. */
export function spread(text: string, start: number, end: number): Word[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const pieces: string[] = [];
  for (const chunk of clean.split(" ")) {
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(chunk)) {
      for (const part of new Intl.Segmenter(undefined, { granularity: "word" }).segment(chunk)) {
        if (part.isWordLike || pieces.length === 0) pieces.push(part.segment);
        else pieces[pieces.length - 1] += part.segment;
      }
    } else {
      pieces.push(chunk);
    }
  }
  const total = pieces.reduce((n, p) => n + [...p].length, 0);
  let at = start;
  return pieces.map((piece) => {
    const length = ((end - start) * [...piece].length) / total;
    const word = { text: piece, start: at, end: at + length };
    at += length;
    return word;
  });
}

function push(out: Parsed, text: string, start: number, end: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return;
  if (SOUND.test(clean)) out.events.push({ label: clean.slice(1, -1).trim(), start, end });
  else out.words.push(...spread(clean, start, end));
}

/** YouTube's own format. Auto captions carry a time per word. */
export function parseJson3(body: string): Parsed {
  const out: Parsed = { words: [], events: [] };
  let data: { events?: { tStartMs?: number; dDurationMs?: number; aAppend?: number; segs?: { utf8?: string; tOffsetMs?: number }[] }[] };
  try {
    data = JSON.parse(body);
  } catch {
    return out;
  }
  for (const event of data.events ?? []) {
    if (!event.segs || event.tStartMs === undefined || event.aAppend) continue;
    const start = event.tStartMs / 1000;
    const end = start + (event.dDurationMs ?? 2000) / 1000;
    const segs = event.segs.filter((s) => s.utf8?.trim());
    segs.forEach((seg, i) => {
      const from = start + (seg.tOffsetMs ?? 0) / 1000;
      const next = segs[i + 1];
      const to = next?.tOffsetMs !== undefined ? start + next.tOffsetMs / 1000 : segs.length === 1 ? end : Math.min(end, from + 0.6);
      push(out, seg.utf8!, from, Math.max(from + 0.05, to));
    });
  }
  /* A rolling caption stays on screen while the next line is spoken, so its
     stated end runs over the start of the next word. */
  out.words.sort((a, b) => a.start - b.start);
  out.words.forEach((word, i) => {
    const next = out.words[i + 1];
    if (next && word.end > next.start) word.end = Math.max(word.start + 0.02, next.start);
  });
  return out;
}

function seconds(stamp: string): number {
  return stamp.replace(",", ".").split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
}

export function parseVtt(body: string): Parsed {
  const out: Parsed = { words: [], events: [] };
  const cue = /((?:\d+:)?\d{2}:\d{2}[.,]\d{3})\s+-->\s+((?:\d+:)?\d{2}:\d{2}[.,]\d{3})[^\n]*\n([\s\S]*?)(?=\n\s*\n|$)/g;
  let previous = "";
  for (const match of body.replace(/\r\n?/g, "\n").matchAll(cue)) {
    const text = match[3]!
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && l !== previous)
      .join(" ");
    if (!text) continue;
    previous = text;
    push(out, text, seconds(match[1]!), seconds(match[2]!));
  }
  return out;
}
