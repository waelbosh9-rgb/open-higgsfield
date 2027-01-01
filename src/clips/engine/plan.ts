/* Turning "five a day at these times, for a month" into moments in time. */

export interface PlanRule {
  /** First day, as YYYY-MM-DD in the person's own time zone. */
  startDate: string;
  days: number;
  /** Times of day, as HH:MM. One post goes out at each. */
  times: readonly string[];
  timeZone: string;
}

/** What a clock on the wall in `timeZone` shows at `at`, read as if it were UTC. */
function wall(at: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(at)
      .map((p) => [p.type, Number(p.value)]),
  );
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
}

/** The moment a clock in `timeZone` shows this date and time. */
export function zonedMoment(date: string, time: string, timeZone: string): number {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let at = wanted;
  /* Twice, because the first guess can sit on the other side of a clock change. */
  for (let i = 0; i < 2; i += 1) at += wanted - wall(at, timeZone);
  return at;
}

export function dateIn(at: number, timeZone: string): string {
  return new Date(wall(at, timeZone)).toISOString().slice(0, 10);
}

export function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

/** Every posting moment of the plan that is still to come, in order. */
export function planMoments(rule: PlanRule, now: number): number[] {
  const first = Date.parse(`${rule.startDate}T00:00:00Z`);
  const moments: number[] = [];
  for (let day = 0; day < rule.days; day += 1) {
    const date = new Date(first + day * 86_400_000).toISOString().slice(0, 10);
    for (const time of new Set(rule.times)) moments.push(zonedMoment(date, time, rule.timeZone));
  }
  return [...new Set(moments)].filter((at) => at > now + 60_000).sort((a, b) => a - b);
}

/** Best clips first, taking turns between videos, so one video does not fill a
    whole day. */
export function mixClips<T extends { projectId: string; score: number }>(clips: readonly T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const clip of [...clips].sort((a, b) => b.score - a.score)) {
    groups.set(clip.projectId, [...(groups.get(clip.projectId) ?? []), clip]);
  }
  const queues = [...groups.values()];
  const mixed: T[] = [];
  while (queues.some((q) => q.length > 0)) {
    for (const queue of queues) {
      const next = queue.shift();
      if (next) mixed.push(next);
    }
  }
  return mixed;
}
