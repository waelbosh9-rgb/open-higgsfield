"use client";

import type { Project } from "../types.ts";
import { clock } from "./api.ts";

const HEIGHT = 96;

/** The whole video as one curve: viewer replays where the site has them,
    otherwise sound and movement together. Picked moments stand on it. */
export function Pulse({
  project,
  active,
  onPick,
}: {
  project: Project;
  active: string | null;
  onPick: (clipId: string) => void;
}) {
  const { signals, clips } = project;
  const duration = project.source.duration;
  if (!signals || duration <= 0) return null;
  const curve = signals.replay ?? signals.energy.map((value, i) => 0.7 * value + 0.3 * (signals.motion[i] ?? 0));
  const width = Math.max(1, curve.length - 1);
  const points = curve.map((value, i) => `${i},${(HEIGHT - 4 - value * (HEIGHT - 16)).toFixed(1)}`);
  const area = `M0,${HEIGHT} L${points.join(" L")} L${width},${HEIGHT} Z`;

  return (
    <section className="clp-pulse" aria-label="Where the video heats up">
      <div className="clp-pulse-plot">
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden>
          <path d={area} />
        </svg>
        {clips.map((clip) => (
          <button
            key={clip.id}
            type="button"
            className="clp-pulse-mark"
            aria-pressed={clip.id === active}
            aria-label={`${clip.title}, ${clock(clip.start)} to ${clock(clip.end)}, score ${clip.score}`}
            title={clip.title}
            style={{
              left: `${(clip.start / duration) * 100}%`,
              width: `${((clip.end - clip.start) / duration) * 100}%`,
            }}
            onClick={() => onPick(clip.id)}
          >
            <span>{clip.score}</span>
          </button>
        ))}
      </div>
      <div className="clp-pulse-foot">
        <span>0:00</span>
        <span>{signals.replay ? "What viewers replayed most" : "Sound and movement"}</span>
        <span>{clock(duration)}</span>
      </div>
    </section>
  );
}
