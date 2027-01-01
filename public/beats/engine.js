// The band. Web Audio engine: loads instruments, schedules notes ahead of the clock,
// mixes, records, and renders the same graph offline for export.
import { anySolo, control, DRUM_PARTS, kitFor, LOADED, LOOP_PARTS, loopOf, LOOPS, needs, newSong, partOf, renderBar, STYLES, TRACKS } from "./music.js";

const LEVEL = { drums: 0.5, bass: 0.58, keys: 0.85, lead: 0.95, pad: 0.62 };
const INST_GAIN = { sax: 1.7, ebass: 1.22, sub: 0.6, eight: 0.58, skank: 0.9, skankpiano: 0.75, skankmute: 1.25, flatbass: 0.72, "kit-studio": 1.5, "kit-rockers": 1.3, "kit-reggae": 1.35, "kit-tight": 1.1, "kit-seventies": 1.85, "kit-sampler": 0.8, "kit-brush": 1.35, "kit-jazz": 1.3, "kit-lofi": 1.25, "kit-808": 0.85, "kit-dance": 0.9, "kit-modern": 0.85, "kit-trap": 0.85, "kit-drill": 0.85, "kit-rage": 0.85, "kit-memphis": 0.85, "kit-sudan": 0.85, oud: 1.5, tanbur: 1.5, accordion: 1.9, hard808: 0.5, drill808: 0.55, guitar: 1.35, nylon: 1.25 };
// How much each recording needs opening up on top (dB above 1.6 kHz) and underneath (dB below 110 Hz).
const TOP = { rhodes: 13, cp80: 9, vibes: 4, organ: 5, wurli: 5, uprightpiano: 4, piano: 3, oldpiano: 2, upright: 5, sneakybass: 6, flatbass: 4, sax: 3, skank: 2, "kit-reggae": 4, "kit-dance": 5, "kit-dusty": 3, "kit-ny": 3, "kit-slow": 3, "kit-modern": 5, "kit-808": 6, "kit-lofi": 2 }, LOW = { brightbass: 5, ergobass: 5, roundbass: 5, fmbass: 3, "kit-studio": 5, "kit-rockers": 3, "kit-reggae": 2, "kit-jazz": 2 };
const isLow = (i) => /^(sub|eight|hard808|drill808)$/.test(i);
const SEND = { drums: 0.09, bass: 0, keys: 0.4, lead: 0.6, pad: 0.6 };
const ECHO = { keys: 0.3, lead: 0.55, pad: 0.12 }; // how much of each player reaches the dub echo
const PAN = { drums: 0, bass: 0, keys: -0.14, lead: 0.16, pad: 0 };
const BARE = { drums: 1.45, bass: 0.85 }; // with nobody else playing, the drums lead
const curve = (v) => (v / 100) ** 1.6 * 1.45; // fader: 80 is about unity

export class Engine {
  bank = {}; loading = {}; song = null; bar = 0; step = 0; playing = false; metronome = false; countIn = false;
  marks = []; voices = {}; onState = () => {}; onLoad = () => {};
  #cache = new Map(); #timer = null;

  constructor(base = "audio/") { this.base = base; this.pack = fetch(base + "pack.json").then((r) => { if (!r.ok) throw Error("pack " + r.status); return r.json(); }); this.pack.catch(() => {}); }

