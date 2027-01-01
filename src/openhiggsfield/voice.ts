export interface VoiceOption {
  id: string;
  name: string;
}

/** VoiceStudio's own cap on one speech request. */
export const VOICE_MAX_CHARS = 4096;

/** Codes are the ones VoiceStudio's OmniVoice engine lists. Sudanese Arabic is
    its own language there, not a flavour of Standard Arabic. */
export const VOICE_LANGUAGES = [
  { code: "", label: "Auto" },
  { code: "en", label: "English" },
  { code: "fr", label: "French" },
  { code: "apd", label: "Sudanese Arabic" },
  { code: "arb", label: "Standard Arabic" },
] as const;

export interface VoiceStatus {
  enabled: boolean;
  voices: VoiceOption[];
  error?: string;
}

export async function loadVoices(): Promise<VoiceStatus> {
  const res = await fetch("/api/voice");
  if (!res.ok) return { enabled: false, voices: [] };
  return (await res.json()) as VoiceStatus;
}

export async function makeSpeech(input: {
  text: string;
  voice: string;
  language: string;
}): Promise<File> {
  const res = await fetch("/api/voice", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "VoiceStudio could not make that line");
  }
  return new File([await res.blob()], `voice-${Date.now()}.wav`, { type: "audio/wav" });
}
