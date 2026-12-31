"use client";

import { useEffect, useRef, useState } from "react";

import { UploadIcon } from "@/openhiggsfield/icons";

import { DEFAULT_OPTIONS, type ClipsStatus, type ProjectOptions } from "../types.ts";
import { api, message, sendFile } from "./api.ts";
import { CAPTION_LABELS, Choice, REFRAME_LABELS, RIGHTS_LABELS, Toggle } from "./fields.tsx";

const REMEMBER = "clips-options";

/* Suggestions only. Any language, dialect or country can be typed. */
const VOICES = [
  "Egyptian Arabic", "Gulf Arabic", "Levantine Arabic", "Iraqi Arabic", "Moroccan Darija", "Algerian Darija", "Tunisian Arabic", "Sudanese Arabic", "Modern Standard Arabic",
  "American English", "British English", "Australian English", "Indian English", "Nigerian English", "Nigerian Pidgin",
  "Mexican Spanish", "Spanish from Spain", "Argentine Spanish", "Colombian Spanish", "Brazilian Portuguese", "European Portuguese",
  "French", "Canadian French", "West African French", "German", "Swiss German", "Austrian German", "Italian", "Dutch", "Polish", "Romanian", "Greek", "Swedish",
  "Turkish", "Kurdish (Kurmanji)", "Kurdish (Sorani)", "Persian", "Dari", "Pashto", "Hebrew", "Amazigh", "Somali", "Amharic", "Swahili", "Hausa", "Yoruba", "Zulu",
  "Hindi", "Hinglish", "Urdu", "Punjabi", "Bengali", "Tamil", "Telugu", "Marathi", "Nepali", "Sinhala",
  "Mandarin (simplified)", "Mandarin (Taiwan)", "Cantonese", "Japanese", "Korean", "Vietnamese", "Thai", "Indonesian", "Malay", "Filipino (Taglish)",
  "Russian", "Ukrainian", "Kazakh", "Uzbek", "Azerbaijani", "Armenian", "Georgian",
];

const LENGTHS = [
  { value: "15-30", label: "15 to 30 seconds" },
  { value: "15-60", label: "15 to 60 seconds" },
  { value: "30-60", label: "30 to 60 seconds" },
  { value: "30-90", label: "30 to 90 seconds" },
  { value: "60-180", label: "1 to 3 minutes" },
];