  // Must be first called from a tap or key press: browsers keep audio locked until then.
  wake() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) ? "playback" : "balanced" }) // steadier sound matters more here than a faster tap;
      this.g = buildGraph(this.ctx); this.g.out.connect(this.ctx.destination);
      this.scope = this.ctx.createAnalyser(); this.scope.fftSize = 512; this.g.out.connect(this.scope);
      if (this.song) this.apply(); if (this.tuned) this.g.master.set(this.tuned);
    }
    if (this.ctx.state !== "running") return this.ctx.resume();
    return Promise.resolve();
  }
  async load(inst) {
    if (inst === "sub" || inst === "eight" || this.bank[inst]) return;
    return (this.loading[inst] ??= (async () => {
      this.onLoad();
      try {
        const [pack, data] = await Promise.all([this.pack, fetch(this.base + inst + ".mp3").then((r) => { if (!r.ok) throw Error(inst + " " + r.status); return r.arrayBuffer(); })]);
        const dec = this.ctx ?? new OfflineAudioContext(1, 1, 44100), buf = await dec.decodeAudioData(data);
        if (inst.startsWith("loops/")) { const kept = Object.keys(this.bank).filter((k) => k.startsWith("loops/") && k !== "loops/" + this.song?.brk && !Object.values(this.song?.mix ?? {}).includes(k.slice(6))); while (kept.length > 6) delete this.bank[kept.shift()]; } // loops are big: keep the last few
        this.bank[inst] = { buf, base: findClick(buf), zones: pack[inst] };
      } finally { delete this.loading[inst]; this.onLoad(); }
    })());
  }
  loadSong(song) { return Promise.all(needs(song).map((i) => this.load(i))); }

  setSong(song) { if (this.song && this.song.bpm !== song.bpm && this.loop?.bars) this.stale = true; this.song = song; this.#cache.clear(); if (this.ctx) this.apply(); this.#remaster(song); }
  apply() { applyMix(this.ctx, this.g, this.song, this.ctx.currentTime, 0.03); }
  /* ---------- mastering ---------- */
  // Listens to two chords of the beat with every player at its normal level, then sets tone and loudness for it.
  // Your own mutes, faders and effects are left out on purpose: the master must not fight what you choose.
  #masters = new Map(); #latest = null;
  master(song) {
    const base = newSong({ seed: 1, style: song.style }), s = { ...structuredClone(song), mute: {}, solo: {}, loops: {}, ctl: {}, fx: base.fx, form: "loop", drops: false };
    for (const t of TRACKS) Object.assign(s.tracks[t], { vol: base.tracks[t].vol, on: song.only ? t === "drums" || t === "bass" || song.tracks[t].on : t !== "pad" || song.tracks.pad.on, solo: false });
    const key = JSON.stringify([s.style, s.brk, s.mix, s.modern, s.only, s.parts, s.layer, s.groove, s.brk ? 0 : s.seeds, TRACKS.map((t) => [s.tracks[t].inst, s.tracks[t].on])]); // drawing steps or changing speed must not move the loudness
    if (this.#masters.size > 40) this.#masters.clear();
    if (!this.#masters.has(key)) { const job = this.#measure(s); this.#masters.set(key, job); job.catch(() => this.#masters.delete(key)); }
    return this.#masters.get(key);
  }
  async #measure(s) {
    const raw = await this.render(s, s.rate === 2 ? 4 : 2, { raw: true }), { bands } = listen(raw), off = bands.map((b, i) => BALANCE[i] - b), mid = [...off].sort((a, b) => a - b)[3];
    const m = { eq: off.map((d) => clamp((d - mid) * 0.5, -3, 4)), gain: PLAIN.gain };
    // The limiter pushes back, so turn it up, listen again, and correct.
    for (let i = 0; i < 3; i++) { const ctx = new OfflineAudioContext(2, raw.length, raw.sampleRate), src = ctx.createBufferSource(), c = masterChain(ctx, m), out = ctx.createGain(); out.gain.value = 0.86; src.buffer = raw; src.connect(c.in); c.out.connect(out).connect(ctx.destination); src.start(); m.gain = clamp(m.gain + LOUD - listen(await ctx.startRendering()).loud, -6, 11); }
    return m;
  }
  async #remaster(song) {
    this.#latest = song; await new Promise((ok) => setTimeout(ok, 60)); // many taps in a row are measured once
    if (this.#latest !== song || !needs(song).every((i) => i === "sub" || i === "eight" || this.bank[i])) return;
    try { const m = await this.master(song); if (this.#latest === song) { this.tuned = m; if (this.ctx) this.g.master.set(m, this.ctx.currentTime, 0.12); } } catch (e) { console.warn("master", e); }
  }
  /* ---------- a loop or a whole beat the artist brings ---------- */
  // bars 0 means a full track that plays straight through; otherwise it is fitted to that many bars.
  async setLoop(file) { await this.wake(); this.dropLoop(); this.loop = { ...tidyLoop(this.ctx, await this.ctx.decodeAudioData(await file.arrayBuffer())), bars: 0, vol: 80, name: file.name }; return this.loop; }
  // Hands the song, or a piece of it, to the splitter in its own thread. Nothing leaves the device.
  split({ how, from = 0, secs = Infinity, onProgress }) {
    const l = this.loop, sr = 44100; let worker, stop;
    const run = (async () => {
      const a = Math.min(from, Math.max(0, l.dur - 1)), len = Math.min(secs, l.dur - a), off = new OfflineAudioContext(2, Math.ceil(len * sr), sr), src = off.createBufferSource(); src.buffer = l.buf; src.connect(off.destination); src.start(0, a, len);
      const b = await off.startRendering(), L = b.getChannelData(0).slice(), R = b.getChannelData(1).slice();
      const parts = await new Promise((ok, no) => {
        stop = () => no(Object.assign(new Error("Stopped."), { code: "stopped" })); worker = new Worker(new URL("./split/worker.js", import.meta.url), { type: "module" });
        worker.onerror = () => no(new Error("The splitter could not start in this browser. Try Chrome or Edge on a computer.")); worker.onmessage = ({ data }) => (data.type === "done" ? ok(data.parts) : data.type === "fail" ? no(new Error(data.message)) : onProgress?.(data.type, data.p)); worker.postMessage({ L, R, how }, [L.buffer, R.buffer]);
      });
      if (this.loop !== l) throw Object.assign(new Error("Stopped."), { code: "stopped" });
      const list = ["vocals", "drums", "bass", "other"].map((k) => { const x = this.ctx.createBuffer(2, b.length, sr); parts[k].forEach((c, i) => x.copyToChannel(c, i)); return ["s-" + k, x]; }), whole = len === l.dur;
      this.dropLoop(); this.loop = { ...l, buf: whole ? l.buf : b, dur: b.length / sr, bars: whole ? l.bars : 0, parts: list }; if (this.playing) this.queued = 0; return this.loop;
    })().finally(() => worker?.terminate());
    return { done: run, stop: () => stop?.() };
  }
  dropLoop() { this.loopVoice?.kill(this.ctx.currentTime, 0.02); this.loopVoice = null; }
  // Runs on every beat, and acts only when something moved the beat: a short crossfade puts the loop back in the right place.
  #loopAt(t) {
    const l = this.loop; if (!l || this.bar < this.first) return;
    if (this.loopVoice && !this.stale) return; // the audio thread repeats it by itself, so a busy page cannot make it stumble
    this.loopVoice?.kill(t); this.stale = false;
    const v = playLoop(this.ctx, this.g, l, this.bar + this.step / 16, t, this.song.bpm, !this.loopVoice);
    this.loopVoice = v; this.live.add(v); v.onend = () => { this.live.delete(v); if (this.loopVoice === v) this.loopVoice = null; };
  }
  #events(bar) {
    if (!this.#cache.has(bar)) { if (this.#cache.size > 12) this.#cache.clear(); this.#cache.set(bar, renderBar(this.song, bar)); }
    return this.#cache.get(bar);
  }

  async play(from = 0) {
    const run = (this.run = (this.run ?? 0) + 1);
    await this.wake(); if (run !== this.run) return;
    this.bar = this.countIn ? from - 1 : from; this.first = from; this.step = 0; this.queued = null; this.stale = false; this.marks = [];
    this.next = this.ctx.currentTime + 0.06; this.playing = true; for (const p of [this.g.bassRoom.gain, ...this.g.duckers.map((d) => d.gain)]) { p.cancelScheduledValues(this.ctx.currentTime); p.setValueAtTime(1, this.ctx.currentTime); }
    this.g.vinylOn.gain.setTargetAtTime(1, this.ctx.currentTime, 0.1);
    this.#tick(); this.#startTimer(); this.onState();
  }
  stop() {
    this.run = (this.run ?? 0) + 1; if (!this.playing) return;
    this.playing = false; this.#timer?.stop(); this.#timer = null;
    const t = this.ctx.currentTime;
    for (const v of this.live) v.kill(t, 0.05); this.runner?.kill(t, 0.05); this.loopVoice = null;
    this.live.clear(); this.voices = {}; this.marks = [];
    this.g.vinylOn.gain.setTargetAtTime(0, t, 0.1); this.onState();
  }
  // A new beat takes over at the very next step: the old notes let go exactly there, so nothing overlaps and nothing goes silent.
  fromTop() { for (const v of this.live) v.kill(this.next, 0.012); this.runner?.cut(); this.bar = this.region?.from ?? 0; this.step = 0; this.first = Math.min(this.first, this.bar); this.stale = true; }
  // Moves happen on the next bar line, so the groove never trips.
  jump(bar) { this.queued = bar; }
  setRegion(r) { this.region = r; }
  live = new Set();
  // A worker keeps ticking when the tab is in the background; page timers do not.
  #startTimer() {
    this.#timer?.stop();
    const tick = () => this.#tick();
    try {
      const url = URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),25)"], { type: "text/javascript" })), w = new Worker(url);
      w.onmessage = tick; let id = null; w.onerror = () => { id ??= setInterval(tick, 25); };
      this.#timer = { stop() { w.terminate(); clearInterval(id); URL.revokeObjectURL(url); } };
    } catch { const id = setInterval(tick, 25); this.#timer = { stop: () => clearInterval(id) }; }
  }
  #tick() {
    if (!this.playing) return;
    const now = this.ctx.currentTime, ahead = document.hidden ? 1.3 : 0.25;
    if (this.next < now - 0.25) { this.next = now + 0.03; this.stale = true; } // the machine slept: pick up on the spot
    while (this.next < now + ahead) {
      const sd = 15 / this.song.bpm;
      if (this.step % 4 === 0) this.#loopAt(this.next);
      if (this.step % 4 === 0) this.marks.push({ time: this.next, bar: this.bar, beat: this.step / 4, count: this.bar < this.first });
      if (this.step % 4 === 0 && (this.metronome || this.bar < this.first)) click(this.ctx, this.g.out, this.next, this.step === 0);
      if (this.bar >= this.first) (this.runner ??= loopRunner(this.ctx, this.g, this.bank)).step(this.song, this.#events(this.bar).find((e) => e.k === "brk"), this.step, this.next);
      if (this.bar >= this.first) for (const e of this.#events(this.bar)) if (e.s === this.step) this.note(this.#fit(e), this.next + Math.max(-0.02, e.o * sd + e.ms / 1000), sd);
      this.next += sd; if (++this.step === 16) { this.step = 0; this.#nextBar(); }
    }
  }
  // Inside a repeated section, held notes stop at its end rather than pile up on the next pass.
  #fit(e) { const r = this.region, left = r && e.d ? (r.from + r.len - this.bar) * 16 - e.s : Infinity; return e.d > left ? { ...e, d: Math.max(0.5, left) } : e; }
  #nextBar() {
    const was = this.bar++, r = this.region; if (was < this.first && this.queued === null) return;
    if (this.queued !== null) { this.bar = this.queued; this.queued = null; }
    if (r && (this.bar < r.from || this.bar >= r.from + r.len)) this.bar = r.from;
    if (this.bar !== was + 1) { const n = this.loop?.bars; if (!n || (this.bar - was - 1) % n) this.stale = true; this.first = Math.min(this.first, this.bar); }
  }
  // Where the listener is right now, allowing for speaker latency.
  heard() {
    if (!this.playing) return null;
    const t = this.ctx.currentTime - (this.ctx.outputLatency || this.ctx.baseLatency || 0);
    while (this.marks.length > 1 && this.marks[1].time <= t) this.marks.shift();
    const m = this.marks[0]; if (!m || m.time > t) return null;
    return { ...m, frac: Math.min(1, ((t - m.time) * this.song.bpm) / 60) };
  }
  note(e, t, sd) { const v = playNote(this.ctx, this.g, this.bank, this.song, e, Math.max(t, this.ctx.currentTime), sd, this.voices); if (v) { this.live.add(v); v.onend = () => this.live.delete(v); } }
  // How loud one track is right now, 0 to 1, for the meters. Listening costs nothing until somebody looks.
  level(k) {
    if (!this.playing || !this.g) return 0; this.taps ??= {}; const t = (this.taps[k] ??= (() => { const a = this.ctx.createAnalyser(); a.fftSize = 1024; (k === "all" ? this.g.out : this.g.strip[k].pan).connect(a); return { a, d: new Float32Array(1024), v: 0 }; })());
    t.a.getFloatTimeDomainData(t.d); let m = 0; for (const x of t.d) m = Math.max(m, Math.abs(x)); const now = m < 0.001 ? 0 : clamp(1 + (20 * Math.log10(m)) / (k === "all" ? 30 : 36), 0, 1); return (t.v = Math.max(now, t.v - 0.045));
  }
  async audition(notes) {
    await this.wake(); await this.load(this.song.tracks.keys.inst);
    notes.forEach((n, i) => this.note({ t: "keys", n, v: 0.75, d: 8 }, this.ctx.currentTime + 0.01 + i * 0.012, 0.15));
  }
  async hit(lane, v) { await this.wake(); await this.load(kitFor(this.song, lane)); this.note({ t: "drums", k: lane, v, rr: (Math.random() * 99) | 0 }, this.ctx.currentTime, 0.15); }

  /* ---------- export ---------- */
  async render(song, bars, { only = null, raw = false, onProgress } = {}) {
    await this.loadSong(song); const m = only || raw ? null : await this.master(song);
    const sd = 15 / song.bpm, secs = bars * 16 * sd + (raw ? 0 : 2.5 + (song.fx.echo > 20 ? 2 : 0)), rate = raw ? 32000 : 44100, ctx = new OfflineAudioContext(2, Math.ceil(secs * rate), rate), g = buildGraph(ctx, only ? "stem" : raw ? "raw" : "mix"); if (m) g.master.set(m);
    g.out.connect(ctx.destination); applyMix(ctx, g, song, 0, 0);
    g.vinylOn.gain.value = only ? 0 : 1; if (!only) g.vinylOn.gain.setTargetAtTime(0, bars * 16 * sd, 0.4);
    const run = loopRunner(ctx, g, this.bank); if (!only || only === "drums") for (let b = 0; b < bars; b++) { const e = renderBar(song, b).find((x) => x.k === "brk"); for (let s = 0; s < 16; s++) run.step(song, e, s, 0.01 + (b * 16 + s) * sd); } run.kill(0.01 + bars * 16 * sd, 0.01);
    const voices = {}, L = raw ? null : this.loop;
    if (L && (!only || only === "loop")) playLoop(ctx, g, L, 0, 0.01, song.bpm, true, 0.01 + bars * 16 * sd);
    for (let b = 0; b < bars; b++) {
      const evs = renderBar(song, b).sort((a, z) => a.s - z.s);
      for (const e of evs) if (!only || e.t === only || (e.t === "drums" && e.k === "kick")) playNote(ctx, g, this.bank, song, e, Math.max(0, 0.01 + (b * 16 + e.s + e.o) * sd + e.ms / 1000), sd, voices, only && e.t !== only);
    }
    let done = false;
    if (onProgress) (async () => { while (!done) { onProgress(Math.min(1, ctx.currentTime / secs)); await new Promise((r) => setTimeout(r, 120)); } })();
    try { return await ctx.startRendering(); } finally { done = true; }
  }

  /* ---------- recording over the beat ---------- */
  async armMic() {
    await this.wake();
    this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = this.ctx.createMediaStreamSource(this.mic), dest = this.ctx.createMediaStreamDestination(), voice = this.ctx.createGain(), late = this.ctx.createDelay(1), beat = this.ctx.createGain();
    // the voice comes back late (out through the speaker, in through the mic), so the beat waits for it
    late.delayTime.value = Math.min(0.9, (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0) + 0.02); beat.gain.value = 0.75; voice.gain.value = 1.4;
    src.connect(voice).connect(dest); this.g.out.connect(beat).connect(late).connect(dest);
    this.rec = { src, voice, beat, late, dest };
  }
  startRec() {
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(this.rec.dest.stream, type ? { mimeType: type, audioBitsPerSecond: 192000 } : {}), parts = [];
    mr.ondataavailable = (e) => e.data.size && parts.push(e.data);
    this.taping = new Promise((res) => { mr.onstop = () => res(new Blob(parts, { type: mr.mimeType })); }); mr.start(500); this.mr = mr;
  }
  async stopRec() {
    if (this.mr?.state !== "inactive") this.mr?.stop();
    const blob = await this.taping; this.closeMic(); return blob;
  }
  closeMic() {
    this.mic?.getTracks().forEach((t) => t.stop());
    if (this.rec) { this.rec.src.disconnect(); this.rec.voice.disconnect(); try { this.g.out.disconnect(this.rec.beat); } catch {} this.rec.beat.disconnect(); this.rec.late.disconnect(); }
    this.mic = this.rec = this.mr = null;
  }
}

/* ---------- graph ---------- */
// kind: "mix" is what you hear, "stem" is one sound for saving, "raw" is the band before mastering.
function buildGraph(ctx, kind = "mix") {
  const G = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const F = (type, f, q = 0.7, gain = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };
  const g = { track: {}, top: {}, low: {}, send: {}, duckers: [] }, out = G(kind === "stem" ? 0.8 : kind === "raw" ? 1 : 0.86), sum = G();
  // Chords, soloist and layer share a tape stage. Drums and bass go around it, so the low end stays clean.
  const tapeIn = G(), tone = F("lowpass", 16000, 0.5), sat = ctx.createWaveShaper(), satIn = G(1), satOut = G(1), wow = ctx.createDelay(0.1);
  sat.curve = tanh(1); sat.oversample = kind === "raw" ? "none" : "2x"; wow.delayTime.value = 0.004;
  const l1 = ctx.createOscillator(), l2 = ctx.createOscillator(), d1 = G(0), d2 = G(0); l1.frequency.value = 0.55; l2.frequency.value = 5.3;
  l1.connect(d1).connect(wow.delayTime); l2.connect(d2).connect(wow.delayTime); l1.start(); l2.start();
  tapeIn.connect(satIn).connect(sat).connect(satOut).connect(tone).connect(wow).connect(sum);
  // room
  const verb = ctx.createConvolver(), verbIn = F("highpass", 320), verbOut = G(0.2); if (kind !== "raw") verb.buffer = room(ctx); if (kind !== "raw") verbIn.connect(verb).connect(verbOut).connect(sum); // the room is slow to work out and hardly moves the balance
  // dub echo: dotted eighths that bounce left and right, thinner every time round
  const echoIn = F("highpass", 380), eL = ctx.createDelay(2), eR = ctx.createDelay(2), dark = F("lowpass", 3400, 0.4), fb = G(0.46), merge = ctx.createChannelMerger(2), echoOut = G(0), throwIn = G(0.9);
  echoIn.channelCount = 1; echoIn.channelCountMode = "explicit";
  echoIn.connect(eL).connect(dark).connect(eR).connect(fb).connect(eL); dark.connect(merge, 0, 0); eR.connect(merge, 0, 1); merge.connect(echoOut).connect(sum); throwIn.connect(echoIn); echoOut.connect(G(0.25)).connect(verbIn);
  // one strip for each sound: level, dark or bright, left or right, and its own send to the room and the echo
  const roomBase = G(), echoBase = G(), strip = {}; roomBase.connect(verbIn); echoBase.connect(echoIn); throwIn.disconnect(); throwIn.connect(echoBase);
  const mk = (k, dest, after) => { const s = strip[k] = { in: G(), low: F("lowshelf", 95, 0.7), mid: F("peaking", 1500, 0.7), high: F("highshelf", 6500, 0.7), drive: ctx.createWaveShaper(), dark: F("lowshelf", 260, 0.7), bright: F("highshelf", 2800, 0.7), pan: ctx.createStereoPanner ? ctx.createStereoPanner() : G(), room: G(0), echo: G(0) }; s.in.connect(s.low).connect(s.mid).connect(s.high).connect(s.dark).connect(s.bright).connect(s.drive).connect(s.pan).connect(dest); (after ?? s.pan).connect(s.room).connect(verbIn); (after ?? s.pan).connect(s.echo).connect(echoIn); return s; };
  for (const t of TRACKS) {
    const bus = G(), duck = G(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : G(), send = G(SEND[t]);
    if (pan.pan) pan.pan.value = PAN[t];
    const eq = { drums: F("highpass", 30), bass: F("lowpass", 6000, 0.5), keys: F("highpass", 130), lead: F("highpass", 170), pad: F("highpass", 220) }[t];
    g.top[t] = F("highshelf", 1600, 0.6); g.low[t] = F("lowshelf", 110, 0.7); bus.connect(eq).connect(g.top[t]).connect(g.low[t]).connect(duck);
    if (t === "bass") { // steady level, a little weight at 80 Hz, a dip where it would cloud the chords
      const c = ctx.createDynamicsCompressor(), low = F("lowshelf", 95, 0.7, 2), mud = F("peaking", 260, 0.9, -2.5); set(c, -20, 10, 3.5, 0.018, 0.14); duck.connect(c).connect(low).connect(mud).connect(g.bassRoom = G()).connect(pan);
      const grit = ctx.createWaveShaper(); grit.curve = tanh(5); grit.oversample = kind === "raw" ? "none" : "2x"; g.bassRoom.connect(F("highpass", 90, 0.7)).connect(grit).connect(F("highpass", 160, 0.6)).connect(F("lowpass", 2200, 0.5)).connect(G(STUDIO.grit)).connect(pan); // overtones, so the sub line can be followed on a phone
    } else duck.connect(pan);
    if (t === "drums") { // two paths, as on a big desk: the drums as they are, and the same drums crushed hard and tucked underneath for weight
      const p = ctx.createDynamicsCompressor(), q = ctx.createDynamicsCompressor(), shaped = F("highshelf", 5200, 0.7, 2.5); set(p, -12, 10, 2, 0.022, 0.12); set(q, -34, 6, 9, 0.012, 0.09);
      pan.connect(F("peaking", 380, 0.9, -2.5)).connect(shaped).connect(p).connect(sum); shaped.connect(q).connect(F("lowshelf", 90, 0.7, 2)).connect(F("highshelf", 6500, 0.7, 3)).connect(G(STUDIO.crush)).connect(sum);
    } else { pan.connect(t === "bass" ? sum : tapeIn); g.duckers.push(duck); }
    pan.connect(send).connect(roomBase); if (ECHO[t]) { const e = G(ECHO[t]); pan.connect(e).connect(echoBase); }
    g.track[t] = bus; mk(t, bus, pan);
  }
  for (const p in DRUM_PARTS) mk(p, strip.drums.in);
  if (kind !== "raw") { // a live room around the snare and the hats. The kick stays dry and in the middle.
    const live = ctx.createConvolver(), into = F("highpass", 260), back = G(1); live.normalize = false; live.buffer = liveRoom(ctx); into.connect(live).connect(F("lowpass", 9500, 0.5)).connect(back).connect(strip.drums.in); for (const [p, v] of [["snare", 0.3], ["hat", 0.16], ["ghost", 0.3], ["rim", 0.3], ["open", 0.14], ["tom", 0.25], ["perc", 0.25], ["shaker", 0.14]]) { const s = G(v * STUDIO.room); strip[p].pan.connect(s).connect(into); }
  }
  const loopIn = G(0.62), hp = F("highpass", 26), m = kind === "mix" ? masterChain(ctx) : null; for (const k of LOADED) mk(k, loopIn);
  // crackle
  const vin = ctx.createBufferSource(), vinyl = G(0), vinylOn = G(0); vin.buffer = crackle(ctx); vin.loop = true; vin.connect(F("highpass", 90)).connect(vinyl).connect(vinylOn).connect(sum); vin.start();
  sum.connect(hp).connect(m ? m.in : out); m?.out.connect(out);
  loopIn.connect(m ? m.late : sum); // a loaded song is already mastered, so it goes straight to the limiter
  return Object.assign(g, { out, tone, satIn, satOut, d1, d2, verbOut, vinyl, vinylOn, eL, eR, echoOut, throwIn, loopIn, strip, roomBase, echoBase, master: m });
}
/* ---------- mastering ---------- */
// Tone, gentle glue, loudness, then a limiter that catches the peaks. Each beat gets its own settings, see Engine.master.
// In a modern beat the 808 carries the low end, so a heavy kick steps down to let it through.
const KICK = { "kit-modern": 0.58, "kit-rage": 0.5, "kit-drill": 0.72, "kit-memphis": 0.6, "kit-sudan": 0.85, "kit-808": 0.5, "kit-slow": 0.7, "kit-dance": 0.65 };
const STUDIO = { crush: 0.42, grit: 0.16, room: 0.42, duck: 0.5, wide: 0.16 };
const EQ = [["lowshelf", 58, 0.7], ["peaking", 90, 0.9], ["peaking", 195, 0.9], ["peaking", 560, 0.7], ["peaking", 2100, 0.7], ["peaking", 5800, 0.9], ["highshelf", 9500, 0.7]];
const BANDS = [25, 60, 120, 300, 1000, 4000, 9000, 16000], BALANCE = [-7, -5, -9, -6.5, -11.5, -15, -17], LOUD = -9.8, PLAIN = { eq: [0, 0, 0, 0, 0, 0, 0], gain: 2.6 };
const amp = (db) => 10 ** (db / 20), dB = (x) => 10 * Math.log10(x + 1e-12), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function masterChain(ctx, m = PLAIN) {
  const eq = EQ.map(([type, f, q]) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; });
  const glue = ctx.createDynamicsCompressor(), gain = ctx.createGain(), late = ctx.createGain(), lim = ctx.createDynamicsCompressor(), clip = ctx.createWaveShaper();
  set(glue, -12, 12, 1.6, 0.03, 0.2); set(lim, -2.5, 0, 20, 0.002, 0.08); clip.curve = soft(); clip.oversample = ctx instanceof OfflineAudioContext ? "4x" : "2x";
  // Tape: peaks round off a little before the limiter has to catch them. Then the top end opens to the sides, while the low end and the mono sum stay exactly as they were.
  const tape = ctx.createWaveShaper(), pre = ctx.createGain(), post = ctx.createGain(), split = ctx.createChannelSplitter(2), join = ctx.createChannelMerger(2), side = ctx.createGain(), flip = ctx.createGain(), hp = ctx.createBiquadFilter(), hp2 = ctx.createBiquadFilter(), sl = ctx.createGain(), sr = ctx.createGain(), wide = ctx.createGain();
  tape.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1; return Math.tanh(1.25 * x) / 1.25; }); tape.oversample = "2x"; pre.gain.value = 0.5; post.gain.value = 2; flip.gain.value = -1; hp.type = hp2.type = "highpass"; hp.frequency.value = hp2.frequency.value = 900; hp.Q.value = hp2.Q.value = 0.5; sl.gain.value = STUDIO.wide; sr.gain.value = -STUDIO.wide;
  eq.reduce((a, n) => a.connect(n)).connect(glue).connect(gain).connect(pre).connect(tape).connect(post).connect(wide); wide.connect(late);
  wide.connect(split); split.connect(side, 0); split.connect(flip, 1); flip.connect(side); side.connect(hp).connect(hp2); hp2.connect(sl).connect(join, 0, 0); hp2.connect(sr).connect(join, 0, 1); join.connect(late);
  late.connect(lim).connect(clip);
  const c = { in: eq[0], late, out: clip, set(m, t = 0, tau = 0) { const to = (p, v) => (tau ? p.setTargetAtTime(v, t, tau) : (p.value = v)); eq.forEach((n, i) => to(n.gain, m.eq[i])); to(gain.gain, 0.68 * amp(m.gain)); } };
  c.set(m); return c;
}
// Power in every band, and loudness the way the ear weighs it (bass counts less, the voice range counts more).
function listen(buf) {
  const N = 4096, sr = buf.sampleRate, win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), ch = [buf.getChannelData(0), buf.getChannelData(1)], pow = new Float64Array(N / 2), loud = [];
  const K = Float64Array.from({ length: N / 2 }, (_, i) => { const f = (i * sr) / N, hp = f ** 4 / (f ** 2 + 38 ** 2) ** 2, x = (f / 1500) ** 4; return hp * (1 + 2.5 * (x / (1 + x))) * 0.93; });
  const re = new Float32Array(N), im = new Float32Array(N);
  for (let at = 0; at + N <= buf.length; at += N) {
    // two real channels in one transform: left as the real part, right as the imaginary part
    for (let i = 0; i < N; i++) { re[i] = ch[0][at + i] * win[i]; im[i] = ch[1][at + i] * win[i]; }
    fft(re, im); let k = 0;
    for (let i = 1; i < N / 2; i++) { const p = (re[i] ** 2 + im[i] ** 2 + re[N - i] ** 2 + im[N - i] ** 2) / (N * N * 0.375); pow[i] += p; k += p * K[i]; }
    loud.push(k);
  }
  const mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), top = mean(loud.filter((x) => dB(x) > -70)), all = pow.reduce((a, b) => a + b, 0);
  return { loud: dB(mean(loud.filter((x) => x > top / 10))) - 0.69, bands: BANDS.slice(1).map((hi, b) => { let t = 0; for (let i = Math.ceil((BANDS[b] * N) / sr); i < (hi * N) / sr; i++) t += pow[i]; return dB(t / (all || 1)); }) };
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) for (let k = 0, h = len >> 1; k < h; k++) {
    const c = Math.cos((-2 * Math.PI * k) / len), s = Math.sin((-2 * Math.PI * k) / len);
    for (let i = k; i < n; i += len) { const q = i + h, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[i] - x; im[q] = im[i] - y; re[i] += x; im[i] += y; }
  }
}
const set = (c, th, kn, ra, at, re) => { c.threshold.value = th; c.knee.value = kn; c.ratio.value = ra; c.attack.value = at; c.release.value = re; };
function applyMix(ctx, g, song, t, tau) {
  const to = (p, v) => (tau ? p.setTargetAtTime(v, t, tau) : (p.value = v)), x = song.fx, solo = anySolo(song), mix = STYLES[song.style].mix ?? {};
  for (const k of TRACKS) { const tr = song.tracks[k]; to(g.track[k].gain, tr.on && (!solo || tr.solo) ? LEVEL[k] * curve(tr.vol) * (INST_GAIN[tr.inst] ?? 1) * (mix[k] ?? 1) * (song.only ? BARE[k] ?? 1 : 1) * (song.modern ? { drums: 1.3, bass: 1.05 }[k] ?? 1 : 1) : 0); to(g.top[k].gain, TOP[tr.inst] ?? 0); to(g.low[k].gain, LOW[tr.inst] ?? 0); }
  to(g.tone.frequency, Math.min(ctx.sampleRate * 0.49, 900 * 2 ** ((x.tone / 100) * 4.4))); const drive = 0.25 + (x.warmth / 100) ** 1.3 * 2.6; to(g.satIn.gain, drive); to(g.satOut.gain, 1 / drive ** 0.9);
  to(g.d1.gain, (x.wobble / 100) * 0.0018); to(g.d2.gain, (x.wobble / 100) * 0.00007); 
  // Sounds with their own room or echo must be heard even when the shared effect is low, so the return opens and the shared sends shrink to match.
  const any = (c) => Object.keys(g.strip).some((k) => control(song, k, c) > 0), space = (x.space / 100) * 0.9, dub = (x.echo / 100) * 1.1, roomOut = any("room") ? Math.max(0.6, space) : space, dubOut = any("echo") ? Math.max(0.8, dub) : dub;
  to(g.verbOut.gain, roomOut); to(g.roomBase.gain, roomOut ? space / roomOut : 1); to(g.echoOut.gain, dubOut); to(g.echoBase.gain, dubOut ? dub / dubOut : 1);
  for (const k in g.strip) {
    const s = g.strip[k], c = (n) => control(song, k, n), part = k in DRUM_PARTS, post = part ? LEVEL.drums * curve(song.tracks.drums.vol) * (INST_GAIN[song.tracks.drums.inst] ?? 1) : 1;
    to(s.in.gain, (part && k !== "brk" && (song.mute?.[k] || (Object.keys(DRUM_PARTS).some((p) => song.solo?.[p]) && !song.solo?.[k]))) || (LOADED.includes(k) && (song.mute?.[k] || (solo && !song.solo?.[k]))) ? 0 : part || (k !== "loop" && LOADED.includes(k)) ? (curve(c("vol")) / curve(80)) * (song.modern && k === "kick" ? KICK[kitFor(song, "kick")] ?? 0.85 : 1) : 1); to(s.low.gain, c("low") * 0.14); to(s.mid.gain, c("mid") * 0.1); to(s.high.gain, c("high") * 0.14); if (s.driven !== c("drive")) { s.driven = c("drive"); s.drive.oversample = s.driven ? "2x" : "none"; s.drive.curve = s.driven ? driveCurve(s.driven) : null; }
    to(s.dark.gain, -c("tone") * 0.09); to(s.bright.gain, c("tone") * 0.11); if (s.pan.pan) to(s.pan.pan, c("pan") / 100);
    to(s.room.gain, (c("room") / 100) ** 1.5 * 0.9 * post); to(s.echo.gain, (c("echo") / 100) ** 1.5 * 0.9 * post);
  }
  to(g.vinyl.gain, solo || song.mute?.vinyl ? 0 : (x.vinyl / 100) ** 1.5 * 0.14);
  const beat = Math.min(1.9, 45 / song.bpm); to(g.eL.delayTime, beat); to(g.eR.delayTime, beat);
}
// Warm at first, then dirty. The curve is turned down as it bends, so drive adds grit and not just volume.
const driveCurve = (v) => { const k = 1 + (v / 100) ** 1.5 * 14, out = (1 / Math.tanh(k)) * (1 - (v / 100) * 0.45); return Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * k) * out); };
const tanh = (k) => Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(((i / 1024) - 1) * k));
const soft = () => Float32Array.from({ length: 8193 }, (_, i) => { const x = i / 4096 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.86 ? a : 0.86 + 0.07 * Math.tanh((a - 0.86) / 0.07)); });
function noise(seed) { let a = seed; return () => { a = (Math.imul(a, 1664525) + 1013904223) | 0; return a / 2147483648; }; }
function room(ctx) { // a smooth plate: early taps, then a wide tail whose top end fades first
  const sr = ctx.sampleRate, n = Math.floor(sr * 1.9), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), r = noise(11 + c * 97); let hi = 0;
    for (let i = Math.floor(sr * 0.022); i < n; i++) { const t = i / sr, x = r(); hi += (x - hi) * 0.32; d[i] = (hi * 0.8 * Math.exp(-t / 0.5) + (x - hi) * 0.28 * Math.exp(-t / 0.22)) * Math.min(1, (t - 0.022) / 0.02) * 0.62; }
    [0.013, 0.019, 0.027, 0.036].forEach((t, i) => { d[Math.floor((t + c * 0.0023) * sr)] += [0.5, -0.4, 0.32, -0.25][i]; });
  }
  return b;
}
function liveRoom(ctx) { // a wooden studio room: a handful of early walls, gone in a third of a second, different on each side
  const sr = ctx.sampleRate, n = Math.floor(sr * 0.34), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = noise(41 + c * 53); let lp = 0; for (let i = Math.floor(sr * 0.006); i < n; i++) { const t = i / sr; lp += (r() - lp) * (0.75 - t * 1.4); d[i] = lp * 0.055 * Math.exp(-t / 0.075) * Math.min(1, (t - 0.006) / 0.008) * Math.min(1, (0.34 - t) / 0.05); } [0.0071, 0.0113, 0.0167, 0.0229, 0.0311].forEach((t, i) => { d[Math.floor((t + c * 0.0017 * (i % 2 ? 1 : -1)) * sr)] += [0.3, -0.24, 0.2, 0.15, -0.11][i]; }); }
  return b;
}
function crackle(ctx) {
  const sr = ctx.sampleRate, n = sr * 6, b = ctx.createBuffer(2, n, sr), r = noise(5), l = b.getChannelData(0), q = b.getChannelData(1); let h = 0;
  for (let i = 0; i < n; i++) { h += (r() - h) * 0.25; l[i] = h * 0.012; q[i] = h * 0.012; }
  for (let p = 0; p < 210; p++) { const at = Math.floor(((r() + 1) / 2) * (n - 400)), amp = (((r() + 1) / 2) ** 4) * 0.9 + 0.06, pan = r(), len = 12 + Math.floor((r() + 1) * 30); for (let i = 0; i < len * 4; i++) { const s = r() * amp * Math.exp(-i / len); l[at + i] += s * (1 - pan * 0.4); q[at + i] += s * (1 + pan * 0.4); } }
  return b;
}
function findClick(buf) { const d = buf.getChannelData(0), n = Math.min(d.length, Math.floor(buf.sampleRate * 0.2)); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > m * 0.5) return i / buf.sampleRate; return 0; }
function click(ctx, out, t, strong) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = strong ? 1760 : 1175; a.gain.setValueAtTime(0.25, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(a).connect(out); o.start(t); o.stop(t + 0.06); }

