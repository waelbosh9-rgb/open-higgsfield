import path from "node:path";

import { mixClips, planMoments } from "../engine/plan.ts";
import type { Calendar, Clip, Plan, Post, Project } from "../types.ts";
import { DATA_DIR, readJson, writeJson } from "./config.ts";
import { InputError } from "./guard.ts";
import { recut } from "./pipeline.ts";
import { getAccount } from "./publish/accounts.ts";
import { sendClip } from "./publish/upload.ts";
import { getClip, getProject, listProjects, newId } from "./store.ts";

/* The calendar. A clock looks at it twice a minute, gets a clip ready ahead of
   its time and sends it when the time comes. */

/** Clips whose file was dropped are cut again this long before they go out. */
const AHEAD = 45 * 60_000;
/** Later than this, a post is left unsent. After an outage nobody wants ten
    posts in one minute. */
const TOO_LATE = 2 * 60 * 60_000;

interface Book {
  posts: Post[];
  plan: Plan | null;
}

const shared = globalThis as typeof globalThis & { __clipsCalendar?: Book; __clipsClock?: NodeJS.Timeout; __clipsTick?: boolean };
const file = () => path.join(DATA_DIR, "calendar.json");

function book(): Book {
  if (!shared.__clipsCalendar) {
    const kept = readJson<Book>(file()) ?? { posts: [], plan: null };
    for (const post of kept.posts) {
      if (post.state === "preparing") post.state = "planned";
      if (post.state !== "posting") continue;
      /* It may or may not have arrived. Sending twice is worse than asking. */
      post.state = "failed";
      post.note = "The server restarted while this was being sent. Check the platform before sending it again.";
    }
    shared.__clipsCalendar = kept;
  }
  return shared.__clipsCalendar;
}

const keep = () => writeJson(file(), book());

function find(post: Pick<Post, "projectId" | "clipId">): { project: Project; clip: Clip } | null {
  const project = getProject(post.projectId);
  const clip = project && getClip(project, post.clipId);
  return project && clip ? { project, clip } : null;
}

const finished = (clip: Clip) => clip.status === "ready" && clip.version > 0;
const taken = () => new Set(book().posts.filter((p) => p.state !== "failed" && p.state !== "missed").map((p) => p.clipId));

function candidates() {
  const used = taken();
  const all = listProjects().flatMap((project) =>
    project.clips
      .filter((clip) => finished(clip) && !used.has(clip.id) && !clip.publications.some((p) => p.state === "done"))
      .map((clip) => ({ projectId: project.id, clipId: clip.id, score: clip.score, locked: project.options.rights === "unsure" })),
  );
  return { open: mixClips(all.filter((c) => !c.locked)), locked: all.filter((c) => c.locked).length };
}

export function calendar(): Calendar {
  const { posts, plan } = book();
  const { open, locked } = candidates();
  return {
    plan,
    waiting: open.length,
    locked,
    posts: [...posts]
      .sort((a, b) => a.at - b.at)
      .map((post) => {
        const found = find(post);
        return {
          ...post,
          title: found?.clip.title ?? "Deleted clip",
          source: found?.project.source.title ?? "",
          poster: Boolean(found && found.clip.version > 0),
        };
      }),
  };
}

function checkAccounts(platforms: readonly Post["platforms"][number][]): void {
  const missing = platforms.filter((p) => !getAccount(p));
  if (missing.length > 0) throw new InputError(`Connect ${missing.join(", ")} first, in Settings.`);
}

function checkPrivacy(platforms: readonly string[], privacy: string): void {
  if (platforms.includes("instagram") && privacy !== "public") {
    throw new InputError("Instagram posts are always public. Choose Everyone, or leave Instagram out.");
  }
}

/** Puts waiting clips on the plan's free times. */
function fill(plan: Plan): number {
  const busy = new Set(book().posts.filter((p) => p.state !== "failed" && p.state !== "missed").map((p) => p.at));
  const free = planMoments(plan, Date.now()).filter((at) => !busy.has(at));
  const clips = candidates().open.slice(0, free.length);
  clips.forEach(({ projectId, clipId }, i) => {
    book().posts.push({ id: newId(), projectId, clipId, platforms: [...plan.platforms], privacy: plan.privacy, at: free[i]!, state: "planned", note: null });
  });
  return clips.length;
}

