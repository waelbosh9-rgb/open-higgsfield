import assert from "node:assert/strict";
import { test } from "node:test";

import { ToolError } from "../../src/clips/server/exec.ts";
import { chooseCaptions, explainFetchError, parseLink } from "../../src/clips/server/source.ts";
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
  assert.match(explainFetchError(new ToolError("x", "ERROR: [youtube] Sign in to confirm you’re not a bot")).message, /cookies/);
});
