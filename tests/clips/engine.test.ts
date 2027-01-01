import assert from "node:assert/strict";
import { test } from "node:test";

import { findOffset } from "../../src/clips/engine/align.ts";
import { buildAss, clipPhrases, defaultLook, escapeAss, toPhrases } from "../../src/clips/engine/captions.ts";
import { dedupe, pickFromSignals, replayPeaks, snap, surge } from "../../src/clips/engine/moments.ts";
import { ANALYSIS, holdExpression, planHolds } from "../../src/clips/engine/reframe.ts";
import { joinWords, shorten, toHashtag, toSentences } from "../../src/clips/engine/text.ts";
import type { Signals, Transcript, Word } from "../../src/clips/types.ts";

const say = (text: string, start = 0, each = 0.4): Word[] =>
  text.split(" ").map((t, i) => ({ text: t, start: start + i * each, end: start + (i + 1) * each - 0.05 }));

const flat = (seconds: number, bump?: [number, number]): Signals => {
  const n = seconds * 2;
  const at = (i: number) => (bump && i / 2 >= bump[0] && i / 2 < bump[1] ? 50 : 20 + (i % 3));
  return {
    step: 0.5,
    energy: Array.from({ length: n }, (_, i) => at(i)),
    motion: Array.from({ length: n }, () => 1),
    replay: null,
    cuts: [],
  };
};
const limits = { count: 3, minSeconds: 15, maxSeconds: 30, duration: 300 };

test("words join the way each script is written", () => {
  assert.equal(joinWords([{ text: "Hi" }, { text: "there" }, { text: "!" }]), "Hi there!");
  assert.equal(joinWords([{ text: "你" }, { text: "好" }, { text: "吗" }, { text: "？" }]), "你好吗？");
  assert.equal(joinWords([{ text: "مرحبا" }, { text: "بكم" }]), "مرحبا بكم");
  assert.equal(joinWords([{ text: "안녕" }, { text: "하세요" }]), "안녕 하세요");
});

test("sentences end at punctuation in any script, at pauses, and at the cap", () => {
  assert.equal(toSentences(say("One two. Three four؟ पाँच छह। seven")).length, 4);
  assert.equal(toSentences([...say("a b"), ...say("c d", 5)]).length, 2);
  assert.ok(toSentences(say("w ".repeat(200).trim())).every((s) => s.end - s.start <= 12.01));
});

test("text helpers keep combining marks and whole characters", () => {
  assert.equal(toHashtag("#हिन्दी गाना!"), "#हिन्दीगाना");
  assert.equal(toHashtag("!!"), "");
  assert.ok([...shorten("😀".repeat(80), 20)].length <= 20);
});

test("a sudden jump wins over steady loudness", () => {
  const values = [...Array(100).fill(80), ...Array(100).fill(10), 60, ...Array(100).fill(10)];
  const s = surge(values, 0.5);
  assert.equal(s.indexOf(Math.max(...s)), 200);
});

test("the loud passage is picked first, inside limits, without overlap", () => {
  const picked = pickFromSignals(flat(300, [140, 150]), null, limits, "Match");
  assert.equal(picked.length, 3);
  assert.ok(picked[0]!.start < 150 && picked[0]!.end > 140);
  for (const m of picked) assert.ok(m.end - m.start >= 14.9 && m.end - m.start <= 31 && m.end <= 300);
  picked.forEach((a, i) => picked.slice(i + 1).forEach((b) => assert.ok(a.end <= b.start + 5 || b.end <= a.start + 5)));
});

test("a video shorter than the shortest clip is used whole", () => {
  const [only, ...rest] = pickFromSignals(flat(8), null, { ...limits, duration: 8 }, "Short");
  assert.equal(rest.length, 0);
  assert.deepEqual([only!.start, only!.end], [0, 8]);
});

