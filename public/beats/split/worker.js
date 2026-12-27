// Splits a song into drums, bass, other and voice, on this device. Nothing is uploaded.
// quick: Spleeter, one mask per part. best: HTDemucs, which redraws every part from the sound and the spectrum together.
import * as ort from "./ort.js";
const PARTS = ["drums", "bass", "other", "vocals"], N = 4096, HOP = 1024, BINS = N / 2 + 1;
const say = (type, more) => postMessage({ type, ...more });

/* ---------- fourier transform: two real signals at a time ---------- */
const COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2), REV = new Uint16Array(N), WIN = new Float32Array(N);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos((2 * Math.PI * i) / N); SIN[i] = Math.sin((2 * Math.PI * i) / N); }
for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 12; b++) r |= ((i >> b) & 1) << (11 - b); REV[i] = r; WIN[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N); }
function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let size = 2; size <= N; size <<= 1) { const h = size >> 1, step = N / size; for (let k = 0, w = 0; k < h; k++, w += step) { const c = COS[w], s = -SIN[w]; for (let i = k; i < N; i += size) { const j = i + h, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; } } }
}
const re = new Float64Array(N), im = new Float64Array(N), LR = new Float64Array(BINS), LI = new Float64Array(BINS), RR = new Float64Array(BINS), RI = new Float64Array(BINS);
function forward(L, R, at) { // reads outside the song count as silence
  for (let i = 0; i < N; i++) { const p = at + i, w = WIN[i]; re[i] = p < 0 || p >= L.length ? 0 : L[p] * w; im[i] = p < 0 || p >= L.length ? 0 : R[p] * w; }
  fft(re, im);
  for (let k = 0; k < BINS; k++) { const m = (N - k) % N; LR[k] = (re[k] + re[m]) / 2; LI[k] = (im[k] - im[m]) / 2; RR[k] = (im[k] + im[m]) / 2; RI[k] = (re[m] - re[k]) / 2; }
}
function backward(lr, li, rr, ri, outL, outR, at, gain) { // adds one windowed frame
  for (let k = 0; k < BINS; k++) { re[k] = lr[k] - ri[k]; im[k] = -(li[k] + rr[k]); if (k && k < N / 2) { re[N - k] = lr[k] + ri[k]; im[N - k] = li[k] - rr[k]; } }
  fft(re, im);
  for (let i = 0; i < N; i++) { const p = at + i; if (p < 0 || p >= outL.length) continue; const w = WIN[i] * gain; outL[p] += re[i] * w; outR[p] -= im[i] * w; }
}
const COLA = 1 / (N * 1.5); // four overlapping squared windows add up to 1.5

/* ---------- models ---------- */
async function grab(files, total) {
  const out = []; let got = 0;
  for (const f of files) {
    const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error("The splitter did not download. Check your connection and try again.");
    const bits = []; const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); got += value.length; say("load", { p: Math.min(1, got / total) }); }
    const all = new Uint8Array(bits.reduce((a, b) => a + b.length, 0)); let o = 0; for (const b of bits) { all.set(b, o); o += b.length; } out.push(all);
  }
  return out;
}
const open = (bytes) => ort.InferenceSession.create(bytes, { executionProviders: ["wasm"], enableCpuMemArena: false });

async function quick(L, R) {
  const files = await grab(["ort.wasm", ...PARTS.map((p) => `quick-${p}.bin`)], 54.5e6); ort.env.wasm.wasmBinary = files[0].buffer;
  const nets = []; for (const f of files.slice(1)) nets.push(await open(f)); files.length = 0;
  const n = L.length, F = Math.ceil((n + N) / HOP) + 1, T = 512, W = 1024, out = PARTS.map(() => [new Float32Array(n), new Float32Array(n)]), a = [LR, LI, RR, RI].map(() => new Float64Array(BINS));
  for (let f0 = 0; f0 < F; f0 += T) {
    const x = new Float32Array(2 * T * W), spec = new Float32Array(T * BINS * 4), many = Math.min(T, F - f0);
    for (let f = 0; f < many; f++) { forward(L, R, (f0 + f) * HOP - N / 2); for (let k = 0; k < BINS; k++) { const s = (f * BINS + k) * 4; spec[s] = LR[k]; spec[s + 1] = LI[k]; spec[s + 2] = RR[k]; spec[s + 3] = RI[k]; if (k < W) { x[f * W + k] = Math.hypot(LR[k], LI[k]); x[(T + f) * W + k] = Math.hypot(RR[k], RI[k]); } } }
    const ys = []; for (let i = 0; i < 4; i++) { ys.push((await nets[i].run({ x: new ort.Tensor("float32", x, [2, 1, T, W]) })).y.data); say("work", { p: (f0 + (T * (i + 1)) / 4) / F }); }
    const total = new Float32Array(2 * T * W).fill(1e-10); for (const y of ys) for (let i = 0; i < total.length; i++) total[i] += y[i] * y[i];
    ys.forEach((y, p) => { for (let f = 0; f < many; f++) {
      const top = [0, 0]; for (let c = 0; c < 2; c++) { for (let k = W - 128; k < W; k++) { const i = (c * T + f) * W + k; top[c] += (y[i] * y[i] + 2.5e-11) / total[i] / 128; } }
      for (let k = 0; k < BINS; k++) { const s = (f * BINS + k) * 4, i = f * W + k, j = (T + f) * W + k, ml = k < W ? (y[i] * y[i] + 2.5e-11) / total[i] : top[0], mr = k < W ? (y[j] * y[j] + 2.5e-11) / total[j] : top[1]; a[0][k] = spec[s] * ml; a[1][k] = spec[s + 1] * ml; a[2][k] = spec[s + 2] * mr; a[3][k] = spec[s + 3] * mr; }
      backward(a[0], a[1], a[2], a[3], out[p][0], out[p][1], (f0 + f) * HOP - N / 2, COLA);
    } });
  }
  return out;
}

