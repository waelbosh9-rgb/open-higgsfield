"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { KeyIcon, PlusIcon, RetryIcon, TrashIcon } from "@/openhiggsfield/icons";

import type { ProjectSummary } from "../server/views.ts";
import type { ClipsStatus, Project, Rights, Stage } from "../types.ts";
import { api, clock, message } from "./api.ts";
import { ClipCard } from "./clip-card.tsx";
import { Choice, LanguageChoice, RIGHTS_LABELS } from "./fields.tsx";
import { NewVideo } from "./new-video.tsx";
import { Pulse } from "./pulse.tsx";
import { Settings } from "./settings.tsx";

const STAGES: Record<Stage, string> = {
  queued: "Waiting for a free slot",
  fetching: "Fetching the video",
  listening: "Listening for loud moments",
  watching: "Writing down what is said",
  picking: "Picking the moments",
  cutting: "Cutting the clips",
  ready: "Done",
  failed: "Stopped",
};

const settled = (stage: Stage) => stage === "ready" || stage === "failed";
const clipsMoving = (project: Project | null) =>
  Boolean(
    project?.clips.some(
      (c) => c.status === "queued" || c.status === "rendering" || c.publications.some((p) => p.state === "uploading"),
    ),
  );

export function ClipsApp({ fontClassName }: { fontClassName: string }) {
  const [status, setStatus] = useState<ClipsStatus | null>(null);
  const [list, setList] = useState<ProjectSummary[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [projects, detail] = await Promise.all([
        api<ProjectSummary[]>("/projects"),
        openId ? api<Project>(`/projects/${openId}`).catch(() => null) : null,
      ]);
      setList(projects);
      setProject(detail);
      setBlocked(null);
    } catch (caught) {
      setBlocked(message(caught));
    }
  }, [openId]);

  useEffect(() => {
    api<ClipsStatus>("/status").then(setStatus, (caught: unknown) => setBlocked(message(caught)));
    const query = new URLSearchParams(location.search);
    const failed = query.get("connect_error");
    if (failed) setNotice({ text: failed, bad: true });
    else if (query.has("connected")) setNotice({ text: "The account is connected.", bad: false });
    if (query.size) history.replaceState(null, "", "/clips");
  }, []);

  const moving = Boolean(list?.some((p) => !settled(p.stage))) || clipsMoving(project);
  useEffect(() => {
    void refresh();
    /* Quick while something is being made, slow otherwise, silent when hidden. */
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, moving ? 1200 : 15_000);
    return () => clearInterval(timer);
  }, [refresh, moving]);

  async function act(job: () => Promise<unknown>) {
    try {
      await job();
      await refresh();
    } catch (caught) {
      setNotice({ text: message(caught), bad: true });
    }
  }

  const open = (id: string | null) => {
    setOpenId(id);
    setProject(null);
    setActive(null);
  };

  return (
    <div className={`ohf clp ${fontClassName}`}>
      <aside className="clp-side">
        <div className="clp-side-head">
          <Link href="/" className="clp-back">Studio</Link>
          <button type="button" className="ohf-icon-btn" aria-label="Settings" title="Settings" disabled={!status} onClick={() => setSettings(true)}><KeyIcon /></button>
        </div>
        <button type="button" className="clp-btn clp-new-btn" aria-pressed={openId === null} onClick={() => open(null)}><PlusIcon /> New video</button>
        <nav aria-label="Your videos">
          {list?.map((item) => (
            <button key={item.id} type="button" className="clp-item" aria-current={item.id === openId} onClick={() => open(item.id)}>
              {item.posterClip ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt="" src={`/api/clips/projects/${item.id}/clips/${item.posterClip}/file?kind=jpg`} />
              ) : <span className="clp-item-blank" />}
              <span className="clp-item-text">
                <b dir="auto">{item.source.title}</b>
                <small>{item.stage === "ready" ? `${item.clipCount} clips` : item.stage === "cutting" ? `${item.readyCount} of ${item.clipCount} cut` : STAGES[item.stage]}</small>
              </span>
              {!settled(item.stage) && <i className="clp-lamp" />}
            </button>
          ))}
        </nav>
      </aside>

      <main className="clp-main">
        {blocked && <p className="clp-error" role="alert">{blocked}</p>}
        {notice && (
          <p className={notice.bad ? "clp-error" : "clp-note"} role="status">
            {notice.text} <button type="button" className="clp-link" onClick={() => setNotice(null)}>Dismiss</button>
          </p>
        )}
        {openId === null ? (
          <NewVideo status={status} onStarted={(ids) => open(ids[0] ?? null)} />
        ) : project ? (
          <>
            <header className="clp-head">
              <div>
                <h1 dir="auto">{project.source.title}</h1>
                <p className="clp-hint">
                  {[project.source.platform, project.source.author, project.source.duration ? clock(project.source.duration) : null, project.source.width ? `${project.source.width}×${project.source.height}` : null, project.language, project.topic].filter(Boolean).join(", ")}
                </p>
              </div>
              <div className="clp-row">
                <Choice<Rights>
                  label="Your right to use it"
                  value={project.options.rights}
                  options={RIGHTS_LABELS}
                  onChange={(rights) => void act(() => api(`/projects/${project.id}`, { method: "PATCH", json: { rights } }))}
                />
                <button type="button" className="clp-btn" disabled={!settled(project.stage) || clipsMoving(project)}
                  onClick={() => { if (project.stage === "failed" || confirm("Pick again? The clips you have now will be replaced.")) void act(() => api(`/projects/${project.id}/retry`, { method: "POST" })); }}>
                  <RetryIcon /> {project.stage === "failed" ? "Try again" : "Pick again"}
                </button>
                <button type="button" className="clp-btn clp-btn--icon" aria-label="Delete video and its clips" title="Delete video and its clips"
                  onClick={() => { if (confirm("Delete this video and all its clips?")) void act(async () => { await api(`/projects/${project.id}`, { method: "DELETE" }); open(null); }); }}>
                  <TrashIcon />
                </button>
              </div>
            </header>

            {!settled(project.stage) && (
              <div className="clp-stage" role="status">
                <i className="clp-lamp" />
                <span>{STAGES[project.stage]}{project.stage === "fetching" && project.progress > 0 ? ` ${Math.round(project.progress * 100)}%` : ""}</span>
              </div>
            )}
            {project.error && <p className="clp-error" role="alert">{project.error}</p>}
            {(/disk is full/.test(project.error ?? "") || project.clips.some((c) => /disk is full/.test(c.error ?? ""))) && settled(project.stage) && (
              <button type="button" className="clp-btn clp-btn--go"
                onClick={() => { if (confirm("Delete all your other videos and their clips, then try this one again? Download anything you want to keep first.")) void act(async () => { await api(`/projects?keep=${project.id}`, { method: "DELETE" }); await api(`/projects/${project.id}/retry`, { method: "POST" }); }); }}>
                Free up space and try again
              </button>
            )}
            {project.notes.map((note) => <p key={note} className="clp-note">{note}</p>)}
            {project.stage === "ready" && project.clips.length > 0 && (
              <div className="clp-field">
                <span>Subtitles on all clips</span>
                <LanguageChoice
                  key={`${project.id}-${project.options.subtitles ?? ""}`}
                  listId="clp-all-subtitles"
                  value={project.options.subtitles ?? ""}
                  disabled={translating || clipsMoving(project)}
                  onPick={(language) => {
                    if (language === (project.options.subtitles ?? "")) return;
                    setTranslating(true);
                    void act(() => api(`/projects/${project.id}/subtitles`, { method: "POST", json: { language } })).finally(() => setTranslating(false));
                  }}
                />
                {translating && <span role="status">Translating…</span>}
              </div>
            )}
            <Pulse project={project} active={active} onPick={setActive} />
            <div className="clp-grid">
              {project.clips.map((clip) => (
                <ClipCard key={clip.id} project={project} clip={clip} status={status} active={clip.id === active} onChanged={() => void refresh()} onSettings={() => setSettings(true)} />
              ))}
            </div>
          </>
        ) : null}
      </main>
      {settings && status && <Settings status={status} onStatus={setStatus} onClose={() => setSettings(false)} />}
    </div>
  );
}
