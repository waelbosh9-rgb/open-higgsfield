import { spread } from "../engine/text.ts";
import type { SoundEvent, Word } from "../types.ts";

export { spread };

export interface Parsed {
  words: Word[];
  events: SoundEvent[];
}

const SOUND = /^[[(（【♪].*[\])）】♪]$/u;

function push(out: Parsed, text: string, start: number, end: number) {
  /* ">>" marks a change of speaker in broadcast captions; nobody says it. */
  const clean = text.replace(/(^|\s)>{2,}/g, " ").replace(/\s+/g, " ").trim();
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
  const spoken = (data.events ?? [])
    .filter((e) => !e.aAppend && e.tStartMs !== undefined && e.segs?.some((s) => s.utf8?.trim()))
    .sort((a, b) => a.tStartMs! - b.tStartMs!);
  spoken.forEach((event, n) => {
    const start = event.tStartMs! / 1000;
    /* A line stays on screen while the next is spoken. Its words end where the
       next line starts, or the two would be shuffled into each other. */
    const next = spoken[n + 1];
    const end = Math.max(
      start + 0.1,
      Math.min(start + (event.dDurationMs ?? 2000) / 1000, next ? next.tStartMs! / 1000 : Infinity),
    );
    const segs = event.segs!.filter((s) => s.utf8?.trim());
    segs.forEach((seg, i) => {
      const from = start + (seg.tOffsetMs ?? 0) / 1000;
      const next = segs[i + 1];
      const to = next?.tOffsetMs !== undefined ? start + next.tOffsetMs / 1000 : segs.length === 1 ? end : Math.min(end, from + 0.6);
      push(out, seg.utf8!, from, Math.max(from + 0.05, to));
    });
  });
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
