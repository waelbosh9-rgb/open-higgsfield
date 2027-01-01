import path from "node:path";

import { defaultLook, groupWords } from "../engine/captions.ts";
import { spread, toSentences } from "../engine/text.ts";
import type { Clip, EditedCaptions, Project, Transcript, Word } from "../types.ts";
import { translateLines } from "./brain.ts";
import { readJson, secret } from "./config.ts";
import { loadTranscript, projectDir } from "./store.ts";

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

/** True when `wanted` names the language already spoken, with no dialect or
    country added to it. */
export function isSpoken(wanted: string, spokenCode: string | null | undefined): boolean {
  if (!spokenCode) return false;
  const ask = wanted.trim().toLowerCase();
  try {
    const code = spokenCode.split("-")[0]!;
    return [new Intl.DisplayNames(["en"], { type: "language" }).of(code), new Intl.DisplayNames([code], { type: "language" }).of(code)]
      .some((name) => name?.toLowerCase() === ask);
  } catch {
    return false;
  }
}

/** A reason a person can act on, as opposed to a fault. */
export class CannotTranslate extends Error {}

/** Captions for these clips in the language asked for; null entries mean the
    words as spoken. */
export async function subtitlesFor(
  project: Project,
  clips: readonly Clip[],
  language: string,
  signal: AbortSignal,
): Promise<(EditedCaptions | null)[]> {
  const transcript = loadTranscript(project.id);
  if (!language || isSpoken(language, transcript?.language)) return clips.map(() => null);
  if (!transcript?.words.length) {
    throw new CannotTranslate(`There are no spoken words to translate into ${language}. Hearing them needs an ElevenLabs key.`);
  }
  if (secret("anthropicApiKey")) return translateClips(project, clips, transcript.words, language, signal);
  const site = readJson<{ translated?: Transcript | null }>(path.join(projectDir(project.id), "fetched.json"))?.translated;
  if (site?.words.length && language === project.options.subtitles) {
    return clips.map((clip) => fromTranslatedTrack(project, clip, site));
  }
  throw new CannotTranslate(`Subtitles in ${language} need a Claude key for this video. Add one in Settings.`);
}
