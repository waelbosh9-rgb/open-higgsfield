"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useState } from "react";

import { ClockIcon, KeyIcon, PlusIcon, RetryIcon, TrashIcon } from "@/openhiggsfield/icons";

import type { ProjectSummary } from "../server/views.ts";
import type { ClipsStatus, Project, Rights, Stage } from "../types.ts";
import { api, clock, message } from "./api.ts";
import { CalendarView } from "./calendar.tsx";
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

function day(at: number): string {
  const date = new Date(at);
  const from = (back: number) => new Date(Date.now() - back * 86_400_000).toDateString();
  if (date.toDateString() === from(0)) return "Today";
  if (date.toDateString() === from(1)) return "Yesterday";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

export function ClipsApp({ fontClassName }: { fontClassName: string }) {
  const [status, setStatus] = useState<ClipsStatus | null>(null);
  const [list, setList] = useState<ProjectSummary[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [search, setSearch] = useState("");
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

  const words = search.trim().toLowerCase();
  const found = list?.filter((p) => !words || `${p.source.title}\n${p.source.author ?? ""}\n${p.titles}`.toLowerCase().includes(words));

  const open = (id: string | null) => {
    setCalendar(false);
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
        <button type="button" className="clp-btn clp-new-btn" aria-pressed={openId === null && !calendar} onClick={() => open(null)}><PlusIcon /> New video</button>
        <button type="button" className="clp-btn clp-new-btn" aria-pressed={calendar} onClick={() => { open(null); setCalendar(true); }}><ClockIcon /> Calendar</button>
        {(list?.length ?? 0) > 5 && (
          <input className="clp-search" type="search" dir="auto" aria-label="Search your history" placeholder="Search your history" value={search} onChange={(e) => setSearch(e.target.value)} />
        )}
        <nav aria-label="Your history">
          {found?.map((item, i) => (
            <Fragment key={item.id}>
              {(i === 0 || day(found[i - 1]!.createdAt) !== day(item.createdAt)) && <h2 className="clp-day">{day(item.createdAt)}</h2>}
              <button type="button" className="clp-item" aria-current={item.id === openId} onClick={() => open(item.id)}>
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
            </Fragment>
          ))}
          {found?.length === 0 && search && <p className="clp-hint">Nothing in your history matches.</p>}
        </nav>
      </aside>

      <main className="clp-main">
        {blocked && <p className="clp-error" role="alert">{blocked}</p>}
        {notice && (
          <p className={notice.bad ? "clp-error" : "clp-note"} role="status">
            {notice.text} <button type="button" className="clp-link" onClick={() => setNotice(null)}>Dismiss</button>
          </p>
        )}
        {calendar ? (
          <CalendarView status={status} onSettings={() => setSettings(true)} onOpen={open} />
        ) : openId === null ? (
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
                  onClick={() => { if (project.stage === "failed" || confirm("Pick again? The clips you have now move to this video's history.")) void act(() => api(`/projects/${project.id}/retry`, { method: "POST" })); }}>
                  <RetryIcon /> {project.stage === "failed" ? "Try again" : "Pick again"}
                </button>
                <button type="button" className="clp-btn clp-btn--icon" aria-label="Delete video and its clips" title="Delete video and its clips"
                  onClick={() => { if (confirm("Delete this video, its clips and its history for good?")) void act(async () => { await api(`/projects/${project.id}`, { method: "DELETE" }); open(null); }); }}>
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
            {project.stage === "ready" && project.clips.length === 0 && project.options.listenOnly && <p className="clp-note">This video has been listened to and waits for Claude to pick the moments in your chat.</p>}
            {project.error && <p className="clp-error" role="alert">{project.error}</p>}
            {(/disk is full/.test(project.error ?? "") || project.clips.some((c) => /disk is full/.test(c.error ?? ""))) && settled(project.stage) && (
              <button type="button" className="clp-btn clp-btn--go"
                onClick={() => { if (confirm("Remove the video files of your other clips, then try this one again? They stay in your history, and you can bring them back.")) void act(async () => { await api(`/projects?keep=${project.id}`, { method: "DELETE" }); await api(`/projects/${project.id}/retry`, { method: "POST" }); }); }}>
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
            {(project.earlier?.length ?? 0) > 0 && (
              <details className="clp-earlier">
                <summary>Earlier clips from this video ({project.earlier!.length})</summary>
                <ul>
                  {project.earlier!.map((clip) => (
                    <li key={clip.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img alt="" loading="lazy" src={`/api/clips/projects/${project.id}/clips/${clip.id}/file?kind=jpg`} />
                      <div>
                        <b dir="auto">{clip.title}</b>
                        <small>{clock(clip.start)} to {clock(clip.end)}{clip.cutAt ? `, cut ${new Date(clip.cutAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}` : ""}</small>
                        <p dir="auto">{clip.description}</p>
                      </div>
                      <button type="button" className="clp-btn" disabled={!settled(project.stage)} onClick={() => void act(() => api(`/projects/${project.id}/clips/${clip.id}/restore`, { method: "POST" }))}>Bring it back</button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        ) : null}
      </main>
      {settings && status && <Settings status={status} onStatus={setStatus} onClose={() => setSettings(false)} />}
    </div>
  );
}
