import type { CaptionStyle, Word } from "../types.ts";
import { endsSentence, gluesTo, joinWords } from "./text.ts";

/* Captions as an ASS script, burned in by libass, which shapes Arabic, stacks
   Thai marks and falls back across installed fonts on its own. */

export interface Phrase {
  start: number;
  end: number;
  words: Word[];
}

export interface CaptionLayout {
  width: number;
  height: number;
  font: string;
}

/** Short phrases that fit one or two lines on a phone. Nothing straddles a
    sentence end or a pause. */
export function toPhrases(words: readonly Word[], maxChars = 22, maxWords = 4): Phrase[] {
  const phrases: Phrase[] = [];
  let run: Word[] = [];
  const flush = () => {
    if (run.length) phrases.push({ start: run[0]!.start, end: run.at(-1)!.end, words: run });
    run = [];
  };
  const wide = (text: string) => [...text].reduce((n, c) => n + (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]/u.test(c) ? 1.9 : 1), 0);
  for (const word of words) {
    const last = run.at(-1);
    if (last) {
      const unspaced = gluesTo(last.text, word.text);
      if (
        endsSentence(last.text) ||
        word.start - last.end > 0.6 ||
        wide(joinWords([...run, word])) > maxChars ||
        (run.length >= maxWords && !unspaced)
      ) {
        flush();
      }
    }
    run.push(word);
  }
  flush();
  /* Hold each phrase until the next one so the text does not blink between
     words, but let it go in a real pause. */
  phrases.forEach((phrase, i) => {
    const next = phrases[i + 1];
    const hold = phrase.end + 0.5;
    phrase.end = next ? Math.max(phrase.start + 0.05, Math.min(hold, next.start)) : hold;
  });
  return phrases;
}

function stamp(seconds: number): string {
  const cs = Math.max(0, Math.round(seconds * 100));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(cs / 360000)}:${pad(Math.floor(cs / 6000) % 60)}:${pad(Math.floor(cs / 100) % 60)}.${pad(cs % 100)}`;
}

/** Spoken or typed text must never be read as an override tag. */
export function escapeAss(text: string): string {
  return text.replace(/\\/g, "＼").replace(/\{/g, "(").replace(/\}/g, ")").replace(/\s*[\r\n]+\s*/g, " ");
}

const ACTIVE = "{\\1c&H17FED1&}"; /* #d1fe17, written blue-green-red */
const REST = "{\\1c&HFFFFFF&}";

export function buildAss(options: {
  words: readonly Word[];
  /** Clip start in the source; word times are relative to the source. */
  offset: number;
  length: number;
  style: CaptionStyle;
  hook: string | null;
  layout: CaptionLayout;
}): string | null {
  const { offset, length, style, hook, layout } = options;
  const { width, height, font } = layout;
  const unit = Math.min(width, height) / 1080;
  const size = (n: number) => Math.round(n * unit);
  const vertical = height > width;
  const events: string[] = [];
  const line = (start: number, end: number, name: string, text: string) => {
    const a = Math.max(0, start);
    const b = Math.min(length, end);
    if (b - a >= 0.02) events.push(`Dialogue: 0,${stamp(a)},${stamp(b)},${name},,0,0,0,,${text}`);
  };

  if (hook?.trim()) line(0, Math.min(3.5, length), "Hook", `{\\fad(0,180)}${escapeAss(hook.trim())}`);

  if (style !== "off") {
    const words = options.words
      .filter((w) => w.end > offset && w.start < offset + length)
      .map((w) => ({ ...w, start: w.start - offset, end: w.end - offset }));
    const wide = width > height;
    for (const phrase of toPhrases(words, wide ? 38 : 22, wide ? 8 : 4)) {
      const plain = escapeAss(joinWords(phrase.words));
      if (style === "clean") {
        line(phrase.start, phrase.end, "Clean", plain);
        continue;
      }
      phrase.words.forEach((word, i) => {
        const from = i === 0 ? phrase.start : word.start;
        const to = phrase.words[i + 1]?.start ?? phrase.end;
        let text = "";
        phrase.words.forEach((other, j) => {
          const before = phrase.words[j - 1];
          if (before && !gluesTo(before.text, other.text)) text += " ";
          const body = escapeAss(other.text);
          text += j === i ? `${ACTIVE}${body}${REST}` : body;
        });
        line(from, to, "Pop", text);
      });
    }
  }

  if (events.length === 0) return null;

  /* Clear of the caption, buttons and progress bar the apps draw over the
     bottom fifth of a vertical video. */
  const low = Math.round(height * (vertical ? 0.27 : 0.08));
  const high = Math.round(height * (vertical ? 0.13 : 0.07));
  const side = Math.round(width * 0.08);
  const style_ = (name: string, px: number, border: string, align: number, margin: number) =>
    `Style: ${name},${font},${size(px)},&H00FFFFFF,&H00FFFFFF,${border},${align},${side},${side},${margin},-1`;
  /* Border style 4 is one box around the whole text; style 3 boxes each run on
     its own and leaves steps where fonts change. */
  /* Encoding -1 lets libass find the base direction itself, so a right-to-left
     line with a Latin name in it still runs the right way. */
  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    style_("Pop", 84, `&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,${size(6)},${size(3)}`, 2, low),
    style_("Clean", 62, `&H00000000,&H30000000,-1,0,0,0,100,100,0,0,4,0,${size(14)}`, 2, low),
    style_("Hook", 64, `&H00000000,&H00101010,-1,0,0,0,100,100,0,0,4,0,${size(20)}`, 8, high),
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...events,
    "",
  ].join("\n");
}