const FADE = 0.006;
// MP3 files often carry a sliver of digital silence that makes loops hiccup: trim it. If the end and the start do not meet,
// bend the last few milliseconds until they do, so there is no click where the loop comes round.
function tidyLoop(ctx, b) {
  const sr = b.sampleRate, ch = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), quiet = (i) => ch.every((c) => Math.abs(c[i]) < 2e-4), max = Math.min(Math.floor(sr * 0.06), b.length >> 2);
  let a = 0, z = b.length; while (a < max && quiet(a)) a++;
  if (a >= max || a < sr * 0.008) a = 0; else while (b.length - z < max && quiet(z - 1)) z--;
  const n = z - a, out = ctx.createBuffer(ch.length, n, sr), m = Math.min(n >> 2, Math.round(sr * 0.005));
  ch.forEach((c, i) => { const d = out.getChannelData(i); d.set(c.subarray(a, z)); const gap = d[0] - (2 * d[n - 1] - d[n - 2]); if (Math.abs(gap) > 0.004) for (let k = 0; k < m; k++) d[n - m + k] += gap * ((k + 1) / m) ** 2; });
  return { buf: out, dur: n / sr };
}
function playLoop(ctx, g, l, pos, t, bpm, first, stopAt = Infinity) {
  const part = l.bars ? (pos % l.bars) / l.bars : 0, len = (l.bars * 240) / bpm, at = l.bars ? part * l.dur : ((pos * 240) / bpm) % l.dur, end = stopAt;
  // A split song is four recordings started on the same sample, so they stay locked together.
  const list = (l.parts ?? [["loop", l.buf]]).map(([k, buf]) => {
    const src = ctx.createBufferSource(), amp = ctx.createGain(), env = ctx.createGain(); src.buffer = buf; src.playbackRate.value = l.bars ? l.dur / len : 1; amp.gain.value = curve(l.vol); src.loop = true; src.loopStart = 0; src.loopEnd = l.dur; src.connect(env).connect(amp).connect(g.strip[k].in);
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + (first ? 0.001 : FADE)); if (end < Infinity) { env.gain.setValueAtTime(1, end); env.gain.linearRampToValueAtTime(0, end + FADE); }
    src.start(t, at); if (end < Infinity) src.stop(end + FADE + 0.002); return { src, amp, env };
  });
  const v = { set: (x) => list.forEach(({ amp }) => amp.gain.setTargetAtTime(curve(x), ctx.currentTime, 0.02)), kill(a, f = FADE) {
    a = Math.max(a, ctx.currentTime); if (a >= end) return;
    for (const { env, src } of list) { const p = env.gain; p.cancelScheduledValues(a); p.setValueAtTime(Math.min(1, Math.max(0, (a - t) / FADE)), a); p.linearRampToValueAtTime(0, a + f); try { src.stop(a + f + 0.002); } catch {} } } };
  list[0].src.onended = () => { list.forEach(({ env, amp }) => { env.disconnect(); amp.disconnect(); }); v.onend?.(); }; return v;
}

