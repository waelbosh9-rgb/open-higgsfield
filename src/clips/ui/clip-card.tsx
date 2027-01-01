"use client";

import { useEffect, useRef, useState } from "react";

import { CopyIcon, DownloadIcon, RetryIcon, TrashIcon, WaveBadgeIcon } from "@/openhiggsfield/icons";

import { composePost } from "../engine/text.ts";
import { PLATFORMS, type Clip, type ClipsStatus, type Platform, type Privacy, type Project } from "../types.ts";
import { api, clock, message } from "./api.ts";
import { CaptionEditor } from "./caption-editor.tsx";
import { CAPTION_LABELS, Choice, REFRAME_LABELS, Toggle } from "./fields.tsx";

export const PLATFORM_NAMES: Record<Platform, string> = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook" };

type Draft = Pick<Clip, "start" | "end" | "hook" | "title" | "description" | "reframe" | "captions" | "showHook" | "enhance"> & {
  tags: string;
};

const toDraft = (clip: Clip): Draft => ({
  start: clip.start,
  end: clip.end,
  hook: clip.hook,
  title: clip.title,
  description: clip.description,
  reframe: clip.reframe,
  captions: clip.captions,
  showHook: clip.showHook,
  enhance: clip.enhance,
  tags: clip.hashtags.join(" "),
});

/* A change to any of these is only visible in a new cut. */
const PICTURE = ["start", "end", "hook", "reframe", "captions", "showHook", "enhance"] as const;

