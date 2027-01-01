"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { CloseIcon, PlusIcon, TrashIcon } from "@/openhiggsfield/icons";

import { clipPhrases, defaultLook, groupWords } from "../engine/captions.ts";
import { gluesTo, joinWords, spread } from "../engine/text.ts";
import { CAPTION_FONTS, type CaptionLook, type CaptionStyle, type Clip, type Phrase, type Project, type Word } from "../types.ts";
import { api, clock, message } from "./api.ts";
import { Choice, Toggle, Voices } from "./fields.tsx";

/* libass measures a font by its full line height, CSS by its em. These are the
   ratios for each face, so the preview is the size the video will be. */
const EM: Record<CaptionLook["font"], number> = {
  "Noto Sans": 1.362,
  Montserrat: 1.379,
  "Bebas Neue": 1.2,
  "Noto Serif": 1.362,
};
const FAMILY: Record<CaptionLook["font"], string> = {
  "Noto Sans": "var(--font-clp-noto), 'Noto Sans', sans-serif",
  Montserrat: "var(--font-clp-montserrat), sans-serif",
  "Bebas Neue": "var(--font-clp-bebas), sans-serif",
  "Noto Serif": "var(--font-clp-serif), 'Noto Serif', serif",
};

const PRESETS: { name: string; look: Partial<CaptionLook> }[] = [
  { name: "Lime", look: { font: "Noto Sans", size: 100, color: "#ffffff", highlight: "#d1fe17", back: "outline", backColor: "#101010", words: 4, upper: false } },
  { name: "Big yellow", look: { font: "Montserrat", size: 130, color: "#ffffff", highlight: "#ffd60a", back: "outline", backColor: "#000000", words: 3, upper: true } },
  { name: "One word", look: { font: "Bebas Neue", size: 220, color: "#ffffff", highlight: "#ffffff", back: "outline", backColor: "#000000", words: 1, upper: true } },
  { name: "Red pop", look: { font: "Montserrat", size: 115, color: "#ffffff", highlight: "#ff453a", back: "outline", backColor: "#000000", words: 3, upper: false } },
  { name: "Black box", look: { font: "Noto Sans", size: 75, color: "#ffffff", highlight: "#ffffff", back: "box", backColor: "#101010", words: 6, upper: false } },
  { name: "White box", look: { font: "Montserrat", size: 80, color: "#101010", highlight: "#d6006c", back: "box", backColor: "#ffffff", words: 4, upper: false } },
  { name: "Story", look: { font: "Noto Serif", size: 105, color: "#fff4d6", highlight: "#ff9f0a", back: "outline", backColor: "#3a1d00", words: 4, upper: false } },
];

function Caption({ phrase, look, now, width }: { phrase: Phrase; look: CaptionLook; now: number; width: number }) {
  const px = ((84 * (look.size / 100)) / width) * 100;
  const em = px / EM[look.font];
  const current = phrase.words.findLastIndex((w) => w.start <= now);
  const ring = px * 0.075;
  const style = {
    fontFamily: FAMILY[look.font],
    fontSize: `${em}cqw`,
    lineHeight: EM[look.font],
    color: look.color,
    textTransform: look.upper ? "uppercase" : undefined,
    ...(look.back === "box" ? { background: look.backColor, padding: `0 ${px * 0.22}cqw` } : {}),
    ...(look.back === "outline"
      ? { WebkitTextStroke: `${ring * 2}cqw ${look.backColor}`, paintOrder: "stroke fill" }
      : {}),
  } as CSSProperties;
  return (
    <span style={style} dir="auto">
      {phrase.words.map((word, i) => (
        <span key={i} style={i === Math.max(0, current) ? { color: look.highlight } : undefined}>
          {i > 0 && !gluesTo(phrase.words[i - 1]!.text, word.text) ? " " : ""}
          {word.text}
        </span>
      ))}
    </span>
  );
}

