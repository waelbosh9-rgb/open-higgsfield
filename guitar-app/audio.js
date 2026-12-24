// Sound: a plucked-string synth, a small drum kit and a beat scheduler. No samples to download.
{
let ctx, master, wet, drive, noiseBuf;
const cache = new Map();
const init = () => {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = .62; master.connect(comp); comp.connect(ctx.destination);
    // short generated room
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.1, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random()*2-1) * (1 - i/d.length)**3.5; }
    const conv = ctx.createConvolver(); conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = .16; wet.connect(conv); conv.connect(master);
    // overdrive path for rock tones
    drive = ctx.createGain(); drive.gain.value = 3.2;
    const ws = ctx.createWaveShaper(), curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i/512-1)*3.5); ws.curve = curve;
    const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 3400; const lvl = ctx.createGain(); lvl.gain.value = .22;
    drive.connect(ws); ws.connect(cab); cab.connect(lvl); lvl.connect(master); lvl.connect(wet);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const n = noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random()*2-1;
  }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
};
// Karplus-Strong: a burst of noise in a delay line, averaged each pass. The whole-sample
// period is corrected with the playback rate, so every note is in tune.
const pluckBuf = midi => {
  if (cache.has(midi)) return cache.get(midi);
  const sr = ctx.sampleRate, f = Music.freq(midi), N = Math.max(2, Math.round(sr / f - .5)), len = Math.floor(sr * 3);
  const b = ctx.createBuffer(1, len, sr), y = b.getChannelData(0), decay = Math.min(.9995, .9965 ** (110 / f) );
  let lp = 0; const burst = new Float32Array(N), soft = midi < 52 ? .35 : .5;
  for (let i = 0; i < N; i++) burst[i] = lp += soft * (Math.random()*2-1 - lp);
  const pick = Math.max(1, Math.floor(N * .18));
  for (let i = 0; i < N; i++) y[i] = burst[i] - burst[(i + N - pick) % N];
  for (let i = N; i < len; i++) y[i] = decay * .5 * (y[i-N] + (i-N-1 >= 0 ? y[i-N-1] : 0));
  let max = 0; for (let i = 0; i < len; i++) max = Math.max(max, Math.abs(y[i]));
  for (let i = 0; i < len; i++) y[i] *= .8 / max * Math.min(1, (len - i) / 4000);
  const out = {b, rate: f / (sr / (N + .5))}; cache.set(midi, out); return out;
};
const note = (midi, {at = 0, dur = 2, vol = .5, tech = '', from, tone = 'clean', bus} = {}) => {
  init(); const t = Math.max(at, ctx.currentTime + .002), g = ctx.createGain();
  if (tech === 'x') { noise(t, .035, 900, 'bandpass', vol * .5, bus); return; }
  const {b, rate} = pluckBuf(midi), src = ctx.createBufferSource(); src.buffer = b;
  const R = src.playbackRate; R.setValueAtTime(rate, t);
  if (tech === 'b') { R.setValueAtTime(rate, t + .06); R.linearRampToValueAtTime(rate * 2 ** (2/12), t + .06 + Math.min(.28, dur * .5)); }
  if (tech === 's' && from != null) { R.setValueAtTime(rate * 2 ** ((from - midi)/12), t); R.linearRampToValueAtTime(rate, t + .09); }
  if (tech === 'v') for (let k = 0; k * .045 < dur; k++) R.linearRampToValueAtTime(rate * (1 + .011 * Math.sin(k * 1.5) * Math.min(1, k/5)), t + .1 + k * .045);
  const v = vol * (tech === 'h' || tech === 'p' ? .6 : 1);
  g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + dur); g.gain.exponentialRampToValueAtTime(.001, t + dur + .09);
  src.connect(g); g.connect(bus?.[tone] || (tone === 'drive' ? drive : master)); if (tone !== 'drive') g.connect(bus?.wet || wet);
  src.start(t); src.stop(t + dur + .12);
};
const strum = (ms, {at = 0, up = false, spread = .012, ...o} = {}) => {
  init(); const list = ms.filter(m => m != null); if (up) list.reverse();
  const t = Math.max(at, ctx.currentTime + .002);
  list.forEach((m, i) => note(m, {...o, at: t + i * spread, vol: (o.vol || .5) * .62}));
};
const noise = (t, dur, f, type, vol, bus) => {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f;
  g.gain.setValueAtTime(Math.max(vol, .001), t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl); fl.connect(g); g.connect(bus?.clean || master); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
};
const blip = (t, f0, f1, dur, vol, bus, type = 'sine') => {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .5);
  g.gain.setValueAtTime(Math.max(vol, .001), t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(bus?.clean || master); o.start(t); o.stop(t + dur + .02);
};
const drum = {
  k:(t,v,b) => blip(t, 150, 48, .22, .8*v, b), s:(t,v,b) => { noise(t, .16, 1800, 'highpass', .32*v, b); blip(t, 220, 150, .1, .3*v, b); },
  h:(t,v,b) => noise(t, .045, 8000, 'highpass', .16*v, b), o:(t,v,b) => noise(t, .22, 7500, 'highpass', .14*v, b),
  r:(t,v,b) => { noise(t, .3, 6500, 'highpass', .085*v, b); blip(t, 3200, 3100, .1, .012*v, b, 'square'); },
  c:(t,v,b) => blip(t, 1700, 1650, .035, .22*v, b, 'square'), t:(t,v,b) => blip(t, 1000, 980, .05, .2*v, b, 'square'), T:(t,v,b) => blip(t, 1500, 1480, .06, .28*v, b, 'square')
};
const makeBus = () => {
  init(); const g = ctx.createGain(), w = ctx.createGain(), d = ctx.createGain(); g.connect(master); w.connect(wet); d.connect(drive);
  return {clean:g, wet:w, drive:d, end() { for (const x of [g,w,d]) { x.gain.setTargetAtTime(0, ctx.currentTime, .025); setTimeout(() => x.disconnect(), 300); } }};
};

