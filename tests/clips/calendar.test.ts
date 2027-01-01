import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { test } from "node:test";

process.env.CLIPS_DATA_DIR = mkdtempSync("/tmp/clips-cal-");
process.env.CLIPS_PASSWORD = "pw";
process.env.YOUTUBE_CLIENT_ID = process.env.YOUTUBE_CLIENT_SECRET = process.env.FACEBOOK_APP_ID = process.env.FACEBOOK_APP_SECRET = "x";

const { dateIn, mixClips, planMoments, zonedMoment } = await import("../../src/clips/engine/plan.ts");
const schedule = await import("../../src/clips/server/schedule.ts");
const { setAccount } = await import("../../src/clips/server/publish/accounts.ts");
const { toInstagram } = await import("../../src/clips/server/publish/upload.ts");
const store = await import("../../src/clips/server/store.ts");
const { DEFAULT_OPTIONS } = await import("../../src/clips/types.ts");
const remote = await import("../../src/clips/server/remote.ts");
type Project = import("../../src/clips/types.ts").Project;
type Clip = import("../../src/clips/types.ts").Clip;

const account = { name: "Me", accessToken: "t", refreshToken: null, expiresAt: null, target: "7" };

function addVideo(clips: number, rights: Project["options"]["rights"] = "mine"): Project {
  const project = {
    id: store.newId(), createdAt: Date.now(), options: { ...DEFAULT_OPTIONS, rights }, stage: "ready", progress: 1, error: null, notes: [], pickedBy: null, language: "en", topic: null, signals: null,
    source: { kind: "file", url: null, title: "V", author: null, platform: "", license: null, duration: 600, width: 1, height: 1, hasAudio: true },
    clips: Array.from({ length: clips }, (_, i) => ({ id: store.newId(), start: i * 20, end: i * 20 + 15, score: 90 - i, reasons: [], hook: "", title: `c${i}`, description: "", hashtags: [], reframe: "fit", captions: "off", showHook: false, enhance: false, status: "ready", progress: 1, error: null, version: 1, stored: true, publications: [] }) satisfies Clip),
  } as Project;
  store.addProject(project);
  for (const clip of project.clips) writeFileSync(store.clipFile(project.id, clip.id, "mp4"), "video");
  return project;
}

test("five a day for a month is 150 moments at the wall clock asked for", () => {
  const rule = { startDate: "2027-03-20", days: 30, times: ["08:00", "11:00", "14:00", "18:00", "21:00"], timeZone: "Europe/Paris" };
  const moments = planMoments(rule, 0);
  assert.equal(moments.length, 150);
  const show = (at: number) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(at);
  /* Clocks go forward on 28 March 2027; 08:00 stays 08:00. */
  assert.deepEqual(new Set(moments.map(show)), new Set(rule.times));
  assert.equal(zonedMoment("2027-01-10", "18:30", "Africa/Cairo"), Date.parse("2027-01-10T16:30:00Z"));
  assert.equal(dateIn(Date.parse("2027-01-10T23:30:00Z"), "Asia/Dubai"), "2027-01-11");
  assert.ok(planMoments(rule, moments[10]!).every((at) => at > moments[10]!));
});

test("videos take turns, best clip first", () => {
  const clips = [["a", 90], ["a", 80], ["a", 70], ["b", 60], ["c", 50]].map(([projectId, score]) => ({ projectId: projectId as string, score: score as number }));
  assert.deepEqual(mixClips(clips).map((c) => `${c.projectId}${c.score}`), ["a90", "b60", "c50", "a80", "a70"]);
});

const calls: string[] = [];
function youtube(ok = true) {
  calls.length = 0;
  globalThis.fetch = (async (url: string | URL) => {
    calls.push(String(url));
    if (!ok) return Response.json({ error: { message: "quota gone" } }, { status: 403 });
    return String(url).includes("uploadType") ? new Response(null, { headers: { location: "https://up/s" } }) : Response.json({ id: `v${calls.length}` });
  }) as typeof fetch;
}

test("a post goes out once, at its time, and not before", async () => {
  setAccount("youtube", account);
  youtube();
  const project = addVideo(1);
  const at = Date.now() + 10 * 60_000;
  const post = schedule.addPost({ projectId: project.id, clipId: project.clips[0]!.id, at, platforms: ["youtube"], privacy: "public" });
  const state = () => schedule.calendar().posts.find((p) => p.id === post.id)!.state;
  await schedule.tick(at - 60_000);
  assert.equal(state(), "planned");
  await Promise.all([schedule.tick(at + 1000), schedule.tick(at + 1000)]);
  await schedule.tick(at + 2000);
  assert.equal(state(), "done");
  assert.equal(project.clips[0]!.publications.length, 1);
});

test("a refusal is kept with its reason, and trying again sends it", async () => {
  youtube(false);
  const project = addVideo(1);
  const at = Date.now() + 60_000;
  const post = schedule.addPost({ projectId: project.id, clipId: project.clips[0]!.id, at, platforms: ["youtube"], privacy: "public" });
  await schedule.tick(at);
  const seen = () => schedule.calendar().posts.find((p) => p.id === post.id)!;
  assert.equal(seen().state, "failed");
  assert.match(seen().note!, /quota gone/);
  youtube();
  schedule.changePost(post.id, { at: at + 5000 });
  await schedule.tick(at + 6000);
  assert.equal(seen().state, "done");
});