test("speech clips begin and end on sentences", () => {
  const words = [...Array(20)].flatMap((_, i) => say(`This is sentence number ${i} of them all.`, i * 5, 0.5));
  const transcript: Transcript = { language: "en", words, events: [], source: "captions" };
  const sentences = toSentences(words);
  for (const m of pickFromSignals(flat(100, [40, 45]), transcript, { ...limits, duration: 100 }, "Talk")) {
    assert.ok(sentences.some((s) => Math.abs(s.start - m.start) < 0.2));
    assert.ok(sentences.some((s) => Math.abs(s.end - m.end) < 0.5));
  }
});

test("snap repairs times that run off the video", () => {
  const r = snap(290, 400, [], limits);
  assert.deepEqual([r.start, r.end], [285, 300]);
});

test("dedupe drops a window mostly inside a better one", () => {
  assert.equal(dedupe([{ start: 0, end: 30 }, { start: 5, end: 25 }, { start: 40, end: 60 }], 5).length, 2);
});

function frame(at: number, seed: number): Uint8Array {
  const f = new Uint8Array(ANALYSIS.width * ANALYSIS.height).fill(60 + seed);
  for (let y = 15; y < 40; y += 1) for (let x = 0; x < 12; x += 1) f[y * ANALYSIS.width + at + x] = (x * 37 + y * 11 + seed * 53) % 255;
  return f;
}

test("the crop finds the mover and jumps only on the cut", () => {
  const right = Array.from({ length: 12 }, (_, i) => frame(76, i % 3));
  const left = Array.from({ length: 12 }, (_, i) => frame(6, (i % 3) + 120));
  const holds = planHolds([...right, ...left], 0.316);
  assert.equal(holds.length, 2);
  assert.ok(holds[0]!.x > 0.6 && holds[1]!.x < 0.05);
  assert.equal(holds[1]!.from, 3);
  assert.match(holdExpression(holds, 1920), /^\d+\*gte\(t,-1\)\*lt\(t,3\.000\)\+\d+\*gte\(t,3\.000\)$/);
});

test("an empty picture stays centred", () => {
  const [hold] = planHolds([new Uint8Array(96 * 54), new Uint8Array(96 * 54)], 0.316);
  assert.ok(Math.abs(hold!.x - 0.342) < 0.02);
});

test("phrases stay short and never overlap", () => {
  const phrases = toPhrases(say("the quick brown fox jumps over the lazy dog. And then it slept for a while"));
  phrases.forEach((p, i) => {
    assert.ok(p.words.length <= 4);
    if (phrases[i + 1]) assert.ok(p.end <= phrases[i + 1]!.start + 1e-9);
  });
});

test("spoken braces cannot become caption commands", () => {
  assert.ok(!/[{}\\]/.test(escapeAss("{\\p1}x\\N")));
  const look = defaultLook("clean", true);
  const ass = buildAss({
    phrases: toPhrases(say("hi {\\b0}", 100)),
    offset: 100,
    length: 3,
    style: "clean",
    look,
    hook: null,
    layout: { width: 1080, height: 1920 },
  })!;
  assert.match(ass, /Dialogue: 0,0:00:00\.00,/);
  assert.ok(!ass.includes("{\\b0}"));
});

test("padding stops at the neighbouring sentence", () => {
  const sentences = toSentences([...say("One is here.", 0), ...say("Two is here.", 1.2), ...say("Three is here.", 2.4)]);
  const r = snap(1.2, 2.3, sentences, { count: 1, minSeconds: 1, maxSeconds: 10, duration: 60 });
  assert.deepEqual([r.start, r.end], [1.15, 2.4]);
});

