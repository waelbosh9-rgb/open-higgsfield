"use client";

import { useEffect, useState, type FormEvent } from "react";

import { VOICE_LANGUAGES, VOICE_MAX_CHARS, loadVoices, makeSpeech, type VoiceStatus } from "./voice";

/** Speak a line with a VoiceStudio voice and hand the WAV to the upload path.
    Renders nothing unless this server is connected to VoiceStudio. */
export function VoiceForm({
  disabled,
  onFile,
}: {
  disabled: boolean;
  onFile: (file: File) => Promise<void>;
}) {
  const [status, setStatus] = useState<VoiceStatus | null>(null);
  const [text, setText] = useState("");
  const [voice, setVoice] = useState("default");
  const [language, setLanguage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      setStatus(await loadVoices());
    } catch {
      setStatus(null);
    }
  }
  useEffect(() => void refresh(), []);

  if (!status?.enabled) return null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onFile(await makeSpeech({ text, voice, language }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "VoiceStudio could not make that line");
    } finally {
      setBusy(false);
    }
  }

  const problem = error ?? status.error;
  return (
    <form className="ohf-voice" onSubmit={(event) => void onSubmit(event)}>
      <label className="ohf-field">
        <span className="ohf-field-label">Make a voice line</span>
        <textarea
          className="ohf-input"
          dir="auto"
          rows={2}
          maxLength={VOICE_MAX_CHARS}
          placeholder="What should the voice say?"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className="ohf-voice-row">
        <select
          className="ohf-input"
          aria-label="Voice"
          value={voice}
          onChange={(event) => setVoice(event.target.value)}
        >
          <option value="default">Default voice</option>
          {status.voices.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
        <select
          className="ohf-input"
          aria-label="Language"
          value={language}
          onChange={(event) => setLanguage(event.target.value)}
        >
          {VOICE_LANGUAGES.map((entry) => (
            <option key={entry.code} value={entry.code}>
              {entry.label}
            </option>
          ))}
        </select>
        <button type="submit" className="ohf-btn-accent" disabled={disabled || busy || !text.trim()}>
          {busy ? "Making…" : "Make voice"}
        </button>
      </div>
      {problem ? (
        <div className="ohf-alert" role="alert">
          <span className="ohf-alert-text">{problem}</span>
          {status.error && (
            <button type="button" className="ohf-btn-quiet" onClick={() => void refresh()}>
              Retry
            </button>
          )}
        </div>
      ) : (
        <span className="ohf-voice-hint">
          Made on this computer, then uploaded to a public link so the video model can read it.
        </span>
      )}
    </form>
  );
}
