import assert from "node:assert/strict";
import { test } from "node:test";

import { ToolError } from "../../src/clips/server/exec.ts";
import { chooseCaptions, explainFetchError, firstThatWorks, isInside, parseLink, probe, translatedTrack } from "../../src/clips/server/source.ts";
import { parseJson3, parseVtt, spread } from "../../src/clips/server/subtitles.ts";
import { fromScribe } from "../../src/clips/server/voice.ts";

test("links to the server's own network are refused", () => {
  for (const bad of ["http://localhost:3000", "http://127.0.0.1", "http://169.254.169.254/x", "http://[::1]/", "http://2130706433/", "http://db.internal", "file:///etc/passwd", "http://u:p@youtube.com"]) {
    assert.throws(() => parseLink(bad), bad);
  }
  assert.equal(parseLink("youtu.be/abc").toString(), "https://youtu.be/abc");
});

test("captions prefer a human track in the spoken language, never a translation", () => {
  assert.deepEqual(chooseCaptions({ language: "ar", subtitles: { en: 1, ar: 1 } }), { lang: "ar", auto: false });
  assert.deepEqual(chooseCaptions({ language: "ar", subtitles: { en: 1 }, automatic_captions: { en: 1, "ar-orig": 1, ar: 1 } }), { lang: "ar-orig", auto: true });
  assert.equal(chooseCaptions({ subtitles: { live_chat: 1 } }), null);
});

test("json3 gives a time per word and keeps sounds apart", () => {
  const { words, events } = parseJson3(JSON.stringify({ events: [
    { tStartMs: 1000, dDurationMs: 4000, segs: [{ utf8: "hello" }, { utf8: " big", tOffsetMs: 400 }, { utf8: " world", tOffsetMs: 900 }] },
    { tStartMs: 1500, dDurationMs: 1, aAppend: 1, segs: [{ utf8: "\n" }] },
    { tStartMs: 6000, dDurationMs: 1000, segs: [{ utf8: "[Laughter]" }] },
  ] }));
  assert.deepEqual(words.map((w) => [w.text, w.start]), [["hello", 1], ["big", 1.4], ["world", 1.9]]);
  assert.equal(events[0]!.label, "Laughter");
});

test("rolling vtt lines are not said twice", () => {
  const { words } = parseVtt("WEBVTT\n\n00:01.000 --> 00:02.000\none two\n\n00:02.000 --> 00:03.000\none two\nthree\n");
  assert.deepEqual(words.map((w) => w.text), ["one", "two", "three"]);
});

test("unspaced scripts are split into words", () => {
  const words = spread("今日は天気がいいです", 0, 2);
  assert.ok(words.length > 2);
  assert.equal(words.map((w) => w.text).join(""), "今日は天気がいいです");
});

test("scribe words, spaces and events are told apart", () => {
  const t = fromScribe({ language_code: "ara", words: [
    { text: "مرحبا", start: 0, end: 0.5, type: "word" }, { text: " ", start: 0.5, end: 0.6, type: "spacing" }, { text: "(laughter)", start: 1, end: 2, type: "audio_event" }] });
  assert.equal(t.words.length, 1);
  assert.deepEqual(t.events, [{ label: "laughter", start: 1, end: 2 }]);
});

test("a bot check says what to do", () => {
  assert.match(explainFetchError(new ToolError("x", "ERROR: [youtube] Sign in to confirm you’re not a bot")).message, /robot/);
});

test("a dubbed video is captioned in the language really spoken", () => {
  const dubs = Object.fromEntries(["ar-orig", "ar", "en-orig", "en", "fr-FR-orig"].map((k) => [k, 1]));
  const formats = [{ language: "ar", language_preference: -1 }, { language: "en-US", language_preference: 10 }];
  assert.deepEqual(chooseCaptions({ automatic_captions: dubs, formats }), { lang: "en-orig", auto: true });
  assert.equal(chooseCaptions({ automatic_captions: dubs })!.lang, "en-orig");
  assert.equal(chooseCaptions({ automatic_captions: { "ar-orig": 1, ar: 1, en: 1 } })!.lang, "ar-orig");
});

test("speaker marks are not captioned", () => {
  const { words } = parseVtt("WEBVTT\n\n00:01.000 --> 00:02.000\n>> Oh, let me\n");
  assert.deepEqual(words.map((w) => w.text), ["Oh,", "let", "me"]);
});

test("a typed language finds the site's own translation", () => {
  const info = { automatic_captions: { ar: 1, en: 1, "en-orig": 1, pt: 1, "pt-PT": 1, ht: 1 } };
  assert.equal(translatedTrack(info, "Arabic")!.lang, "ar");
  assert.equal(translatedTrack(info, "Egyptian Arabic")!.lang, "ar");
  assert.equal(translatedTrack(info, "العربية")!.lang, "ar");
  assert.equal(translatedTrack(info, "European Portuguese")!.lang, "pt-PT");
  assert.equal(translatedTrack(info, "Jamaican Patois"), null);
  assert.equal(translatedTrack(info, ""), null);
});

