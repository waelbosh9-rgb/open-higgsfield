import { NextResponse } from "next/server";

import { VOICE_LANGUAGES, VOICE_MAX_CHARS, type VoiceOption } from "@/openhiggsfield/voice";

/* Bridge to a VoiceStudio app running beside this server. It exists only where
   VOICESTUDIO_BASE_URL is set, so a hosted deploy answers "disabled" and the
   studio shows nothing. The origin comes from the environment, never from the
   request. */

const SPEECH_TIMEOUT_MS = 280_000;
const UNREACHABLE = "VoiceStudio is not answering. Open the app on this computer, then retry.";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function voiceStudio(path: string, init: RequestInit = {}) {
  const base = process.env.VOICESTUDIO_BASE_URL!.replace(/\/+$/, "");
  const key = process.env.VOICESTUDIO_API_KEY;
  const headers = new Headers(init.headers);
  // A wrong key is refused even where none is needed, so send one only if set.
  if (key) headers.set("authorization", `Bearer ${key}`);
  return fetch(`${base}${path}`, { ...init, headers, cache: "no-store" });
}

export async function GET() {
  if (!process.env.VOICESTUDIO_BASE_URL) return NextResponse.json({ enabled: false, voices: [] });
  try {
    const res = await voiceStudio("/v1/audio/voices", { signal: AbortSignal.timeout(5_000) });
    if (!res.ok) throw new Error(await failureOf(res));
    return NextResponse.json({ enabled: true, voices: profilesOf(await res.json()) });
  } catch (caught) {
    return NextResponse.json({ enabled: true, voices: [], error: messageOf(caught) });
  }
}

export async function POST(request: Request) {
  if (!process.env.VOICESTUDIO_BASE_URL) return fail("VoiceStudio is not connected", 404);
  // A cross-site form cannot send JSON without a preflight this route never answers.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fail("Expected JSON", 415);
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const voice = typeof body?.voice === "string" && body.voice ? body.voice : "default";
  const language = typeof body?.language === "string" ? body.language : "";
  if (!text) return fail("Write what the voice should say", 400);
  if (text.length > VOICE_MAX_CHARS) return fail(`Keep it under ${VOICE_MAX_CHARS} characters`, 400);
  if (!VOICE_LANGUAGES.some((entry) => entry.code === language)) return fail("Unknown language", 400);

  try {
    const res = await voiceStudio("/v1/audio/speech", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: "tts-1", // VoiceStudio's alias for whichever engine is active in the app
        input: text,
        voice,
        response_format: "wav", // the one audio type the upload allow-list takes
        ...(language ? { language } : {}),
      }),
      signal: AbortSignal.timeout(SPEECH_TIMEOUT_MS),
    });
    if (!res.ok) return fail(await failureOf(res), 502);
    const audio = await res.arrayBuffer();
    if (audio.byteLength === 0) return fail("VoiceStudio returned no audio", 502);
    return new NextResponse(audio, { headers: { "content-type": "audio/wav" } });
  } catch (caught) {
    return fail(messageOf(caught), 502);
  }
}

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/** Saved profiles only: the OpenAI names it also lists are all one default voice. */
function profilesOf(data: unknown): VoiceOption[] {
  const rows = (data as { voices?: unknown } | null)?.voices;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) =>
    row?.type === "profile" && typeof row.voice_id === "string" && typeof row.name === "string"
      ? [{ id: row.voice_id, name: row.name }]
      : [],
  );
}

async function failureOf(res: Response): Promise<string> {
  const data = (await res.json().catch(() => null)) as { error?: { message?: unknown } } | null;
  const message = data?.error?.message;
  return typeof message === "string" && message ? message : `VoiceStudio answered ${res.status}`;
}

function messageOf(caught: unknown): string {
  if (caught instanceof Error && caught.name === "TimeoutError") {
    return "VoiceStudio took too long. Try a shorter line, or check the app.";
  }
  // fetch reports a refused connection as a bare TypeError.
  if (caught instanceof TypeError) return UNREACHABLE;
  return caught instanceof Error ? caught.message : UNREACHABLE;
}
