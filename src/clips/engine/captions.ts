import type { CaptionLook, CaptionStyle, EditedCaptions, Phrase, Word } from "../types.ts";
import { endsSentence, gluesTo, joinWords } from "./text.ts";

/* Captions as an ASS script, burned in by libass, which shapes Arabic, stacks
   Thai marks and falls back across installed fonts on its own. */

export interface CaptionLayout {
  width: number;
  height: number;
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

/** The look a style starts from, before anyone changes it. */
export function defaultLook(style: CaptionStyle, vertical: boolean): CaptionLook {
  const pop = style !== "clean";
  return {
    font: "Noto Sans",
    size: pop ? 100 : 75,
    color: "#ffffff",
    highlight: pop ? "#d1fe17" : "#ffffff",
    back: pop ? "outline" : "box",
    backColor: "#101010",
    /* Clear of the buttons and text the apps draw over the bottom fifth of a
       vertical video. */
    position: vertical ? 73 : 92,
    words: vertical ? 4 : 8,
    upper: false,
  };
}

/** Words grouped the way a look asks for. */
export function groupWords(words: readonly Word[], look: Pick<CaptionLook, "words">): Phrase[] {
  return toPhrases(words, Math.max(10, Math.round(look.words * 5.5)), look.words);
}

/** The lines a clip shows: what was edited, and the transcript around it. */
export function clipPhrases(
  words: readonly Word[],
  edited: EditedCaptions | null | undefined,
  look: Pick<CaptionLook, "words">,
  from: number,
  to: number,
): Phrase[] {
  /* A word belongs where most of it is said, so a cut does not flash the tail
     of the sentence before. */
  const within = (a: number, b: number) =>
    words.filter((w) => (w.start + w.end) / 2 > a && (w.start + w.end) / 2 < b);
  if (!edited) return groupWords(within(from, to), look);
  const lines = edited.lines.filter((l) => l.end > from && l.start < to);
  return [
    ...(from < edited.from ? groupWords(within(from, edited.from), look) : []),
    ...lines,
    ...(to > edited.to ? groupWords(within(edited.to, to), look) : []),
  ];
}

/** #rrggbb as ASS writes it: blue, green, red. */
function assColor(hex: string): string {
  const [, r, g, b] = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex) ?? [, "ff", "ff", "ff"];
  return `${b}${g}${r}`.toUpperCase();
}

export function buildAss(options: {
  /** In seconds of the source. */
  phrases: readonly Phrase[];
  /** Clip start in the source. */
  offset: number;
  length: number;
  style: CaptionStyle;
  look: CaptionLook;
  hook: string | null;
  layout: CaptionLayout;
}): string | null {
  const { offset, length, style, look, hook, layout } = options;
  const { width, height } = layout;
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
    const cased = (text: string) => escapeAss(look.upper ? text.toLocaleUpperCase() : text);
    const active = `{\\1c&H${assColor(look.highlight)}&}`;
    const rest = `{\\1c&H${assColor(look.color)}&}`;
    const highlights = look.highlight.toLowerCase() !== look.color.toLowerCase();
    for (const phrase of options.phrases) {
      const start = phrase.start - offset;
      const end = phrase.end - offset;
      if (!highlights) {
        line(start, end, "Caption", cased(joinWords(phrase.words)));
        continue;
      }
      phrase.words.forEach((word, i) => {
        const from = i === 0 ? start : word.start - offset;
        const next = phrase.words[i + 1];
        const to = next ? next.start - offset : end;
        let text = "";
        phrase.words.forEach((other, j) => {
          const before = phrase.words[j - 1];
          if (before && !gluesTo(before.text, other.text)) text += " ";
          const body = cased(other.text);
          text += j === i ? `${active}${body}${rest}` : body;
        });
        line(from, to, "Caption", text);
      });
    }
  }

  if (events.length === 0) return null;

  const bottom = Math.round(height * (1 - look.position / 100));
  const high = Math.round(height * (vertical ? 0.13 : 0.07));
  const side = Math.round(width * 0.08);
  const px = 84 * (look.size / 100);
  const back = assColor(look.backColor);
  const frame = {
    outline: `&H00${back},&H80000000,-1,0,0,0,100,100,0,0,1,${size(px * 0.075)},${size(px * 0.035)}`,
    /* Border style 4 is one box around the whole text; style 3 boxes each run
       on its own and leaves steps where fonts change. */
    box: `&H00000000,&H00${back},-1,0,0,0,100,100,0,0,4,0,${size(px * 0.22)}`,
    none: "&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0",
  }[look.back];
  const text = `&H00${assColor(look.color)}`;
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
    `Style: Caption,${look.font},${size(px)},${text},${text},${frame},2,${side},${side},${bottom},-1`,
    `Style: Hook,Noto Sans,${size(64)},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00101010,-1,0,0,0,100,100,0,0,4,0,${size(20)},8,${side},${side},${high},-1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...events,
    "",
  ].join("\n");
}