async function best(L, R) {
  const files = await grab(["ort.wasm", "best-0.bin", "best-1.bin"], 60.5e6); ort.env.wasm.wasmBinary = files[0].buffer;
  const model = new Uint8Array(files[1].length + files[2].length); model.set(files[1]); model.set(files[2], files[1].length); files.length = 0; const net = await open(model);
  // Ten second windows that overlap by one second and fade into each other.
  const LEN = 441000, LAP = 44100, STEP = LEN - LAP, FR = 431, Q = 2048, PAD = 1536 + 2048, n = L.length, out = PARTS.map(() => [new Float32Array(n), new Float32Array(n)]), wins = Math.max(1, Math.ceil((n - LAP) / STEP));
  const ref = (v, i, len) => v[i < 0 ? -i : i >= len ? 2 * len - 2 - i : i];
  for (let w = 0; w < wins; w++) {
    const from = w * STEP, l = new Float32Array(LEN), r = new Float32Array(LEN); l.set(L.subarray(from, from + LEN)); r.set(R.subarray(from, from + LEN));
    const mix = new Float32Array(LEN * 2); mix.set(l); mix.set(r, LEN); const spec = new Float32Array(2 * Q * FR * 2);
    const len = FR * HOP + 2 * PAD, pl = new Float32Array(len), pr = new Float32Array(len); // the edges are mirrored, as in training
    for (let i = 0; i < len; i++) { let p = i - PAD; pl[i] = ref(l, p, LEN) || 0; pr[i] = ref(r, p, LEN) || 0; }
    for (let f = 0; f < FR; f++) { forward(pl, pr, (f + 2) * HOP); for (let k = 0; k < Q; k++) { const a = (k * FR + f) * 2, b = a + Q * FR * 2; spec[a] = LR[k] / 64; spec[a + 1] = LI[k] / 64; spec[b] = RR[k] / 64; spec[b + 1] = RI[k] / 64; } }
    const res = await net.run({ mix: new ort.Tensor("float32", mix, [1, 2, LEN]), spec: new ort.Tensor("float32", spec, [1, 2, Q, FR, 2]) }), y = res[net.outputNames[0]].data, t = res[net.outputNames[1]].data;
    const fade = (i) => Math.min(w ? Math.min(1, (i + 0.5) / LAP) : 1, w < wins - 1 ? Math.min(1, (LEN - i - 0.5) / LAP) : 1), v = [0, 1, 2, 3].map(() => new Float64Array(BINS));
    for (let p = 0; p < 4; p++) {
      const ol = new Float32Array(len), or = new Float32Array(len);
      for (let f = 0; f < FR; f++) { for (let c = 0; c < 4; c++) { const o = (p * 4 + c) * Q * FR; for (let k = 0; k < Q; k++) v[c][k] = y[o + k * FR + f] * 64; } backward(v[0], v[1], v[2], v[3], ol, or, (f + 2) * HOP, COLA); }
      const a = out[p][0], b = out[p][1], tl = p * 2 * LEN, tr = tl + LEN, end = Math.min(LEN, n - from); for (let i = 0; i < end; i++) { const g = fade(i); a[from + i] += (ol[i + PAD] + t[tl + i]) * g; b[from + i] += (or[i + PAD] + t[tr + i]) * g; }
    }
    say("work", { p: (w + 1) / wins });
  }
  return out;
}

onmessage = async ({ data: { L, R, how } }) => {
  try {
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 1; // the installed app may use several cores ort.env.logLevel = "error";
    const out = await (how === "best" ? best : quick)(L, R); postMessage({ type: "done", parts: Object.fromEntries(PARTS.map((p, i) => [p, out[i]])) }, out.flat().map((x) => x.buffer));
  } catch (e) { say("fail", { message: /memory|alloc|Aborted|unreachable|RangeError/i.test(String(e)) ? "This device ran out of memory. Choose Quick, or a shorter part of the song." : String(e?.message ?? e) }); }
};