test("the climb into the credits does not count as replays", () => {
  /* YouTube's curve for Big Buck Bunny: a bump at 30%, then a climb from the
     last scene to the end of the credits. */
  const real = [0.22, 0, 0.02, 0.05, 0.03, 0.01, 0.01, 0.03, 0.03, 0.03, 0.01, 0.02, 0.02, 0.03, 0.05, 0.03, 0.02, 0.03, 0.03, 0.04, 0.04, 0.04, 0.05, 0.05, 0.07, 0.07, 0.08, 0.08, 0.09, 0.1, 0.16, 0.11, 0.1, 0.09, 0.09, 0.1, 0.1, 0.1, 0.1, 0.11, 0.12, 0.12, 0.13, 0.13, 0.13, 0.12, 0.13, 0.13, 0.12, 0.13, 0.13, 0.14, 0.15, 0.16, 0.15, 0.14, 0.14, 0.14, 0.15, 0.16, 0.16, 0.14, 0.15, 0.14, 0.14, 0.13, 0.17, 0.15, 0.16, 0.17, 0.18, 0.15, 0.16, 0.15, 0.14, 0.16, 0.16, 0.18, 0.19, 0.23, 0.3, 0.38, 0.44, 0.47, 0.49, 0.53, 0.52, 0.56, 0.59, 0.62, 0.66, 0.71, 0.73, 0.83, 0.85, 0.88, 0.89, 0.91, 0.91, 1];
  const peaks = replayPeaks(real.flatMap((v) => Array(13).fill(v)), 0.5);
  const top = Math.floor(peaks.indexOf(Math.max(...peaks)) / 13);
  assert.equal(top, 30);
  assert.ok(Math.max(...peaks.slice(80 * 13)) === 0);
});

test("a peak near the end that is not a climb still counts", () => {
  const curve = Array.from({ length: 1000 }, (_, i) => (i > 880 && i < 920 ? 1 : 0.1));
  const peaks = replayPeaks(curve, 0.5);
  assert.ok(peaks[900]! > 0.9);
});

test("a stray word is not used as a headline", () => {
  const transcript: Transcript = { language: "en", words: say("Heat.", 100), events: [], source: "captions" };
  const [first] = pickFromSignals(flat(300, [98, 104]), transcript, limits, "My film");
  assert.equal(first!.hook, "");
  assert.match(first!.title, /^My film/);
});

test("a piece of sound is found where it was cut from", () => {
  let seed = 7;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const hay = Int16Array.from({ length: 30_000 }, () => noise() * 20_000);
  /* Another codec and level: quieter, with noise of its own. */
  const needle = hay.slice(11_234, 17_234).map((v) => v * 0.4 + noise() * 1500);
  const { at, score } = findOffset(hay, needle);
  assert.equal(at, 11_234);
  assert.ok(score > 0.9);
  assert.equal(findOffset(hay, new Int16Array(4000)).score, 0);
});

test("a chosen look reaches the video", () => {
  const look = { ...defaultLook("pop", true), font: "Montserrat" as const, size: 200, color: "#112233", highlight: "#ff0000", position: 50, upper: true };
  const ass = buildAss({ phrases: toPhrases(say("hello you")), offset: 0, length: 3, style: "pop", look, hook: null, layout: { width: 1080, height: 1920 } })!;
  assert.match(ass, /Style: Caption,Montserrat,168,&H00332211,/);
  assert.match(ass, /\\1c&H0000FF&\}HELLO/);
  assert.match(ass, /,2,86,86,960,-1/);
});

test("edited lines replace what was heard, and a longer clip gains the rest", () => {
  const heard = say("one two three four five six seven eight", 0, 1);
  const edited = { from: 2, to: 5, lines: [{ start: 2, end: 4, words: [{ text: "CHANGED", start: 2, end: 4 }] }] };
  const text = (from: number, to: number) => clipPhrases(heard, edited, { words: 4 }, from, to).flatMap((p) => p.words.map((w) => w.text)).join(" ");
  assert.equal(text(2, 5), "CHANGED");
  assert.equal(text(0, 8), "one two CHANGED six seven eight");
});

test("asking for the language already spoken changes nothing; a dialect does", async () => {
  const { isSpoken } = await import("../../src/clips/server/translate.ts");
  assert.ok(isSpoken("English", "en") && isSpoken("english", "eng") && isSpoken("العربية", "ar"));
  assert.ok(!isSpoken("Egyptian Arabic", "ar") && !isSpoken("Arabic", "en") && !isSpoken("English", null));
});