export function makePlan(plan: Plan): { added: number; times: number } {
  checkAccounts(plan.platforms);
  checkPrivacy(plan.platforms, plan.privacy);
  const times = planMoments(plan, Date.now()).length;
  if (times === 0) throw new InputError("All of those times have passed. Choose a later day.");
  book().plan = plan;
  const added = fill(plan);
  keep();
  return { added, times };
}

export function stopPlan(): void {
  book().plan = null;
  keep();
}

export function addPost(input: Omit<Post, "id" | "state" | "note">): Post {
  const found = find(input);
  if (!found || !finished(found.clip)) throw new InputError("That clip is not finished yet.");
  if (found.project.options.rights === "unsure") {
    throw new InputError("Say first why this video may be published: it is yours, you have permission, or it is Creative Commons.");
  }
  if (input.at < Date.now() - 60_000) throw new InputError("That time has passed.");
  checkAccounts(input.platforms);
  checkPrivacy(input.platforms, input.privacy);
  const post: Post = { ...input, id: newId(), state: "planned", note: null };
  book().posts.push(post);
  keep();
  return post;
}

function editable(id: string): Post {
  const post = book().posts.find((p) => p.id === id);
  if (!post) throw new InputError("That post is no longer in the calendar.");
  if (post.state === "posting") throw new InputError("This post is being sent right now.");
  return post;
}

export function changePost(id: string, patch: Partial<Pick<Post, "at" | "platforms" | "privacy">>): Post {
  const post = editable(id);
  if (post.state === "done") throw new InputError("This post is already out.");
  const next = { ...post, ...patch };
  if (next.at < Date.now() - 60_000) throw new InputError("That time has passed.");
  checkAccounts(next.platforms);
  checkPrivacy(next.platforms, next.privacy);
  Object.assign(post, patch, { state: "planned", note: null });
  keep();
  return post;
}

export function cancelPost(id: string): void {
  const post = editable(id);
  const all = book();
  all.posts = all.posts.filter((p) => p !== post);
  keep();
}

/** Cancels everything still to come. What has gone out stays in the calendar. */
export function cancelAll(): number {
  const all = book();
  const left = all.posts.filter((p) => p.state === "done" || p.state === "posting");
  const gone = all.posts.length - left.length;
  all.posts = left;
  all.plan = null;
  keep();
  return gone;
}

async function send(post: Post, project: Project, clip: Clip): Promise<void> {
  post.state = "posting";
  post.note = null;
  keep();
  const problems: string[] = [];
  for (const platform of post.platforms) {
    /* A second try sends only to where the first one did not arrive. */
    if (clip.publications.some((p) => p.platform === platform && p.state === "done")) continue;
    const result = await sendClip(project, clip, platform, post.privacy);
    if (result.state === "failed") problems.push(result.note ?? `${platform} refused it`);
  }
  post.state = problems.length > 0 ? "failed" : "done";
  post.note = problems.join(" ") || null;
  keep();
}

export async function tick(now = Date.now()): Promise<void> {
  /* One look at a time: an upload can outlast many ticks. */
  if (shared.__clipsTick) return;
  shared.__clipsTick = true;
  try {
    const { plan } = book();
    if (plan?.keepFilling && fill(plan) > 0) keep();
    for (const post of [...book().posts].sort((a, b) => a.at - b.at)) {
      if (post.state !== "planned" && post.state !== "preparing") continue;
      if (post.at - now > AHEAD) break;
      const fail = (note: string, state: "failed" | "missed" = "failed") => {
        Object.assign(post, { state, note });
        keep();
      };
      const found = find(post);
      if (!found) {
        fail("The clip was deleted.");
        continue;
      }
      const { project, clip } = found;
      if (project.options.rights === "unsure") {
        if (now >= post.at) fail("The right to use this video is not stated.");
        continue;
      }
      if (now - post.at > TOO_LATE) {
        fail("The server was off or busy at this time. Choose a new time.", "missed");
        continue;
      }
      if (clip.status === "queued" || clip.status === "rendering") continue;
      if (clip.status === "failed" || clip.stored === false) {
        if (post.state === "preparing") {
          fail(clip.error ?? "The clip could not be made ready in time.");
          continue;
        }
        post.state = "preparing";
        keep();
        recut(project, clip);
        continue;
      }
      if (now >= post.at) await send(post, project, clip);
    }
  } catch (error) {
    console.error("[clips] calendar", error);
  } finally {
    shared.__clipsTick = false;
  }
}

export function startClock(): void {
  if (shared.__clipsClock) return;
  shared.__clipsClock = setInterval(() => void tick(), 30_000);
  void tick();
}