let current = null;
/* events: [{t: beats, play(time, secondsPerBeat, bus), show()}], sorted. Tempo can change while it runs. */
const start = ({events, beats, bpm, swing = false, loop = true, countIn = 0, onLoop, onEnd}) => {
  stop(); init();
  const warp = t => { if (!swing) return t; const w = Math.floor(t + 1e-6), f = t - w; return w + (f <= .5 ? f * 4/3 : 2/3 + (f - .5) * 2/3); };
  const list = events.map(e => ({...e, t: warp(e.t)})).sort((a, b) => a.t - b.t);
  const me = {bpm, bus: makeBus(), stopped: false}, vis = [];
  let i = 0, base = ctx.currentTime + .12, pos = 0;                 // audio time `base` is beat `pos`
  if (countIn) { for (let c = 0; c < countIn; c++) drum[c ? 't' : 'T'](base + c * 60 / bpm, 1, me.bus); base += countIn * 60 / bpm; }
  const tick = () => {
    if (me.stopped) return;
    const horizon = ctx.currentTime + (document.hidden ? 1.6 : .16);
    for (;;) {
      const e = i < list.length ? list[i] : {t: beats, end: true}, spb = 60 / me.bpm, at = base + (e.t - pos) * spb;
      if (at > horizon) break;
      base = at; pos = e.t;
      if (e.end) {
        if (!loop) { vis.push([at, () => { stop(); onEnd?.(); }]); clearInterval(timer); return; }
        i = 0; pos = 0; onLoop?.(me); continue;
      }
      e.play?.(at, spb, me.bus); if (e.show) vis.push([at, e.show]); i++;
    }
  };
  const draw = () => { if (me.stopped) return; while (vis.length && vis[0][0] <= ctx.currentTime) vis.shift()[1](); requestAnimationFrame(draw); };
  const timer = setInterval(tick, 25); tick(); draw();
  me.stop = () => { me.stopped = true; clearInterval(timer); me.bus.end(); onEnd?.(); onEnd = null; };
  return current = me;
};
const stop = () => { const c = current; current = null; c?.stop(); };

/* Pitch from the microphone, by normalised autocorrelation. */
const detect = (buf, sr) => {
  let e = 0; for (const x of buf) e += x*x; if (Math.sqrt(e / buf.length) < .006) return null;
  const n = buf.length >> 1, lo = Math.floor(sr / 420), hi = Math.min(n - 1, Math.floor(sr / 65)), c = new Float32Array(hi + 2);
  let best = 0;
  for (let L = lo; L <= hi + 1; L++) { let a = 0, p = 0, q = 0; for (let i = 0; i < n; i++) { a += buf[i]*buf[i+L]; p += buf[i]**2; q += buf[i+L]**2; } c[L] = a / Math.sqrt(p*q + 1e-12); if (L <= hi && c[L] > best) best = c[L]; }
  if (best < .85) return null;
  for (let L = lo + 1; L <= hi; L++) if (c[L] > best * .93 && c[L] >= c[L-1] && c[L] >= c[L+1]) {
    const d = c[L-1] - 2*c[L] + c[L+1]; return sr / (L + (d ? .5 * (c[L-1] - c[L+1]) / d : 0));
  }
  return null;
};
globalThis.Sound = {init, note, strum, drum, start, stop, detect, get ctx() { return ctx; }, get playing() { return current; }};
}
