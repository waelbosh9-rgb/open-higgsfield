import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import { checkAccess } from "../../src/clips/server/guard.ts";
import { authorizeUrl } from "../../src/clips/server/publish/oauth.ts";
import { tiktokChunks, toFacebook, toTikTok, toYouTube } from "../../src/clips/server/publish/upload.ts";
import type { Clip } from "../../src/clips/types.ts";

const real = globalThis.fetch;
const env = { ...process.env };
let calls: { url: string; init: RequestInit }[] = [];
function reply(...answers: (Response | Error)[]) {
  calls = [];
  globalThis.fetch = (async (url: string | URL, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    const next = answers.shift();
    if (!next) throw new Error("unexpected call");
    if (next instanceof Error) throw next;
    return next;
  }) as typeof fetch;
}
beforeEach(() => {
  delete process.env.CLIPS_PASSWORD;
  delete process.env.CLIPS_LOOPBACK;
  delete process.env.CLIPS_PUBLIC_URL;
});
afterEach(() => {
  globalThis.fetch = real;
  process.env = { ...env };
});

const account = { name: "a", accessToken: "tok", refreshToken: null, expiresAt: null, target: "77" };
const clip = { start: 0, end: 30, title: "A <b> title", hook: "", description: "Text", hashtags: ["#one"] } as unknown as Clip;
const file = new Blob([new Uint8Array(1000)]);
const header = (i: number, name: string) => new Headers(calls[i]!.init.headers).get(name);

test("youtube resumes after the connection drops", async () => {
  reply(
    new Response(null, { headers: { location: "https://up/session" } }),
    new Error("reset"),
    new Response(null, { status: 308, headers: { range: "bytes=0-399" } }),
    Response.json({ id: "vid", status: { privacyStatus: "private" } }),
  );
  const sent = await toYouTube(account, clip, file, "public");
  assert.equal(header(3, "content-range"), "bytes 400-999/1000");
  assert.equal((calls[3]!.init.body as Blob).size, 600);
  assert.equal(sent.url, "https://www.youtube.com/shorts/vid");
  assert.match(sent.note!, /private/);
  assert.equal(JSON.parse(calls[0]!.init.body as string).snippet.title, "A b title");
});

test("youtube reports a refusal in its own words", async () => {
  reply(Response.json({ error: { message: "quota gone" } }, { status: 403 }));
  await assert.rejects(toYouTube(account, clip, file, "private"), /quota gone/);
});

test("tiktok chunks follow its size rules", () => {
  const MB = 1024 * 1024;
  assert.deepEqual(tiktokChunks(3 * MB), { chunkSize: 3 * MB, count: 1 });
  for (const size of [65 * MB, 100 * MB + 7, 400 * MB]) {
    const { chunkSize, count } = tiktokChunks(size);
    assert.equal(count, Math.floor(size / chunkSize));
    const last = size - chunkSize * (count - 1);
    assert.ok(chunkSize >= 5 * MB && chunkSize <= 64 * MB && last <= 128 * MB && last >= 5 * MB);
  }
});

test("tiktok sends a draft; its ok code is not an error", async () => {
  reply(Response.json({ data: { upload_url: "https://up/t" }, error: { code: "ok", message: "" } }), new Response(null, { status: 201 }));
  await toTikTok(account, file);
  assert.match(calls[0]!.url, /inbox\/video\/init/);
  assert.equal(header(1, "content-range"), "bytes 0-999/1000");
});

test("facebook runs its three steps and keeps non-public reels as drafts", async () => {
  reply(Response.json({ video_id: "9" }), Response.json({ success: true }), Response.json({ success: true }));
  assert.equal((await toFacebook(account, clip, file, "private")).url, null);
  assert.equal(JSON.parse(calls[2]!.init.body as string).video_state, "DRAFT");
  assert.equal(header(1, "file_size"), "1000");
  await assert.rejects(toFacebook(account, { ...clip, end: 120 }, file, "public"), /90 seconds/);
});

test("tiktok sign-in uses a hex challenge", () => {
  process.env.TIKTOK_CLIENT_KEY = "k";
  process.env.TIKTOK_CLIENT_SECRET = "s";
  const url = new URL(authorizeUrl("tiktok", "http://localhost:3000/cb", "st", "v".repeat(64)));
  assert.match(url.searchParams.get("code_challenge")!, /^[0-9a-f]{64}$/);
});

const ask = (headers: Record<string, string>, method = "GET") => checkAccess(new Request("http://localhost:3000/api/clips/status", { method, headers }))?.status ?? 200;

test("the studio is shut unless it was opened on purpose", () => {
  assert.equal(ask({ host: "localhost:3000" }), 403);
  process.env.CLIPS_LOOPBACK = "1";
  assert.equal(ask({ host: "localhost:3000" }), 200);
  assert.equal(ask({ host: "evil.example" }), 403);
  assert.equal(ask({ host: "localhost:3000", origin: "https://evil.example" }, "POST"), 403);
  assert.equal(ask({ host: "localhost:3000" }, "POST"), 403);
  assert.equal(ask({ host: "localhost:3000", origin: "http://localhost:3000" }, "POST"), 200);
});

test("a password is asked for and checked", () => {
  process.env.CLIPS_PASSWORD = "p:w";
  const basic = (p: string) => ({ host: "x.app", authorization: `Basic ${Buffer.from(`me:${p}`).toString("base64")}` });
  assert.equal(ask({ host: "x.app" }), 401);
  assert.equal(ask(basic("no")), 401);
  assert.equal(ask(basic("p:w")), 200);
});

test("guessing passwords is cut off, for that address only", () => {
  process.env.CLIPS_PASSWORD = "right";
  const from = (ip: string, p: string) => ask({ host: "x.app", "x-forwarded-for": `1.1.1.1, ${ip}`, authorization: `Basic ${Buffer.from(`me:${p}`).toString("base64")}` });
  for (let i = 0; i < 10; i += 1) assert.equal(from("9.9.9.9", `guess${i}`), 401);
  assert.equal(from("9.9.9.9", "right"), 429);
  assert.equal(from("8.8.8.8", "right"), 200);
});

test("keys are unreadable on disk and come back with the password", async () => {
  const { mkdtempSync, readFileSync } = await import("node:fs");
  const { readLocked, writeLocked } = await import("../../src/clips/server/config.ts");
  const file = `${mkdtempSync("/tmp/clips-lock-")}/s.json`;
  process.env.CLIPS_PASSWORD = "one";
  writeLocked(file, { key: "sk-very-secret" });
  assert.ok(!readFileSync(file, "utf8").includes("very-secret"));
  assert.deepEqual(readLocked(file), { key: "sk-very-secret" });
  process.env.CLIPS_PASSWORD = "two";
  assert.equal(readLocked(file), null);
});
