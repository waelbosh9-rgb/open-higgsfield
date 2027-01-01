"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { PLATFORMS, type Calendar, type ClipsStatus, type Plan, type Platform, type PostState, type PostView, type Privacy } from "../types.ts";
import { api, message } from "./api.ts";
import { PLATFORM_NAMES } from "./clip-card.tsx";
import { Choice, Toggle } from "./fields.tsx";

const STATES: Record<PostState, string> = {
  planned: "Planned",
  preparing: "Getting ready",
  posting: "Sending",
  done: "Sent",
  failed: "Not sent",
  missed: "Missed",
};
const WHO = [
  { value: "public", label: "Everyone" },
  { value: "unlisted", label: "Anyone with the link" },
  { value: "private", label: "Only me" },
] as const;
const EVEN: Record<number, string[]> = {
  1: ["18:00"],
  2: ["12:00", "19:00"],
  3: ["09:00", "14:00", "20:00"],
  4: ["09:00", "13:00", "17:00", "21:00"],
  5: ["08:00", "11:00", "14:00", "18:00", "21:00"],
  6: ["08:00", "10:30", "13:00", "16:00", "19:00", "22:00"],
};

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hour = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

export function CalendarView({ status, onSettings, onOpen }: { status: ClipsStatus | null; onSettings: () => void; onOpen: (projectId: string) => void }) {
  const [data, setData] = useState<Calendar | null>(null);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [day, setDay] = useState(() => dayKey(new Date()));
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Calendar>("/calendar").then(setData, (e: unknown) => setNotice({ text: message(e), bad: true })), []);
  useEffect(() => {
    void load();
    const timer = setInterval(() => !document.hidden && void load(), 15_000);
    return () => clearInterval(timer);
  }, [load]);

  async function act(job: () => Promise<Calendar>, done?: string) {
    setBusy(true);
    setNotice(null);
    try {
      setData(await job());
      if (done) setNotice({ text: done, bad: false });
    } catch (caught) {
      setNotice({ text: message(caught), bad: true });
    } finally {
      setBusy(false);
    }
  }

  const byDay = useMemo(() => {
    const map = new Map<string, PostView[]>();
    for (const post of data?.posts ?? []) {
      const key = dayKey(new Date(post.at));
      map.set(key, [...(map.get(key) ?? []), post]);
    }
    return map;
  }, [data]);

  /* Six weeks from the Monday on or before the first always hold the month. */
  const cells = useMemo(() => {
    const first = new Date(month);
    first.setDate(1 - ((month.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i));
  }, [month]);
  const weeks = cells[35]!.getMonth() === month.getMonth() ? 6 : 5;
  const step = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const chosen = byDay.get(day) ?? [];

  return (
    <>
      <header className="clp-head">
        <div>
          <h1>Calendar</h1>
          <p className="clp-hint">
            {data ? `${data.waiting} finished ${data.waiting === 1 ? "clip is" : "clips are"} waiting for a time${data.locked ? `, and ${data.locked} more once you say why you may use ${data.locked === 1 ? "its" : "their"} video` : ""}.` : "Loading…"}
          </p>
        </div>
      </header>
      {notice && <p className={notice.bad ? "clp-error" : "clp-note"} role="status">{notice.text}</p>}

      <div className="clp-cal-grid">
        <section aria-label="Month">
          <div className="clp-cal-head">
            <button type="button" className="clp-btn clp-btn--icon" aria-label="Month before" onClick={() => step(-1)}>‹</button>
            <h2>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
            <button type="button" className="clp-btn clp-btn--icon" aria-label="Month after" onClick={() => step(1)}>›</button>
          </div>
          <div className="clp-cal">
            {cells.slice(0, 7).map((d) => <span key={d.getDay()} className="clp-cal-name">{d.toLocaleDateString(undefined, { weekday: "short" })}</span>)}
            {cells.slice(0, weeks * 7).map((d) => {
              const key = dayKey(d);
              const posts = byDay.get(key) ?? [];
              return (
                <button key={key} type="button" className="clp-cal-day" data-out={d.getMonth() !== month.getMonth()} data-today={key === dayKey(new Date())} aria-pressed={key === day}
                  aria-label={`${d.toLocaleDateString(undefined, { day: "numeric", month: "long" })}, ${posts.length} posts`} onClick={() => setDay(key)}>
                  <b>{d.getDate()}</b>
                  {posts.slice(0, 5).map((p) => <span key={p.id} className="clp-cal-post" data-state={p.state} dir="auto">{hour(p.at)} {p.title}</span>)}
                  {posts.length > 5 && <small>+{posts.length - 5}</small>}
                  {posts.length > 0 && <i className="clp-cal-count" data-bad={posts.some((p) => p.state === "failed" || p.state === "missed")}>{posts.length}</i>}
                </button>
              );
            })}
          </div>

          <h2 className="clp-cal-title">{new Date(`${day}T12:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</h2>
          {chosen.length === 0 && <p className="clp-hint">Nothing planned on this day.</p>}
          <ul className="clp-posts">
            {chosen.map((post) => (
              <li key={post.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {post.poster ? <img alt="" src={`/api/clips/projects/${post.projectId}/clips/${post.clipId}/file?kind=jpg`} /> : <span className="clp-item-blank" />}
                <div>
                  <button type="button" className="clp-link" dir="auto" onClick={() => onOpen(post.projectId)}>{post.title}</button>
                  <small>{post.platforms.map((p) => PLATFORM_NAMES[p]).join(", ")}. {WHO.find((w) => w.value === post.privacy)?.label}. <b data-state={post.state}>{STATES[post.state]}</b></small>
                  {post.note && <small className="clp-bad">{post.note}</small>}
                </div>
                {post.state !== "done" && post.state !== "posting" && (
                  <div className="clp-row">
                    <input key={post.at} type="datetime-local" aria-label="Time of this post" defaultValue={`${dayKey(new Date(post.at))}T${pad(new Date(post.at).getHours())}:${pad(new Date(post.at).getMinutes())}`} disabled={busy}
                      onBlur={(e) => { const at = new Date(e.target.value).getTime(); if (at && Math.abs(at - post.at) >= 60_000) void act(() => api(`/calendar/${post.id}`, { method: "PATCH", json: { at } })); }} />
                    <button type="button" className="clp-btn clp-btn--quiet" disabled={busy} onClick={() => void act(() => api(`/calendar/${post.id}`, { method: "DELETE" }))}>Cancel</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>

        <Planner key={data?.plan ? "set" : "new"} plan={data?.plan ?? null} waiting={data?.waiting ?? 0} status={status} busy={busy} onSettings={onSettings}
          onPlan={(plan) => act(async () => {
            const result = await api<{ added: number; times: number; calendar: Calendar }>("/calendar/plan", { method: "POST", json: plan });
            setNotice(null);
            setTimeout(() => setNotice({ text: `${result.added} posts planned. ${result.times - result.added > 0 ? `${result.times - result.added} times are still empty${plan.keepFilling ? " and fill up as you make more clips" : ""}.` : ""}`, bad: false }), 0);
            return result.calendar;
          })}
          onStop={() => act(() => api("/calendar/plan", { method: "DELETE" }), "New clips are no longer planned by themselves. What is on the calendar stays.")}
          onClear={() => { if (confirm("Cancel every post still to come?")) void act(() => api("/calendar", { method: "DELETE" }), "Everything still to come is cancelled."); }}
          any={(data?.posts ?? []).some((p) => p.state === "planned" || p.state === "preparing")}
        />
      </div>
    </>
  );
}

function Planner({ plan, waiting, status, busy, any, onPlan, onStop, onClear, onSettings }: {
  plan: Plan | null;
  waiting: number;
  status: ClipsStatus | null;
  busy: boolean;
  any: boolean;
  onPlan: (plan: Plan) => void;
  onStop: () => void;
  onClear: () => void;
  onSettings: () => void;
}) {
  const connected = PLATFORMS.filter((p) => status?.platforms[p].account);
  const [times, setTimes] = useState<string[]>(plan?.times ?? EVEN[5]!);
  const [days, setDays] = useState(plan?.days ?? 30);
  const [startDate, setStart] = useState(() => { const t = new Date(); t.setDate(t.getDate() + 1); return dayKey(t); });
  const [picked, setPicked] = useState<Platform[] | null>(plan?.platforms ?? null);
  const [privacy, setPrivacy] = useState<Privacy>(plan?.privacy ?? "public");
  const [keepFilling, setKeep] = useState(plan?.keepFilling ?? false);
  const platforms = (picked ?? connected).filter((p) => connected.includes(p));
  const needed = new Set(times).size * days;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <section className="clp-planner" aria-label="Plan my month">
      <h2>Plan my month</h2>
      <Choice label="Posts a day" value={times.length} options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} onChange={(n) => setTimes(EVEN[n]!)} />
      <div className="clp-field">
        <span>Times, in {timeZone.replace(/_/g, " ")}</span>
        <div className="clp-times-row">
          {times.map((time, i) => (
            <input key={i} type="time" aria-label={`Time ${i + 1}`} value={time} onChange={(e) => e.target.value && setTimes(times.map((t, j) => (j === i ? e.target.value : t)))} />
          ))}
        </div>
      </div>
      <div className="clp-two">
        <label className="clp-field"><span>From</span><input type="date" value={startDate} min={dayKey(new Date())} onChange={(e) => e.target.value && setStart(e.target.value)} /></label>
        <Choice label="For" value={days} options={[7, 14, 30, 60, 90].map((n) => ({ value: n, label: n === 30 ? "A month" : `${n} days` }))} onChange={setDays} />
      </div>
      <div className="clp-field">
        <span>Post to</span>
        <div className="clp-row">
          {PLATFORMS.map((p) => connected.includes(p) ? (
            <Toggle key={p} checked={platforms.includes(p)} onChange={(on) => setPicked(on ? [...platforms, p] : platforms.filter((x) => x !== p))}>{PLATFORM_NAMES[p]}</Toggle>
          ) : (
            <button key={p} type="button" className="clp-btn clp-btn--quiet" onClick={onSettings}>Connect {PLATFORM_NAMES[p]}</button>
          ))}
        </div>
      </div>
      <Choice label="Who can see them" value={privacy} options={WHO} onChange={setPrivacy} />
      <Toggle checked={keepFilling} onChange={setKeep}>Also plan clips I make later, without asking</Toggle>
      <p className="clp-hint">
        {`This plan has room for ${needed} posts. You have ${waiting} ${waiting === 1 ? "clip" : "clips"} ready${waiting < needed ? `, enough for ${Math.floor(waiting / Math.max(1, times.length))} full days` : ""}.`}
        {platforms.includes("tiktok") && " TikTok receives them as drafts that you finish in the app, and holds at most 5 unfinished drafts a day."}
      </p>
      <button type="button" className="clp-btn clp-btn--go" disabled={busy || platforms.length === 0 || (waiting === 0 && !keepFilling)}
        onClick={() => { if (confirm(`Plan up to ${Math.min(waiting, needed)} posts to ${platforms.map((p) => PLATFORM_NAMES[p]).join(", ")}? They go out by themselves at these times.`)) onPlan({ startDate, days, times, timeZone, platforms, privacy, keepFilling }); }}>
        Plan the posts
      </button>
      {plan?.keepFilling && <button type="button" className="clp-btn" disabled={busy} onClick={onStop}>Stop planning new clips</button>}
      {any && <button type="button" className="clp-btn clp-btn--quiet" disabled={busy} onClick={onClear}>Cancel everything to come</button>}
    </section>
  );
}
