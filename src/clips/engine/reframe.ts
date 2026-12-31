import { clamp } from "./moments.ts";

/* Where to point a vertical crop inside a wide picture.
   Low-resolution grey frames are enough: a column that keeps changing holds the
   person talking or the action, one that never does is wall. The crop holds
   still for a whole shot and moves only on a cut, because a crop that chases
   the subject mid-shot reads as a shaky camera. */

export const ANALYSIS = { width: 96, height: 54, fps: 4 } as const;

export interface Hold {
  from: number;
  /** Left edge of the crop, as a fraction of the source width. */
  x: number;
}

export function isCut(diff: number, recent: readonly number[]): boolean {
  const usual = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  return diff > 22 && diff > usual * 3;
}

export function frameDiff(a: Uint8Array, b: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += Math.abs(a[i]! - b[i]!);
  return sum / a.length;
}

function columnInterest(previous: Uint8Array | null, frame: Uint8Array, width: number, height: number): Float64Array {
  const columns = new Float64Array(width);
  for (let y = 0; y < height; y += 1) {
    /* Lower thirds, tickers and score bugs move all the time and are never the
       subject, so the outer rows count for little. */
    const weight = y < height * 0.08 || y > height * 0.86 ? 0.15 : 1;
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const moved = previous ? Math.abs(frame[i]! - previous[i]!) : 0;
      const edge = x > 0 ? Math.abs(frame[i]! - frame[i - 1]!) : 0;
      columns[x]! += weight * ((moved > 6 ? moved : 0) + edge * 0.12);
    }
  }
  return columns;
}

function bestWindow(columns: Float64Array, share: number): number {
  const width = columns.length;
  const size = clamp(Math.round(share * width), 1, width);
  const centre = (width - size) / 2;
  let sum = 0;
  for (let x = 0; x < size; x += 1) sum += columns[x]!;
  const total = columns.reduce((a, b) => a + b, 0) || 1;
  let best = centre;
  let bestValue = -Infinity;
  for (let x = 0; x + size <= width; x += 1) {
    /* A light pull to the middle settles ties: an even picture stays centred. */
    const value = sum / total - 0.12 * Math.abs(x - centre) / width;
    if (value > bestValue) {
      bestValue = value;
      best = x;
    }
    if (x + size < width) sum += columns[x + size]! - columns[x]!;
  }
  /* Centre the crop on the weight inside the window rather than on its edges. */
  let mass = 0;
  let moment = 0;
  for (let x = Math.floor(best); x < Math.min(width, best + size); x += 1) {
    mass += columns[x]!;
    moment += columns[x]! * (x + 0.5);
  }
  const middle = mass > 0 ? moment / mass : best + size / 2;
  return clamp(middle - size / 2, 0, width - size) / width;
}

/** One crop position per shot for a run of grey frames. */
export function planHolds(frames: readonly Uint8Array[], share: number): Hold[] {
  const { width, height, fps } = ANALYSIS;
  if (frames.length === 0 || share >= 1) return [{ from: 0, x: Math.max(0, (1 - share) / 2) }];
  const holds: Hold[] = [];
  let columns = new Float64Array(width);
  let from = 0;
  let recent: number[] = [];
  const close = () => {
    const x = bestWindow(columns, share);
    const last = holds.at(-1);
    /* The same framing across a cut stays one hold. */
    if (!last || Math.abs(last.x - x) > 0.03) holds.push({ from, x });
  };
  frames.forEach((frame, i) => {
    const previous = i > 0 ? frames[i - 1]! : null;
    const diff = previous ? frameDiff(previous, frame) : 0;
    const cut = previous !== null && isCut(diff, recent);
    if (cut) {
      close();
      columns = new Float64Array(width);
      from = i / fps;
      recent = [];
    } else if (previous) {
      recent = [...recent.slice(-7), diff];
    }
    columnInterest(cut ? null : previous, frame, width, height).forEach((value, x) => {
      columns[x]! += value;
    });
  });
  close();
  return holds;
}

/** ffmpeg expression for the crop's x, stepping from hold to hold. */
export function holdExpression(holds: readonly Hold[], sourceWidth: number): string {
  const px = (x: number) => String(2 * Math.round((x * sourceWidth) / 2));
  /* Summed rather than nested: ffmpeg's parser gives up on deep nesting, and a
     fast-cut minute can hold forty shots. */
  return holds
    .map((hold, i) => {
      const next = holds[i + 1];
      if (i === 0 && !next) return px(hold.x);
      const on = next
        ? `gte(t,${i === 0 ? -1 : hold.from.toFixed(3)})*lt(t,${next.from.toFixed(3)})`
        : `gte(t,${hold.from.toFixed(3)})`;
      return `${px(hold.x)}*${on}`;
    })
    .join("+");
}