test("after a long outage posts are not all sent at once", async () => {
  youtube();
  const project = addVideo(1);
  const at = Date.now() + 60_000;
  const post = schedule.addPost({ projectId: project.id, clipId: project.clips[0]!.id, at, platforms: ["youtube"], privacy: "public" });
  await schedule.tick(at + 5 * 3_600_000);
  assert.equal(schedule.calendar().posts.find((p) => p.id === post.id)!.state, "missed");
  assert.equal(calls.length, 0);
});

test("a plan fills its times, skips locked videos, and takes new clips only if asked", async () => {
  schedule.cancelAll();
  youtube();
  addVideo(3);
  addVideo(2, "unsure");
  const waiting = schedule.calendar().waiting;
  const plan = { startDate: dateIn(Date.now() + 86_400_000, "UTC"), days: 30, times: ["09:00", "12:00", "15:00", "18:00"], timeZone: "UTC", platforms: ["youtube" as const], privacy: "public" as const, keepFilling: false };
  assert.deepEqual(schedule.makePlan(plan), { added: waiting, times: 120 });
  assert.equal(schedule.calendar().waiting, 0);
  assert.ok(schedule.calendar().locked >= 2);
  const planned = () => schedule.calendar().posts.filter((p) => p.state === "planned").length;
  addVideo(1);
  await schedule.tick();
  assert.equal(planned(), waiting);
  schedule.makePlan({ ...plan, keepFilling: true });
  addVideo(2);
  await schedule.tick();
  assert.equal(planned(), waiting + 3);
  const times = schedule.calendar().posts.filter((p) => p.state === "planned").map((p) => p.at);
  assert.equal(new Set(times).size, times.length);
});

test("plans need a connected account, and Instagram needs public", () => {
  const plan = { startDate: dateIn(Date.now() + 86_400_000, "UTC"), days: 1, times: ["09:00"], timeZone: "UTC", platforms: ["tiktok" as const], privacy: "public" as const, keepFilling: false };
  assert.throws(() => schedule.makePlan(plan), /Connect tiktok/);
  setAccount("instagram", account);
  assert.throws(() => schedule.makePlan({ ...plan, platforms: ["instagram"], privacy: "private" }), /always public/);
});

test("instagram waits until the reel is ready, then publishes", async () => {
  const answers = [{ id: "c1" }, { success: true }, { status_code: "IN_PROGRESS" }, { status_code: "FINISHED" }, { id: "m1" }, { permalink: "https://instagram.com/reel/x" }];
  const urls: string[] = [];
  globalThis.fetch = (async (url: string | URL) => (urls.push(String(url)), Response.json(answers.shift()))) as typeof fetch;
  const clip = { title: "T", description: "D", hashtags: ["#x"], start: 0, end: 10 } as unknown as Clip;
  const sent = await toInstagram(account, clip, new Blob(["v"]), "public", 1);
  assert.equal(sent.url, "https://instagram.com/reel/x");
  assert.match(urls[1]!, /^https:\/\/rupload\.facebook\.com\/ig-api-upload\/v[\d.]+\/c1$/);
  assert.match(urls[4]!, /\/7\/media_publish$/);
});

const ask = async (method: string, params: Record<string, unknown> = {}) => (await remote.answer({ jsonrpc: "2.0", id: 1, method, params })) as { result: Record<string, unknown>; error?: { message: string } };
const use = async (name: string, args: Record<string, unknown> = {}) => {
  const { result } = await ask("tools/call", { name, arguments: args });
  const text = (result.content as { text: string }[])[0]!.text;
  return { failed: Boolean(result.isError), text, data: result.isError ? null : JSON.parse(text) };
};

test("Claude can connect, see the tools and use them", async () => {
  const hello = await ask("initialize", { protocolVersion: "2025-06-18" });
  assert.equal(hello.result.protocolVersion, "2025-06-18");
  assert.equal(await remote.answer({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  const tools = (await ask("tools/list")).result.tools as { name: string; inputSchema: { type: string } }[];
  assert.ok(tools.length >= 12 && tools.every((t) => t.inputSchema.type === "object"));
  const project = addVideo(1);
  assert.equal((await use("get_video", { video_id: project.id })).data.clips.length, 1);
  assert.ok((await use("get_video", { video_id: "nope" })).failed);
  assert.ok((await use("add_video", { link: "http://localhost/x", rights: "mine" })).failed);
  assert.match((await use("add_video", { link: "https://youtu.be/x" })).text, /rights/);
  const clip = project.clips[0]!;
  const at = new Date(Date.now() + 3_600_000).toISOString();
  const made = await use("schedule_post", { video_id: project.id, clip_id: clip.id, at, platforms: ["youtube"], privacy: "private" });
  assert.equal(made.data.at, at);
  assert.ok((await use("schedule_post", { video_id: project.id, clip_id: clip.id, at: "tomorrow at six", platforms: ["youtube"], privacy: "private" })).failed);
  assert.equal((await use("cancel_posts", { post_id: made.data.post_id })).data.cancelled, 1);
});

test("the Claude address is a key that can be changed and turned off", () => {
  const first = remote.setRemote(true)!;
  assert.ok(first.length >= 64 && remote.isRemoteToken(first) && !remote.isRemoteToken("guess"));
  const second = remote.setRemote(true)!;
  assert.ok(!remote.isRemoteToken(first) && remote.isRemoteToken(second));
  remote.setRemote(false);
  assert.ok(!remote.isRemoteToken(second) && !remote.isRemoteToken(""));
});