export function CaptionEditor({
  project,
  clip,
  onClose,
  onSaved,
}: {
  project: Project;
  clip: Clip;
  onClose: () => void;
  onSaved: () => void;
}) {
  const vertical = project.options.aspect === "9:16";
  const canvas = project.options.aspect === "16:9" ? 1920 : 1080;
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const style: CaptionStyle = clip.captions === "off" ? "pop" : clip.captions;
  const [look, setLook] = useState<CaptionLook>(() => clip.look ?? defaultLook(style, vertical));
  const [lines, setLines] = useState<Phrase[] | null>(null);
  const [heard, setHeard] = useState<Word[]>([]);
  const [tab, setTab] = useState<"text" | "style">("text");
  const [now, setNow] = useState(clip.start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [old, setOld] = useState(false);
  const [language, setLanguage] = useState(project.options.subtitles ?? "");
  const [translating, setTranslating] = useState(false);
  const path = `/projects/${project.id}/clips/${clip.id}`;

  useEffect(() => {
    dialog.current?.showModal();
    api<{ words: Word[] }>(`${path}/captions`).then(
      ({ words }) => {
        setHeard(words);
        setLines(clipPhrases(words, clip.edited, look, clip.start, clip.end));
      },
      (caught: unknown) => setError(message(caught)),
    );
    // Read once, when the editor opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* timeupdate fires four times a second, which is too coarse for words. */
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      if (video.current) setNow(clip.start + video.current.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clip.start]);

  const shown = lines?.findIndex((l) => now >= l.start && now < l.end) ?? -1;
  useEffect(() => {
    if (tab === "text" && !video.current?.paused) list.current?.children[shown]?.scrollIntoView({ block: "nearest" });
  }, [shown, tab]);

  const set = <K extends keyof CaptionLook>(key: K, value: CaptionLook[K]) => setLook((l) => ({ ...l, [key]: value }));
  const regroup = (words: number) => {
    set("words", words);
    setLines((all) => all && groupWords(all.flatMap((l) => l.words), { words }));
  };
  const applyPreset = (preset: Partial<CaptionLook>) => {
    setLook((l) => ({ ...l, ...preset }));
    if (preset.words && preset.words !== look.words) {
      setLines((all) => all && groupWords(all.flatMap((l) => l.words), { words: preset.words! }));
    }
  };

  const change = (index: number, next: Phrase | null) =>
    setLines((all) => all && all.flatMap((l, i) => (i === index ? (next ? [next] : []) : [l])));

  const retext = (index: number, text: string) => {
    const line = lines![index]!;
    if (text.trim() === joinWords(line.words)) return;
    const last = line.words.at(-1)!;
    const words = spread(text, line.start, Math.min(line.end, Math.max(last.end, line.start + 0.3)));
    change(index, words.length ? { ...line, words } : null);
  };

  const retime = (index: number, edge: "start" | "end", at: number) => {
    const line = lines![index]!;
    if (!Number.isFinite(at)) return;
    const start = edge === "start" ? Math.max(clip.start, Math.min(at, line.end - 0.1)) : line.start;
    const end = edge === "end" ? Math.min(clip.end, Math.max(at, line.start + 0.1)) : line.end;
    /* Words keep their rhythm inside the new span. */
    const scale = (end - start) / (line.end - line.start);
    const move = (t: number) => start + (t - line.start) * scale;
    change(index, { start, end, words: line.words.map((w) => ({ ...w, start: move(w.start), end: move(w.end) })) });
  };

  const add = () => {
    const start = Math.min(now, clip.end - 0.5);
    const next = lines!.find((l) => l.start > start)?.start ?? clip.end;
    const end = Math.min(start + 1.5, Math.max(next, start + 0.5));
    setLines([...lines!, { start, end, words: spread("New text", start, end) }].sort((a, b) => a.start - b.start));
  };

  async function translate() {
    setTranslating(true);
    setError(null);
    try {
      setLines((await api<{ lines: Phrase[] }>(`${path}/translate`, { method: "POST", json: { language } })).lines);
    } catch (caught) {
      setError(message(caught));
    } finally {
      setTranslating(false);
    }
  }

  const seek = (at: number) => {
    if (video.current) video.current.currentTime = Math.max(0, at - clip.start + 0.01);
  };

  function drag(event: React.PointerEvent) {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    event.preventDefault();
    const from = look.position;
    const y = event.clientY;
    const moveTo = (e: PointerEvent) =>
      set("position", Math.round(Math.min(98, Math.max(10, from + ((e.clientY - y) / box.height) * 100))));
    const stop = () => {
      window.removeEventListener("pointermove", moveTo);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", moveTo);
    window.addEventListener("pointerup", stop);
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api(path, {
        method: "PATCH",
        json: { look, captions: style, edited: lines ? { from: clip.start, to: clip.end, lines } : null },
      });
      await api(`${path}/render`, { method: "POST" });
      onSaved();
      dialog.current?.close();
    } catch (caught) {
      setError(message(caught));
      setBusy(false);
    }
  }

  const visible = lines?.[shown];
  const untouched = useMemo(() => groupWords(heard, look), [heard, look]);

  return (
    <dialog ref={dialog} className="clp-dialog clp-editor" aria-label="Edit captions" onClose={onClose}>
      <div className="clp-editor-grid">
        <div className="clp-editor-view">
          <div ref={stage} className="clp-stagebox" style={{ aspectRatio: project.options.aspect.replace(":", " / ") }}>
            <video
              ref={video}
              playsInline
              controls
              src={`/api/clips${path}/file?${old ? "" : "kind=plain&"}v=${clip.version}`}
              onError={() => setOld(true)}
            />
            {visible && (
              <div className="clp-overlay" style={{ bottom: `${100 - look.position}%` }} onPointerDown={drag} title="Drag up or down">
                <Caption phrase={visible} look={look} now={now} width={canvas} />
              </div>
            )}
          </div>
          <p className="clp-hint">{old ? "This clip was cut before the editor existed, so the old captions still show here. They go away when you save." : "Drag the text up or down to place it."}</p>
        </div>

        <div className="clp-editor-side">
          <header>
            <div role="tablist" className="clp-tabs">
              {(["text", "style"] as const).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className="clp-btn" aria-pressed={tab === t} onClick={() => setTab(t)}>
                  {t === "text" ? "Text" : "Style"}
                </button>
              ))}
            </div>
            <button type="button" className="ohf-icon-btn" aria-label="Close without saving" onClick={() => dialog.current?.close()}><CloseIcon /></button>
          </header>

          <div className="clp-editor-body">
            {tab === "text" ? (
              <>
                <form className="clp-translate" onSubmit={(e) => { e.preventDefault(); void translate(); }}>
                  <label className="clp-field"><span>Translate into any language or dialect</span>
                    <input list="clp-voices-editor" dir="auto" placeholder="Arabic, Jamaican Patois…" maxLength={60} value={language} onChange={(e) => setLanguage(e.target.value)} />
                  </label>
                  <Voices id="clp-voices-editor" />
                  <button type="submit" className="clp-btn" disabled={translating || language.trim().length < 2}>{translating ? "Translating…" : "Translate"}</button>
                </form>
                <div className="clp-row">
                  <button type="button" className="clp-btn" disabled={!lines} onClick={add}><PlusIcon /> Add a line here</button>
                  <button type="button" className="clp-btn clp-btn--quiet" disabled={!lines || heard.length === 0} onClick={() => setLines(untouched)}>Back to what was heard</button>
                </div>
                {lines?.length === 0 && <p className="clp-hint">Nothing was heard in this clip. Add your own lines.</p>}
                <ol ref={list} className="clp-lines">
                  {lines?.map((line, i) => (
                    <li key={`${line.start.toFixed(2)}-${i}`} data-now={i === shown}>
                      <button type="button" className="clp-link" aria-label={`Go to ${clock(line.start - clip.start)}`} onClick={() => seek(line.start)}>{clock(line.start - clip.start)}</button>
                      <textarea
                        key={joinWords(line.words)}
                        aria-label="Caption text"
                        dir="auto"
                        rows={1}
                        defaultValue={joinWords(line.words)}
                        onFocus={() => seek(line.start)}
                        onBlur={(e) => retext(i, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                      />
                      <button type="button" className="clp-btn clp-btn--quiet clp-btn--icon" aria-label="Delete line" onClick={() => change(i, null)}><TrashIcon /></button>
                      {i === shown && (
                        <div className="clp-times">
                          {(["start", "end"] as const).map((edge) => (
                            <label key={edge} className="clp-field"><span>{edge === "start" ? "Appears at" : "Goes at"}</span>
                              <input key={line[edge]} type="number" step={0.1} min={0} defaultValue={(line[edge] - clip.start).toFixed(1)} onBlur={(e) => { const at = Number(e.target.value) + clip.start; if (Math.abs(at - line[edge]) > 0.05) retime(i, edge, at); }} />
                            </label>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <>
                <div className="clp-presets">
                  {PRESETS.map((preset) => (
                    <button key={preset.name} type="button" onClick={() => applyPreset(preset.look)}
                      style={{ fontFamily: FAMILY[preset.look.font!], color: preset.look.highlight, background: preset.look.back === "box" ? preset.look.backColor : undefined, textTransform: preset.look.upper ? "uppercase" : undefined }}>
                      {preset.name}
                    </button>
                  ))}
                </div>
                <label className="clp-field"><span>Size: {look.size}%</span>
                  <input type="range" min={40} max={250} step={5} value={look.size} onChange={(e) => set("size", Number(e.target.value))} />
                </label>
                <label className="clp-field"><span>Words at a time: {look.words}</span>
                  <input type="range" min={1} max={12} value={look.words} onChange={(e) => regroup(Number(e.target.value))} />
                </label>
                <label className="clp-field"><span>Height on screen</span>
                  <input type="range" min={10} max={98} value={108 - look.position} onChange={(e) => set("position", 108 - Number(e.target.value))} />
                </label>
                <div className="clp-edit">
                  <Choice label="Font" value={look.font} options={CAPTION_FONTS.map((f) => ({ value: f, label: f }))} onChange={(v) => set("font", v)} />
                  <Choice label="Behind the text" value={look.back} onChange={(v) => set("back", v)} options={[{ value: "outline", label: "Outline" }, { value: "box", label: "Box" }, { value: "none", label: "Nothing" }]} />
                </div>
                <div className="clp-colors">
                  {([["color", "Text"], ["highlight", "Spoken word"], ["backColor", look.back === "box" ? "Box" : "Outline"]] as const).map(([key, label]) => (
                    <label key={key} className="clp-field"><span>{label}</span>
                      <input type="color" value={look[key]} onChange={(e) => set(key, e.target.value)} />
                    </label>
                  ))}
                </div>
                <Toggle checked={look.upper} onChange={(v) => set("upper", v)}>Capital letters</Toggle>
              </>
            )}
          </div>

          <footer>
            {error && <p className="clp-error" role="alert">{error}</p>}
            <button type="button" className="clp-btn clp-btn--go" disabled={busy || !lines} onClick={() => void save()}>{busy ? "Saving…" : "Save and cut"}</button>
          </footer>
        </div>
      </div>
    </dialog>
  );
}
