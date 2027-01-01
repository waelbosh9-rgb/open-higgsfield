import { defaultLook, groupWords } from "../engine/captions.ts";
import { spread, toSentences } from "../engine/text.ts";
import type { Clip, EditedCaptions, Project, Transcript, Word } from "../types.ts";
import { translateLines } from "./brain.ts";

function look(project: Project, clip: Clip) {
  return clip.look ?? defaultLook(clip.captions, project.options.aspect === "9:16");
}

function spoken(words: readonly Word[], clip: Clip): Word[] {
  return words.filter((w) => (w.start + w.end) / 2 > clip.start && (w.start + w.end) / 2 < clip.end);
}

const shortWords = (words: number, text: string) =>
  /* One or two words at a time flash past in a language the viewer reads
     rather than hears. */
  /\s/.test(text) ? Math.max(3, words) : words;

/** Translated captions for several clips in one go, timed to the speech. */
export async function translateClips(
  project: Project,
  clips: readonly Clip[],
  words: readonly Word[],
  language: string,
  signal: AbortSignal,
): Promise<(EditedCaptions | null)[]> {
  const sentences = clips.map((clip) => toSentences(spoken(words, clip), 0.7, 6));
  const texts = await translateLines(
    sentences.flat().map((s) => s.text),
    language,
    [project.source.title, project.topic].filter(Boolean).join(". "),
    signal,
  );
  let at = 0;
  return clips.map((clip, i) => {
    if (sentences[i]!.length === 0) return null;
    const lines = sentences[i]!.flatMap((s) => {
      const text = texts[at++]!;
      return groupWords(spread(text, s.start, s.end), { words: shortWords(look(project, clip).words, text) });
    });
    return { from: clip.start, to: clip.end, lines: untangle(lines) };
  });
}

/** Each group holds its text a little past the last word; that must not run
    into the next one. */
function untangle(lines: EditedCaptions["lines"]): EditedCaptions["lines"] {
  lines.forEach((line, i) => {
    const next = lines[i + 1];
    if (next && line.end > next.start) line.end = Math.max(line.start + 0.05, next.start);
  });
  return lines;
}

/** Captions the site itself translated, used when there is no Claude key. */
export function fromTranslatedTrack(project: Project, clip: Clip, track: Transcript): EditedCaptions | null {
  const words = spoken(track.words, clip);
  if (words.length === 0) return null;
  const many = shortWords(look(project, clip).words, words.length > 1 ? "a b" : "");
  return { from: clip.start, to: clip.end, lines: groupWords(words, { words: many }) };
}