export function NewVideo({ status, onStarted }: { status: ClipsStatus | null; onStarted: (ids: string[]) => void }) {
  const [links, setLinks] = useState("");
  const [options, setOptions] = useState<ProjectOptions>(DEFAULT_OPTIONS);
  const [sending, setSending] = useState<number | "links" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REMEMBER) ?? "{}") as Partial<ProjectOptions>;
      /* Rights belong to one video, so they are asked for each time. */
      setOptions({ ...DEFAULT_OPTIONS, ...saved, rights: "unsure" });
    } catch {
      /* Private windows can refuse storage; the defaults stand. */
    }
  }, []);

  const set = <K extends keyof ProjectOptions>(key: K, value: ProjectOptions[K]) =>
    setOptions((current) => {
      const next = { ...current, [key]: value };
      try {
        localStorage.setItem(REMEMBER, JSON.stringify(next));
      } catch {
        /* As above. */
      }
      return next;
    });

  async function sendLinks() {
    const list = links.split(/\s+/).filter(Boolean);
    if (list.length === 0) return;
    setSending("links");
    setError(null);
    try {
      const { ids } = await api<{ ids: string[] }>("/projects", { method: "POST", json: { links: list, options } });
      setLinks("");
      onStarted(ids);
    } catch (caught) {
      setError(message(caught));
    } finally {
      setSending(null);
    }
  }

  async function sendFiles(files: FileList | null) {
    if (!files?.length || sending !== null) return;
    setError(null);
    const ids: string[] = [];
    try {
      for (const file of files) {
        setSending(0);
        ids.push(...(await sendFile(file, options, setSending)).ids);
      }
    } catch (caught) {
      setError(message(caught));
    } finally {
      setSending(null);
      if (picker.current) picker.current.value = "";
      if (ids.length) onStarted(ids);
    }
  }

  return (
    <section className="clp-new">
      <h1>Turn a long video into clips</h1>
      <p className="clp-lead">Paste links from YouTube, Twitch, TikTok, Facebook or another video site. The strongest moments come back cut, captioned and described.</p>

      <form
        className="clp-drop"
        data-over={over}
        onSubmit={(event) => {
          event.preventDefault();
          void sendLinks();
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (event.dataTransfer.files.length) void sendFiles(event.dataTransfer.files);
        }}
      >
        <textarea
          aria-label="Video links, one per line"
          placeholder="https://www.youtube.com/watch?v=…&#10;One link per line, or drop a video file here"
          rows={3}
          value={links}
          spellCheck={false}
          onChange={(event) => setLinks(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void sendLinks();
          }}
        />
        <div className="clp-drop-row">
          <button type="button" className="clp-btn" disabled={sending !== null} onClick={() => picker.current?.click()}>
            <UploadIcon /> Upload a file
          </button>
          <input ref={picker} type="file" accept="video/*,.mkv,.ts,.flv" multiple hidden onChange={(e) => void sendFiles(e.target.files)} />
          {typeof sending === "number" && (
            <span className="clp-sending" role="status">Uploading {Math.round(sending * 100)}%</span>
          )}
          <button type="submit" className="clp-btn clp-btn--go" disabled={sending !== null || !links.trim()}>
            {sending === "links" ? "Starting…" : "Find the moments"}
          </button>
        </div>
      </form>
      {error && <p className="clp-error" role="alert">{error}</p>}
      {status && !status.ffmpeg && <p className="clp-error" role="alert">ffmpeg is missing on this server, so nothing can be cut.</p>}
      {status && !status.ytdlp && <p className="clp-error" role="alert">yt-dlp is missing on this server, so only uploaded files work.</p>}

      <div className="clp-options">
        <Choice label="Shape" value={options.aspect} onChange={(v) => set("aspect", v)} options={[
          { value: "9:16", label: "Vertical 9:16" }, { value: "1:1", label: "Square 1:1" }, { value: "16:9", label: "Wide 16:9" }]} />
        <Choice label="Clips" value={options.count} onChange={(v) => set("count", v)} options={[3, 5, 8, 12, 20].map((n) => ({ value: n, label: `Up to ${n}` }))} />
        <Choice
          label="Length"
          value={`${options.minSeconds}-${options.maxSeconds}`}
          options={LENGTHS}
          onChange={(value) => {
            const [min, max] = value.split("-").map(Number);
            set("minSeconds", min!);
            set("maxSeconds", max!);
          }}
        />
        <Choice label="Framing" value={options.reframe} options={REFRAME_LABELS} onChange={(v) => set("reframe", v)} />
        <Choice label="Captions" value={options.captions} options={CAPTION_LABELS} onChange={(v) => set("captions", v)} />
        <Choice label="Source quality" value={options.maxHeight} onChange={(v) => set("maxHeight", v)} options={[
          { value: 1080, label: "1080p, faster" }, { value: 2160, label: "Up to 4K, sharper" }]} />
        <label className="clp-field">
          <span>Write in</span>
          <input list="clp-voices" dir="auto" placeholder="Same as the video" maxLength={60} value={options.language === "auto" ? "" : options.language} onChange={(e) => set("language", e.target.value || "auto")} />
          <datalist id="clp-voices">{VOICES.map((v) => <option key={v} value={v} />)}</datalist>
        </label>
        <label className="clp-field">
          <span>Audience country</span>
          <input dir="auto" placeholder="Anywhere" maxLength={60} value={options.audience} onChange={(e) => set("audience", e.target.value)} />
        </label>
        <Choice label="Your right to use it" value={options.rights} options={RIGHTS_LABELS} onChange={(v) => set("rights", v)} />
      </div>
      <div className="clp-toggles">
        <Toggle checked={options.enhance} onChange={(v) => set("enhance", v)}>Enhance voice</Toggle>
        <Toggle checked={options.hook} onChange={(v) => set("hook", v)}>Show the hook line at the start</Toggle>
      </div>
    </section>
  );
}