export function ClipCard({
  project,
  clip,
  status,
  active,
  onChanged,
  onSettings,
}: {
  project: Project;
  clip: Clip;
  status: ClipsStatus | null;
  active: boolean;
  onChanged: () => void;
  onSettings: () => void;
}) {
  const [draft, setDraft] = useState(() => toDraft(clip));
  const [editing, setEditing] = useState(false);
  const [captioning, setCaptioning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [privacy, setPrivacy] = useState<Privacy>("private");
  /* What the file on disk was cut with, so the button can tell what is new. */
  const [cutWith, setCutWith] = useState(() => toDraft(clip));
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (active) root.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [active]);

  const path = `/projects/${project.id}/clips/${clip.id}`;
  const stored = clip.version > 0 && clip.stored !== false;
  const working = clip.status === "queued" || clip.status === "rendering";
  const stale = PICTURE.some((key) => draft[key] !== cutWith[key]);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  async function act(job: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await job();
      onChanged();
      return true;
    } catch (caught) {
      setError(message(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const store = (next: Draft) => {
    const { tags, ...rest } = next;
    /* Picking another caption style here means wanting that style's look. */
    const look = next.captions !== cutWith.captions ? { look: null } : {};
    return api<Clip>(path, { method: "PATCH", json: { ...rest, ...look, hashtags: tags.split(/[\s,،]+/).filter(Boolean) } });
  };

  const saveText = () => {
    if (toDraft(clip).title === draft.title && clip.description === draft.description && clip.hashtags.join(" ") === draft.tags) return;
    /* Only the words are stored here; timing waits for "Cut again". */
    void act(() =>
      api(path, {
        method: "PATCH",
        json: { title: draft.title, description: draft.description, hashtags: draft.tags.split(/[\s,،]+/).filter(Boolean) },
      }),
    );
  };

  const cutAgain = async (next: Draft = draft) => {
    const done = await act(async () => {
      await store(next);
      await api(`${path}/render`, { method: "POST" });
    });
    if (done) {
      setDraft(next);
      setCutWith(next);
    }
  };

  async function copy() {
    try {
      await navigator.clipboard.writeText([draft.title, composePost({ description: draft.description, hashtags: draft.tags.split(/\s+/) })].join("\n\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("The browser blocked copying. Select the text instead.");
    }
  }

  const file = `/api/clips${path}/file`;
  const locked = project.options.rights === "unsure";

  return (
    <article ref={root} className="clp-card" data-active={active} aria-label={clip.title}>
      <div className="clp-screen" style={{ aspectRatio: project.options.aspect.replace(":", " / ") }}>
        {clip.version > 0 && !stored && clip.status === "ready" && (
          <div className="clp-dropped" style={{ backgroundImage: `url("${`/api/clips${path}/file`}?kind=jpg&v=${clip.version}")` }}>
            <span>The video file was removed to save space. Everything else is kept.</span>
            <button type="button" className="clp-btn clp-btn--go" disabled={busy} onClick={() => void cutAgain()}>Bring it back</button>
          </div>
        )}
        {stored ? (
          <video
            key={clip.version}
            controls
            playsInline
            preload="none"
            poster={`${file}?kind=jpg&v=${clip.version}`}
            src={`${file}?v=${clip.version}`}
          />
        ) : null}
        {working && (
          <div className="clp-cutting" role="status">
            <span>{clip.status === "queued" || (clip.progress === 0 && !clip.fetching) ? "Waiting to be cut" : clip.fetching ? "Downloading this moment in full quality" : `Cutting ${Math.round(clip.progress * 100)}%`}</span>
            <i style={{ transform: `scaleX(${clip.progress})` }} />
          </div>
        )}
        {clip.status === "failed" && <div className="clp-cutting clp-cutting--bad">{clip.error}</div>}
      </div>

      <div className="clp-body">
        <div className="clp-card-head">
          <strong className="clp-score" title="Rank inside this video, not a promise of views">{clip.score}</strong>
          <div>
            <div className="clp-time">{clock(clip.start)} to {clock(clip.end)}, {Math.round(clip.end - clip.start)} seconds</div>
            <div className="clp-why" dir="auto">{clip.reasons.join(". ")}</div>
          </div>
        </div>

        <label className="clp-field"><span>Title</span>
          <input dir="auto" value={draft.title} maxLength={200} onChange={(e) => set("title", e.target.value)} onBlur={saveText} />
        </label>
        <label className="clp-field"><span>Description</span>
          <textarea dir="auto" rows={4} value={draft.description} maxLength={4000} onChange={(e) => set("description", e.target.value)} onBlur={saveText} />
        </label>
        <label className="clp-field"><span>Hashtags</span>
          <input dir="auto" value={draft.tags} onChange={(e) => set("tags", e.target.value)} onBlur={saveText} />
        </label>

        <div className="clp-row">
          <button
            type="button"
            className="clp-btn"
            aria-pressed={draft.enhance}
            disabled={busy || working || !project.source.hasAudio}
            onClick={() => void cutAgain({ ...draft, enhance: !draft.enhance })}
            title={draft.enhance ? "Go back to the original sound" : "Remove noise and lift the voice"}
          >
            <WaveBadgeIcon size={14} /> {draft.enhance ? "Voice enhanced" : "Enhance voice"}
          </button>
          <button type="button" className="clp-btn" aria-expanded={editing} onClick={() => setEditing(!editing)}>Edit the cut</button>
          <button type="button" className="clp-btn" disabled={busy || working || !stored} onClick={() => setCaptioning(true)}>Edit captions</button>
        </div>

        {editing && (
          <div className="clp-edit">
            <label className="clp-field"><span>Starts at (seconds)</span>
              <input type="number" step={0.1} min={0} value={draft.start} onChange={(e) => set("start", Number(e.target.value))} />
            </label>
            <label className="clp-field"><span>Ends at (seconds)</span>
              <input type="number" step={0.1} min={0} value={draft.end} onChange={(e) => set("end", Number(e.target.value))} />
            </label>
            <Choice label="Framing" value={draft.reframe} options={REFRAME_LABELS} onChange={(v) => set("reframe", v)} />
            <Choice label="Captions" value={draft.captions} options={CAPTION_LABELS} onChange={(v) => set("captions", v)} />
            <label className="clp-field clp-wide"><span>Hook line</span>
              <input dir="auto" value={draft.hook} maxLength={120} onChange={(e) => set("hook", e.target.value)} />
            </label>
            <Toggle checked={draft.showHook} onChange={(v) => set("showHook", v)}>Show the hook line</Toggle>
          </div>
        )}
        {(stale || clip.status === "failed") && (
          <button type="button" className="clp-btn clp-btn--go" disabled={busy || working} onClick={() => void cutAgain()}>
            <RetryIcon /> Cut again
          </button>
        )}

        <div className="clp-row">
          <a className="clp-btn" aria-disabled={!stored} href={stored ? `${file}?download=1&v=${clip.version}` : undefined} download>
            <DownloadIcon /> Download
          </a>
          <button type="button" className="clp-btn" onClick={() => void copy()}><CopyIcon /> {copied ? "Copied" : "Copy text"}</button>
          <button type="button" className="clp-btn clp-btn--icon" aria-label="Delete clip" title="Delete clip" disabled={busy || working} onClick={() => void act(() => api(path, { method: "DELETE" }))}>
            <TrashIcon />
          </button>
        </div>

        <div className="clp-publish">
          {locked ? (
            <p className="clp-hint">To publish, set your right to use this video at the top.</p>
          ) : (
            <>
              <Choice label="Who can see it" value={privacy} onChange={setPrivacy} options={[
                { value: "private", label: "Only me" }, { value: "unlisted", label: "Anyone with the link" }, { value: "public", label: "Everyone" }]} />
              <div className="clp-row">
                {PLATFORMS.map((platform) =>
                  status?.platforms[platform].account ? (
                    <button key={platform} type="button" className="clp-btn" disabled={busy || !stored || clip.status !== "ready" || clip.publications.some((p) => p.platform === platform && p.state === "uploading")}
                      onClick={() => void act(() => api(`${path}/publish`, { method: "POST", json: { platform, privacy } }))}>
                      Send to {PLATFORM_NAMES[platform]}
                    </button>
                  ) : (
                    <button key={platform} type="button" className="clp-btn clp-btn--quiet" onClick={onSettings}>Connect {PLATFORM_NAMES[platform]}</button>
                  ),
                )}
              </div>
            </>
          )}
          {clip.publications.map((p) => (
            <p key={`${p.platform}-${p.at}`} className={p.state === "failed" ? "clp-error" : "clp-hint"} role="status">
              {PLATFORM_NAMES[p.platform]}: {p.state === "uploading" ? "uploading" : p.state === "failed" ? "not sent" : "sent"}.{" "}
              {p.url && <a href={p.url} target="_blank" rel="noreferrer">Open the post</a>} {p.note}
            </p>
          ))}
        </div>
        {error && <p className="clp-error" role="alert">{error}</p>}
      </div>
      {captioning && (
        <CaptionEditor
          project={project}
          clip={clip}
          onClose={() => setCaptioning(false)}
          onSaved={() => {
            /* Editing captions turns them on, and this card should agree. */
            if (clip.captions === "off") {
              setDraft((d) => ({ ...d, captions: "pop" }));
              setCutWith((d) => ({ ...d, captions: "pop" }));
            }
            onChanged();
          }}
        />
      )}
    </article>
  );
}
