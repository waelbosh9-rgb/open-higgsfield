"use client";

import { useEffect, useRef, useState } from "react";

import { CloseIcon } from "@/openhiggsfield/icons";

import { PLATFORMS, type ClipsStatus, type Platform, type SecretField } from "../types.ts";
import { api, message } from "./api.ts";
import { PLATFORM_NAMES } from "./clip-card.tsx";

const APPS: Record<Platform, { where: string; id: [SecretField, string]; secret: [SecretField, string]; about: string }> = {
  youtube: {
    where: "https://console.cloud.google.com/apis/credentials",
    id: ["youtubeClientId", "Client ID"],
    secret: ["youtubeClientSecret", "Client secret"],
    about: "Uploads go to your channel as Shorts. Google keeps them private until it has audited your app.",
  },
  tiktok: {
    where: "https://developers.tiktok.com/apps",
    id: ["tiktokClientKey", "Client key"],
    secret: ["tiktokClientSecret", "Client secret"],
    about: "Clips arrive as a draft in your TikTok inbox, and you finish the post there.",
  },
  facebook: {
    where: "https://developers.facebook.com/apps",
    id: ["facebookAppId", "App ID"],
    secret: ["facebookAppSecret", "App secret"],
    about: "Clips are posted as reels to the first Page you share, up to 90 seconds long.",
  },
};

export function Settings({
  status,
  onStatus,
  onClose,
}: {
  status: ClipsStatus;
  onStatus: (next: ClipsStatus) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<Partial<Record<SecretField, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      onStatus(await api<ClipsStatus>("/settings", { method: "POST", json: values }));
      setValues({});
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect(platform: Platform) {
    try {
      await api(`/connect/${platform}`, { method: "DELETE" });
      onStatus(await api<ClipsStatus>("/status"));
    } catch (caught) {
      setError(message(caught));
    }
  }

  const input = (field: SecretField, label: string, saved: boolean) => (
    <label className="clp-field" key={field}>
      <span>{label}</span>
      <input
        type="password"
        autoComplete="off"
        spellCheck={false}
        placeholder={saved ? "Saved. Type to replace" : ""}
        value={values[field] ?? ""}
        onChange={(e) => setValues((v) => ({ ...v, [field]: e.target.value }))}
      />
    </label>
  );
  const typed = Object.values(values).some((v) => v?.trim());
  const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v?.trim()));

  return (
    <dialog
      ref={dialog}
      className="clp-dialog"
      aria-labelledby="clp-settings-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current?.close()}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (Object.keys(filled).length) void save();
        }}
      >
        <header>
          <h2 id="clp-settings-title">Settings</h2>
          <button type="button" className="ohf-icon-btn" aria-label="Close" onClick={() => dialog.current?.close()}><CloseIcon /></button>
        </header>

        <section>
          <h3>Smarter results</h3>
          <p className="clp-hint">Keys stay on your server. Both services charge your own account.</p>
          {input("anthropicApiKey", "Claude key: picks moments and writes in any dialect", status.claude)}
          {input("elevenlabsApiKey", "ElevenLabs key: captions in any language, studio voice", status.elevenlabs)}
        </section>

        {PLATFORMS.map((platform) => {
          const app = APPS[platform];
          const state = status.platforms[platform];
          return (
            <section key={platform}>
              <div className="clp-platform">
                <h3>{PLATFORM_NAMES[platform]}</h3>
                {state.account ? (
                  <>
                    <span className="clp-account" dir="auto">{state.account}</span>
                    <button type="button" className="clp-btn clp-btn--quiet" onClick={() => void disconnect(platform)}>Disconnect</button>
                  </>
                ) : state.configured ? (
                  <a className="clp-btn clp-btn--go" href={`/api/clips/connect/${platform}`}>Connect</a>
                ) : null}
              </div>
              <p className="clp-hint">{app.about}</p>
              {!state.account && (
                <details open={!state.configured && undefined}>
                  <summary>{state.configured ? "Change the app keys" : "Set up"}</summary>
                  <p className="clp-hint">
                    Create an app in the <a href={app.where} target="_blank" rel="noreferrer">{PLATFORM_NAMES[platform]} developer console</a> and give it this redirect address:
                  </p>
                  <code className="clp-code">{status.redirectBase}/{platform}/callback</code>
                  {input(app.id[0], app.id[1], state.configured)}
                  {input(app.secret[0], app.secret[1], state.configured)}
                </details>
              )}
            </section>
          );
        })}

        <section>
          <h3>Site cookies</h3>
          <p className="clp-hint">
            YouTube often asks servers to sign in. Paste a cookies.txt export from a spare account to get past that. It works as a login, so do not use your main account.
          </p>
          <label className="clp-field"><span>cookies.txt</span>
            <textarea rows={3} spellCheck={false} value={values.siteCookies ?? ""} onChange={(e) => setValues((v) => ({ ...v, siteCookies: e.target.value }))} />
          </label>
        </section>

        {error && <p className="clp-error" role="alert">{error}</p>}
        <footer>
          <button type="submit" className="clp-btn clp-btn--go" disabled={busy || !typed}>{busy ? "Saving…" : "Save keys"}</button>
        </footer>
      </form>
    </dialog>
  );
}
