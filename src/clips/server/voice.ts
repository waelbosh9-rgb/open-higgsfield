import { openAsBlob } from "node:fs";
import { writeFile } from "node:fs/promises";
import { basename } from "node:path";

import type { SoundEvent, Transcript, Word } from "../types.ts";
import { secret } from "./config.ts";

/* ElevenLabs does two jobs: it writes down what is said, in whichever language
   or accent it is said, and it lifts a voice out of a noisy room. */

const BASE = process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io";
const STT_MODEL = process.env.ELEVENLABS_STT_MODEL || "scribe_v3";

async function call(path: string, form: FormData, signal: AbortSignal): Promise<Response> {
  const key = secret("elevenlabsApiKey");
  if (!key) throw new Error("No ElevenLabs key is set");
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "xi-api-key": key },
    body: form,
    signal: AbortSignal.any([signal, AbortSignal.timeout(20 * 60_000)]),
  });
  if (response.ok) return response;
  const body = (await response.json().catch(() => null)) as { detail?: { message?: string } | string } | null;
  const detail = typeof body?.detail === "string" ? body.detail : body?.detail?.message;
  throw new Error(`ElevenLabs: ${detail ?? `error ${response.status}`}`);
}

interface ScribeWord {
  text: string;
  start?: number | null;
  end?: number | null;
  type: "word" | "spacing" | "audio_event";
}

export function fromScribe(body: { language_code?: string; words?: ScribeWord[] }): Transcript {
  const words: Word[] = [];
  const events: SoundEvent[] = [];
  for (const item of body.words ?? []) {
    if (typeof item.start !== "number" || typeof item.end !== "number") continue;
    const text = item.text.trim();
    if (!text) continue;
    if (item.type === "audio_event") {
      events.push({ label: text.replace(/^[([]|[)\]]$/g, ""), start: item.start, end: item.end });
    } else if (item.type === "word") {
      words.push({ text, start: item.start, end: item.end });
    }
  }
  return { language: body.language_code ?? null, words, events, source: "elevenlabs" };
}

export async function transcribe(audioFile: string, signal: AbortSignal): Promise<Transcript> {
  const form = new FormData();
  form.set("model_id", STT_MODEL);
  form.set("timestamps_granularity", "word");
  form.set("tag_audio_events", "true");
  form.set("file", await openAsBlob(audioFile), basename(audioFile));
  const response = await call("/v1/speech-to-text", form, signal);
  return fromScribe((await response.json()) as Parameters<typeof fromScribe>[0]);
}

/** Voice only, with room, traffic and music taken out. */
export async function isolateVoice(audioFile: string, output: string, signal: AbortSignal): Promise<void> {
  const form = new FormData();
  form.set("audio", await openAsBlob(audioFile), "clip.wav");
  const response = await call("/v1/audio-isolation", form, signal);
  await writeFile(output, Buffer.from(await response.arrayBuffer()));
}
