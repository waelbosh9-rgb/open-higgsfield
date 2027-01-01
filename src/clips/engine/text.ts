import type { Word } from "../types.ts";

/* Scripts written without spaces between words. Hangul is left out: Korean
   does space its words. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const RTL = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u;
const SENTENCE_END = /[.!?…。！？؟۔।]["'”’»)\]]*$/u;

export function isRtl(text: string): boolean {
  return RTL.test(text);
}

/** True when `a` and `b` are written with no space between them. */
export function gluesTo(a: string, b: string): boolean {
  if (!a || !b) return true;
  if (/^[\p{P}]+$/u.test(b) && !/^[([{«“¿¡]/u.test(b)) return true;
  return UNSPACED.test(a.at(-1)!) && UNSPACED.test(b[0]!);
}

export function joinWords(words: readonly { text: string }[]): string {
  let out = "";
  for (const { text } of words) {
    if (!text) continue;
    out += out && !gluesTo(out, text) ? ` ${text}` : text;
  }
  return out;
}

export function endsSentence(text: string): boolean {
  return SENTENCE_END.test(text);
}

export interface Sentence {
  start: number;
  end: number;
  text: string;
  words: Word[];
}

/** Speech split at punctuation, at pauses, and at a length cap for transcripts
    that carry no punctuation at all, which is most auto captions. */
export function toSentences(words: readonly Word[], pause = 0.7, maxSeconds = 12): Sentence[] {
  const sentences: Sentence[] = [];
  let run: Word[] = [];
  const flush = () => {
    if (run.length === 0) return;
    sentences.push({ start: run[0]!.start, end: run.at(-1)!.end, text: joinWords(run), words: run });
    run = [];
  };
  words.forEach((word, i) => {
    run.push(word);
    const next = words[i + 1];
    if (
      !next ||
      endsSentence(word.text) ||
      next.start - word.end >= pause ||
      next.end - run[0]!.start > maxSeconds
    ) {
      flush();
    }
  });
  return sentences;
}

/** Cut on a word boundary, counting what a reader sees rather than code units. */
export function shorten(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const chars = [...clean];
  if (chars.length <= max) return clean;
  const cut = chars.slice(0, max - 1).join("");
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.5 ? cut.slice(0, space) : cut).replace(/[\s,;:،、-]+$/u, "")}…`;
}

export function toHashtag(raw: string): string {
  const body = raw.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}_]/gu, "");
  return body ? `#${body}` : "";
}

/** The post body as it is sent to a platform. */
export function composePost(clip: { description: string; hashtags: readonly string[] }): string {
  return [clip.description.trim(), clip.hashtags.join(" ").trim()].filter(Boolean).join("\n\n");
}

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