/* ---------- one note ---------- */
// Real players sound different when they hit harder, not just louder: take the recording that matches.
function strength(zs, v) { const n = zs.at(-1).l; if (!n) return zs; const l = Math.min(n, Math.floor(Math.max(0, (v - 0.3) / 0.7) * (n + 1))); return zs.filter((z) => z.l === l); }
// A real drum loop runs endlessly as three recordings in step: kick, snare and hats. Every sixteenth we only check that it is
// where it should be: a new tempo bends its speed on the spot, and a jump or another loop crosses over in a few milliseconds.
const HEAD = 0.25, TAIL = 0.1; // in the file: a marker, then the three parts one after the other with a little room between them
const loopAt = (b, L, i) => b.base + HEAD + i * ((L.bars * 240) / L.bpm + TAIL);
function loopRunner(ctx, g, bank) {
  let now = null;
  const kill = (at, tc = 0.004) => {
    if (!now) return; const { parts, from } = now; now = null;
    for (const { src, env, on, g } of parts) { if (at < from) { env.disconnect(); continue; } const p = env.gain; p.cancelScheduledValues(at); p.setValueAtTime(on ? g : 0, at); p.linearRampToValueAtTime(0, at + tc); try { src.stop(at + tc + 0.005); } catch {} }
  };
  // The bass steps back for the moment the kick lands, so both stay big and neither blurs the other.
  const makeRoom = (song, step, pos, t) => { const k = loopOf(song, "kick"), at = pos % (k.bars * 16), v = k.all.kick[at]; if (!v || v < 0.3 || song.swap?.kick || song.mute?.kick || !song.tracks.drums.on) return; const p = g.bassRoom.gain, on = t + Math.max(0, (k.ms.kick[at] * k.bpm) / song.bpm / 1000); p.setTargetAtTime(1 - STUDIO.duck * Math.min(1, v + 0.2), on, 0.004); p.setTargetAtTime(1, on + 0.055, 0.05); };
  const open = (song, e, k, step) => !song.swap?.[k] && !(e.gap?.[k] && step >= e.gap[k][0] && step < e.gap[k][1]);
  return { kill, cut() { if (now) now.next = NaN; }, step(song, e, step, t) {
    const ids = LOOP_PARTS.map((k) => (song.mix?.[k] && bank["loops/" + song.mix[k]] ? song.mix[k] : song.brk)); if (!LOOPS[song.brk] || !bank["loops/" + song.brk] || !e || step >= e.d) return kill(t);
    const pos = (e.at ?? e.bar) * 16 + step, id = ids.join(); if (!(e.gap?.kick && step >= e.gap.kick[0] && step < e.gap.kick[1])) makeRoom(song, step, pos, t); // every part runs in its own loop, all of them on the same clock
    if (now && now.id === id && ids.every((x) => (now.next - pos) % (LOOPS[x].bars * 16) === 0)) {
      if (now.bpm !== song.bpm) { now.parts.forEach(({ src }, i) => src.playbackRate.setValueAtTime(song.bpm / LOOPS[ids[i]].bpm, t)); now.bpm = song.bpm; }
      now.parts.forEach((x, i) => { const on = open(song, e, LOOP_PARTS[i], step); if (on === x.on) return; x.env.gain.setValueAtTime(x.on ? x.g : 0, t); x.env.gain.linearRampToValueAtTime(on ? x.g : 0, t + (on ? 0.002 : 0.03)); x.on = on; });
      now.next = pos + 1; return;
    }
    kill(t);
    now = { from: t, id, bpm: song.bpm, next: pos + 1, parts: LOOP_PARTS.map((k, i) => {
      const src = ctx.createBufferSource(), env = ctx.createGain(), L = LOOPS[ids[i]], b = bank["loops/" + ids[i]], len = (L.bars * 240) / L.bpm, total = L.bars * 16, at = loopAt(b, L, i), on = open(song, e, k, step), g1 = 1.5 * lend(bank, song, k);
      src.buffer = b.buf; src.loop = true; src.loopStart = at; src.loopEnd = at + len; src.playbackRate.value = song.bpm / L.bpm; env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(on ? g1 : 0, t + (pos % 16 ? 0.004 : 0.001));
      src.connect(env).connect(g.strip[k].in); src.start(t, at + ((pos % total) / total) * len); src.onended = () => env.disconnect(); return { src, env, on, g: g1 };
    }) };
  } };
}
// How loud one hit really sounds, worked out once per kit. Sounds borrowed from another kit are matched to the one they join or replace.
function hitPower(buf, from, secs) {
  const sr = buf.sampleRate, a = Math.max(0, Math.round(from * sr)), n = Math.min(buf.length, a + Math.round(Math.min(secs, 0.25) * sr)), k = 1 - Math.exp((-2 * Math.PI * 70) / sr); let e = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); let lp = 0, was = 0; for (let i = a; i < n; i++) { lp += (d[i] - lp) * k; const hp = d[i] - lp, y = hp + (hp - was) * 1.2; was = hp; e += y * y; } } return e / buf.numberOfChannels;
}
// A part lent by another loop comes in as loud as the part it stands in for.
function lend(bank, song, k) {
  const id = song.mix?.[k]; if (!id) return 1; const own = { ...song, mix: null }, wantHit = partPower(bank, own, "loop", k), hasHit = partPower(bank, song, "loop", k), want = wholePower(bank, song.brk, k), has = wholePower(bank, id, k);
  if (!wantHit || !hasHit || !has || want < 1e-5) return 1; return Math.max(0.4, Math.min(2.2, (wantHit / hasHit) ** 0.25 * (want / has) ** 0.25)); // half by its best hit, half by how it sounds over the whole loop
}
function wholePower(bank, id, k) {
  const b = bank["loops/" + id], L = LOOPS[id]; if (!b || !L) return 0; b.whole ??= {}; if (b.whole[k] !== undefined) return b.whole[k];
  const d = b.buf.getChannelData(0), from = Math.round(loopAt(b, L, LOOP_PARTS.indexOf(k)) * b.buf.sampleRate), n = Math.round(((L.bars * 240) / L.bpm) * b.buf.sampleRate); let e = 0, m = 0; for (let i = from; i < from + n && i < d.length; i += 3) { e += d[i] * d[i]; m++; } return (b.whole[k] = e / Math.max(1, m));
}
function partPower(bank, song, inst, k) {
  if (inst === "loop") { const L = loopOf(song, k), b = bank["loops/" + (LOOPS[song.mix?.[k]] ? song.mix[k] : song.brk)]; if (!b || !L) return 0; b.power ??= {}; return (b.power[k] ??= hitPower(b.buf, loopAt(b, L, LOOP_PARTS.indexOf(k)) + L.one[k][0], L.one[k][1]) * 2.25); }
  const b = bank[inst]; if (!b?.zones) return 0; b.power ??= {}; if (b.power[k] === undefined) { const all = b.zones.filter((x) => x.k === k), z = all.length ? strength(all, 0.95) : []; b.power[k] = z.length ? z.reduce((s, x) => s + hitPower(b.buf, b.base + x.o, x.d), 0) / z.length : 0; } return b.power[k];
}
function match(bank, song, inst, k) {
  const main = song.tracks.drums.inst, loop = LOOPS[song.brk] && LOOP_PARTS.includes(k); if (inst === main && !loop) return 1;
  const want = loop ? partPower(bank, { ...song, mix: null }, "loop", k) : partPower(bank, song, main, k), has = partPower(bank, song, inst, k); return want && has ? Math.max(0.1, Math.min(6, Math.sqrt(want / has))) : (INST_GAIN[inst] ?? 1) / (INST_GAIN[main] ?? 1);
}
function playNote(ctx, g, bank, song, e, t, sd, voices, silent = false) {
  const first = e.k ? kitFor(song, e.k) : song.tracks[e.t].inst, inst = e.lay ? song.layer[e.k ?? e.t] : first; let bus = g.strip[e.k ? partOf(e.k) : e.t].in;
  if (e.t === "drums" && e.k === "kick" && song.fx.duck) for (const d of g.duckers) { const p = d.gain, depth = 1 - (song.fx.duck / 100) * 0.6; p.setTargetAtTime(depth, t, 0.006); p.setTargetAtTime(1, t + 0.06, 0.09); }
  if (e.k === "kick" && !e.lay && !silent && e.v > 0.3) { const p = g.bassRoom.gain; p.setTargetAtTime(1 - STUDIO.duck * 0.8 * e.v, t, 0.003); p.setTargetAtTime(1, t + 0.05, 0.045); } // the knock first, then the 808 underneath it
  if (silent) return null;
  if (e.k === "brk") return null; // the loop runs by itself, see loopRunner
  if (e.lay) { // the second sound: as loud as the first, whatever recording it comes from
    const even = ctx.createGain(), low = isLow(inst); even.gain.value = e.k ? 0.85 * match(bank, song, inst, e.k) : (e.t === "bass" && !low ? 1.7 : 0.85) * ((INST_GAIN[inst] ?? 1) / (INST_GAIN[song.tracks[e.t].inst] ?? 1)); if (e.k === "kick") { const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 130; hp.Q.value = 0.6; even.gain.value *= 1.7; even.connect(hp).connect(bus); } else even.connect(bus); bus = even; // two kicks: the second gives the knock, the first keeps the low end
    if (e.t === "bass" && !isLow(inst) && isLow(first)) e = { ...e, n: e.n + 12 }; // a bass guitar on top of a sub sits an octave up
  }
  const line = e.t + (e.lay ? "+" : ""), amp = ctx.createGain(), mono = e.t === "bass" || e.t === "lead", len = (e.d ?? 1) * sd * (e.t === "bass" ? control(song, "bass", "len") / 100 : 1), punch = control(song, e.k ? partOf(e.k) : e.t, "punch") / 100;
  let nodes = [], end;
  if (mono && voices[line]) voices[line].kill(t, 0.012);
  if (inst === "sub" || inst === "eight") {
    const f = 440 * 2 ** ((e.n - 69 + control(song, "bass", "tune")) / 12), o = ctx.createOscillator(), o2 = ctx.createOscillator(), h = ctx.createGain(), long = inst === "eight", sh = ctx.createWaveShaper();
    o.frequency.setValueAtTime(f * Math.max(1, (long ? 2.2 : 1.15) + punch * (long ? 1.2 : 1.6)), t); o.frequency.exponentialRampToValueAtTime(f, t + (long ? 0.045 : 0.02)); o2.type = "triangle"; o2.frequency.value = f * 2; h.gain.value = long ? 0.16 : 0.1; sh.curve = tanh(long ? 2.2 : 1.3);
    if (e.slide) { const a = t + Math.min(len * 0.45, 2.2 * sd), b = a + Math.min(len * 0.35, 0.14); for (const [x, m] of [[o, 1], [o2, 2]]) { x.frequency.setValueAtTime(f * m, a); x.frequency.exponentialRampToValueAtTime(f * m * 2 ** (e.slide / 12), b); } }
    o.connect(sh); o2.connect(h).connect(sh); sh.connect(amp); nodes = [o, o2]; end = t + len + 0.12;
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(e.v * 0.6, t + 0.006); amp.gain.setTargetAtTime(e.v * (long ? 0.32 : 0.45), t + 0.02, long ? 0.5 : 0.25); amp.gain.setTargetAtTime(0, t + len, 0.03);
    nodes.forEach((n) => { n.start(t); n.stop(end); }); amp.connect(bus);
  } else {
    let b = bank[inst]; if (!b) return null;
    let z, rate = 1, vol;
    const hit = e.k && !e.lay && song.swap?.[e.k] && !song.parts?.[e.k] && loopOf(song, e.k)?.one[e.k], real = hit && bank["loops/" + (LOOPS[song.mix?.[e.k]] ? song.mix[e.k] : song.brk)]; // the loop's own kick, snare or hat, played where you put it
    if (real) { const i = LOOP_PARTS.indexOf(e.k); z = { o: loopAt(real, loopOf(song, e.k), i) - real.base + hit[0], d: hit[1] }; vol = e.v ** 1.25 * 1.5 * lend(bank, song, e.k); rate = 2 ** (control(song, e.k, "tune") / 12); b = real; }
    else if (e.k) { let zs = b.zones.filter((x) => x.k === e.k); if (!zs.length) return null; zs = strength(zs, e.v); z = zs[(e.rr ?? 0) % zs.length]; vol = e.v ** 1.25 * (e.lay || (!song.parts?.[e.k] && !(LOOPS[song.brk] && LOOP_PARTS.includes(e.k))) ? 1 : match(bank, song, inst, e.k)); rate = 2 ** ((control(song, partOf(e.k), "tune") + (e.p ?? 0)) / 12); }
    else { const n = e.n + (e.t === "bass" ? control(song, "bass", "tune") : 0); z = strength(b.zones, e.v).reduce((a, x) => (Math.abs(x.n - n) < Math.abs(a.n - n) ? x : a)); rate = 2 ** ((n - z.n) / 12); vol = e.v ** 1.3; }
    const src = ctx.createBufferSource(); src.buffer = b.buf; src.playbackRate.value = rate; if (e.slide && e.t === "bass") { const a = t + Math.min(len * 0.45, 2.2 * sd); src.playbackRate.setValueAtTime(rate, a); src.playbackRate.exponentialRampToValueAtTime(rate * 2 ** (e.slide / 12), a + Math.min(len * 0.35, 0.14)); }
    const wind = e.t === "lead" && /sax|trumpet|flute|horns|strings/.test(inst), full = z.d / rate, size = e.k ? control(song, partOf(e.k), "len") / 100 : 1, hold = e.k ? (size < 1 ? Math.max(0.012, full * size ** 1.6) : full) : Math.min(full, len), rel = e.k ? (size < 1 ? 0.012 : 0.02) : wind ? 0.05 : e.t === "pad" ? 0.25 : 0.09;
    end = Math.min(t + full, t + hold + rel * 5);
    const atk = e.t === "pad" ? 0.09 : wind ? 0.012 : punch < 0 ? 0.001 - punch * 0.02 : 0.001; amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(vol * (1 + Math.max(0, punch) * 0.9), t + atk); if (punch > 0) amp.gain.setTargetAtTime(vol, t + 0.012, 0.018); // punch: a harder first moment, or a softer one
    if (e.k && hold < full) amp.gain.setTargetAtTime(0, t + hold, rel);
    if (!e.k && hold < full) amp.gain.setTargetAtTime(0, t + Math.max(hold, atk), rel);
    let tail = src;
    if (!e.k) { const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.3; lp.frequency.value = Math.min(18000, ctx.sampleRate * 0.49, 2600 + 15000 * e.v ** 2); src.connect(lp); tail = lp; }
    tail.connect(amp).connect(bus); if (e.x && song.fx.echo) amp.connect(g.throwIn); src.start(t, b.base + z.o, z.d); src.stop(end + 0.02); nodes = [src];
  }
  const v = { kill(at, tc) { if (at >= end) return; if (at < t) { end = 0; amp.disconnect(); return; } const p = amp.gain; // a note still waiting to start simply never sounds
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at); else p.cancelScheduledValues(at); p.setTargetAtTime(0, at, tc); nodes.forEach((n) => { try { n.stop(at + tc * 6); } catch {} }); } };
  nodes[0].onended = () => { amp.disconnect(); v.onend?.(); };
  if (mono) voices[line] = v;
  if (e.lay) return v;
  if (e.k === "hat" || e.k === "open") { voices.hat?.kill(t, 0.015); voices.hat = e.k === "open" ? v : null; }
  return v;
}