test("a site that says no once is asked another way", async () => {
  const signal = new AbortController().signal;
  const no = (text: string) => async () => { throw new ToolError("x", `ERROR: ${text}`); };
  assert.equal(await firstThatWorks([no("HTTP Error 403: Forbidden"), async () => "in"], signal, 1), "in");
  let asked = 0;
  await assert.rejects(firstThatWorks([no("Private video"), async () => { asked += 1; }], signal, 1));
  assert.equal(asked, 0);
});

test("inside addresses are known in every spelling", () => {
  for (const ip of ["10.1.2.3", "127.0.0.1", "169.254.169.254", "172.20.0.1", "192.168.1.1", "::1", "fd12::1", "fe80::1", "::ffff:10.0.0.1"]) assert.ok(isInside(ip), ip);
  for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) assert.ok(!isInside(ip), ip);
});

test("a playlist dressed up as a video is turned down", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const dir = mkdtempSync("/tmp/clips-evil-");
  writeFileSync(`${dir}/a.mp4`, "#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:10.0,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n");
  await assert.rejects(probe(`${dir}/a.mp4`), /not a video/);
});

test("tools are not handed this server's secrets", async () => {
  const { run } = await import("../../src/clips/server/exec.ts");
  process.env.CLIPS_PASSWORD = "hidden";
  process.env.ANTHROPIC_API_KEY = "hidden";
  const seen = await run("env", []);
  assert.ok(seen.includes("PATH=") && !seen.includes("hidden"));
});

test("the original is told from its dubs, and dub translations are not used", () => {
  const url = (variant: string) => [{ ext: "json3", url: `https://x/?variant=${variant}` }];
  const info = { automatic_captions: { "ar-orig": url("timing-optimized"), ar: url("timing-optimized"), "fr-FR-orig": url("timing-optimized"), "de-orig": url("unified"), de: url("unified"), "en-orig": url("timing-optimized") } };
  assert.deepEqual(chooseCaptions(info), { lang: "de-orig", auto: true });
  assert.equal(translatedTrack(info, "Arabic"), null);
});

test("lines that overlap on screen are not shuffled together", () => {
  const line = (at: number, text: string) => ({ tStartMs: at, dDurationMs: 5000, segs: [{ utf8: text }] });
  const { words } = parseJson3(JSON.stringify({ events: [line(0, "one two three"), line(1500, "four five six"), line(3000, "seven eight")] }));
  assert.equal(words.map((w) => w.text).join(" "), "one two three four five six seven eight");
  assert.ok(words.every((w, i) => i === 0 || w.start >= words[i - 1]!.end - 0.001));
});

test("a piece whose sound starts late is still placed by the picture's clock", async () => {
  const { mkdtempSync } = await import("node:fs");
  const { run } = await import("../../src/clips/server/exec.ts");
  const { samples } = await import("../../src/clips/server/source.ts");
  const { ALIGN_RATE, findOffset } = await import("../../src/clips/engine/align.ts");
  const dir = mkdtempSync("/tmp/clips-late-");
  const signal = AbortSignal.timeout(60_000);
  await run("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "anoisesrc=d=20:c=pink:seed=3:a=0.5", "-ar", "48000", `${dir}/whole.wav`]);
  await run("ffmpeg", ["-v", "error", "-ss", "3", "-t", "12", "-i", `${dir}/whole.wav`, `${dir}/part.wav`]);
  /* Three seconds of picture before the sound comes in, as YouTube sends it. */
  await run("ffmpeg", ["-v", "error", "-f", "lavfi", "-t", "15", "-i", "color=s=64x64:r=10", "-itsoffset", "3", "-i", `${dir}/part.wav`, "-map", "0:v", "-map", "1:a", "-c:a", "flac", `${dir}/piece.mkv`]);
  const found = findOffset(await samples(`${dir}/piece.mkv`, 0, 15, signal), await samples(`${dir}/whole.wav`, 8, 5, signal));
  assert.ok(found.score > 0.6, String(found.score));
  assert.ok(Math.abs(found.at / ALIGN_RATE - 8) < 0.06, String(found.at / ALIGN_RATE));
});

test("a dropped connection is not called a private video", async () => {
  const signal = new AbortController().signal;
  const no = (text: string) => async () => { throw new ToolError("x", `ERROR: ${text}`); };
  const error = await firstThatWorks([no("Requested format is not available"), no("ffmpeg exited with code 8")], signal, 1).catch((e: unknown) => e);
  assert.match(explainFetchError(error).message, /kept turning this server away/);
});

test("a bot check is not hammered", async () => {
  let asked = 0;
  const check = async () => { asked += 1; throw new ToolError("x", "ERROR: [youtube] Sign in to confirm you’re not a bot"); };
  await assert.rejects(firstThatWorks([check, check, check], new AbortController().signal, 1));
  assert.equal(asked, 1);
});