/* ---------- files ---------- */
export function toWav(buf) {
  const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1), a = new ArrayBuffer(44 + n * 4), v = new DataView(a), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, n * 4, true);
  const o = new Int16Array(a, 44); for (let i = 0; i < n; i++) { o[i * 2] = pcm(L[i]); o[i * 2 + 1] = pcm(R[i]); } return new Uint8Array(a);
}
// 24 bits, for work in a studio. skip: seconds cut from the front, so the first beat sits on zero. gain: room left at the top.
export function toWav24(buf, skip = 0, gain = 1) {
  const a0 = Math.round(skip * buf.sampleRate), n = buf.length - Math.round(0.03 * buf.sampleRate), ch = [buf.getChannelData(0), buf.getChannelData(1)], a = new Uint8Array(44 + n * 6), v = new DataView(a.buffer), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); v.setUint32(4, 36 + n * 6, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 6, true); v.setUint16(32, 6, true); v.setUint16(34, 24, true); s(36, "data"); v.setUint32(40, n * 6, true);
  for (let i = 0, o = 44; i < n; i++) for (const c of ch) { const x = Math.round(Math.max(-1, Math.min(1, c[a0 + i] * gain)) * 8388607); a[o++] = x; a[o++] = x >> 8; a[o++] = x >> 16; } return a;
}
const pcm = (x) => Math.max(-1, Math.min(1, x)) * 32767;
export async function toMp3(buf, onProgress) {
  if (!window.lamejs) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "lame.min.js"; s.onload = ok; s.onerror = () => no(Error("The MP3 encoder did not load.")); document.head.append(s); });
  const enc = new window.lamejs.Mp3Encoder(2, buf.sampleRate, 192), n = buf.length, L = Int16Array.from(buf.getChannelData(0), pcm), R = Int16Array.from(buf.getChannelData(1), pcm), out = []; let last = performance.now();
  for (let i = 0; i < n; i += 1152) { const d = enc.encodeBuffer(L.subarray(i, i + 1152), R.subarray(i, i + 1152)); if (d.length) out.push(d); if (performance.now() - last > 14) { onProgress?.(i / n); await new Promise((r) => setTimeout(r)); last = performance.now(); } }
  const e = enc.flush(); if (e.length) out.push(e); return new Blob(out, { type: "audio/mpeg" });
}
let crcT; const crc = (d) => { crcT ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; }); let c = ~0; for (let i = 0; i < d.length; i++) c = crcT[(c ^ d[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function toZip(files) { // stored, not compressed: audio barely shrinks and this is instant
  const parts = [], dir = []; let at = 0;
  for (const [name, data] of files) {
    const n = new TextEncoder().encode(name), h = (sig, extra) => { const b = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const w2 = (x) => { b.setUint16(o, x, true); o += 2; }, w4 = (x) => { b.setUint32(o, x, true); o += 4; }; w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(0); w2(0x5a21); w4(crc(data)); w4(data.length); w4(data.length); w2(n.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(at); } return b.buffer; };
    dir.push(h(0x02014b50, true), n); parts.push(h(0x04034b50, false), n, data); at += 30 + n.length + data.length;
  }
  const size = dir.reduce((a, x) => a + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: "application/zip" });
}
