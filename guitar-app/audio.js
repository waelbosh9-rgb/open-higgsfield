// Sound: recorded guitars, basses and piano (sound-*.js), a small brushed kit, Arabic drums and a beat scheduler.
// The oud is made from the recorded nylon strings: two strings per note, a hair apart in tuning and time, through a rounder body.
{
let ctx, master, wet, drive, noiseBuf, voice = 'jazz', level = .8;
const cache = new Map();
const init = () => {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 24; comp.ratio.value = 3; comp.attack.value = .012; comp.release.value = .22;
    master = ctx.createGain(); master.gain.value = level; master.connect(comp); comp.connect(ctx.destination);
    // a small wooden club: a soft tail that loses its top end as it fades
    const n = Math.floor(ctx.sampleRate * 1.9), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const p = i / n; y += (.42 - .36 * p) * ((Math.random()*2-1) - y); d[i] = y * Math.exp(-5.2 * p) * Math.min(1, i / 300); } }
    const conv = ctx.createConvolver(); conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = .3; wet.connect(conv); conv.connect(master);
    // warm valve amp for the rock lessons
    drive = ctx.createGain(); drive.gain.value = 2.4;
    const ws = ctx.createWaveShaper(), curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i/512-1)*2.6); ws.curve = curve; ws.oversample = '2x';
    const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 2300; const lvl = ctx.createGain(); lvl.gain.value = .26;
    drive.connect(ws); ws.connect(cab); cab.connect(lvl); lvl.connect(master); lvl.connect(wet);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const nz = noiseBuf.getChannelData(0); for (let i = 0; i < nz.length; i++) nz[i] = Math.random()*2-1;
  }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
};
/* Recorded notes. Each bank is a script, so the app also works straight from a folder. */
const sets = {}, ready = {}, FILES = {nylon:1, jazz:1, bass:1, ebass:1, piano:1};
const load = v => ready[v] ||= !(v in FILES) ? Promise.resolve(false) : new Promise(ok => {
  const el = document.createElement('script'), fail = () => ok(false); el.src = `sound-${v}.js`; el.onerror = fail;
  el.onload = async () => { try {
    const oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100);
    sets[v] = (await Promise.all(Object.entries(BANK[v]).map(async ([m, [cents, b64]]) => {
      const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
      const buf = await new Promise((a, b) => oc.decodeAudioData(u.buffer, a, b)), d = buf.getChannelData(0); let k = 0; while (k < 9000 && Math.abs(d[k]) < .012) k++;
      return {m: +m, cents, buf, off: Math.max(0, k / buf.sampleRate - .003)};   // skip the silence that mp3 adds in front
    }))).sort((a, b) => a.m - b.m); delete BANK[v]; ok(true); } catch { fail(); } };
  document.head.append(el);
});
const tried = {};   // banks that finished loading, well or not
const bank = v => v === 'oud' ? 'nylon' : v;
const nearest = (v, midi) => sets[v]?.reduce((a, b) => Math.abs(b.m - midi) < Math.abs(a.m - midi) ? b : a);
const setVoice = v => { voice = v; return Promise.all([load(bank(v)), v === 'oud' ? 0 : load('bass')]); };
const setLevel = x => { level = x; if (master) master.gain.setTargetAtTime(x, ctx.currentTime, .03); };
// Only if a recording cannot be loaded: a plucked string, computed.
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
const note = (midi, {at = 0, dur = 2, vol = .5, tech = '', from, tone = 'clean', bus, as = voice, body} = {}) => {
  init(); if (as === 'oud') return oud(midi, {at, dur, vol, tech, from, bus}); if (!sets[as] && !tried[as]) { load(as).then(() => { tried[as] = 1; }); if (!at) load(as).then(() => note(midi, {dur, vol, tech, from, tone, bus, as})); return; }
  const t = Math.max(at, ctx.currentTime + .002), g = ctx.createGain();
  if (tech === 'x') { noise(t, .035, 900, 'bandpass', vol * .5, bus); return; }
  const rec = nearest(as, midi), syn = rec ? null : pluckBuf(midi), rate = rec ? 2 ** ((midi - rec.m) / 12 - rec.cents / 1200) : syn.rate, src = ctx.createBufferSource(); src.buffer = rec ? rec.buf : syn.b;
  const R = src.playbackRate; R.setValueAtTime(rate, t);
  if (tech === 'b') { R.setValueAtTime(rate, t + .06); R.linearRampToValueAtTime(rate * 2 ** (2/12), t + .06 + Math.min(.28, dur * .5)); }
  if (tech === 's' && from != null) { R.setValueAtTime(rate * 2 ** ((from - midi)/12), t); R.linearRampToValueAtTime(rate, t + .09); }
  if (tech === 'v') for (let k = 0; k * .045 < dur; k++) R.linearRampToValueAtTime(rate * (1 + .011 * Math.sin(k * 1.5) * Math.min(1, k/5)), t + .1 + k * .045);
  const v = vol * (tech === 'h' || tech === 'p' ? .6 : 1);
  g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + dur, .07);
  if (body) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(v * .12, t + .02, .75); g.gain.setTargetAtTime(0, t + dur, .07); src.connect(body); body.out.connect(g); } else src.connect(g);
  g.connect(bus?.[tone] || (tone === 'drive' ? drive : master)); if (tone !== 'drive') g.connect(bus?.wet || wet);
  src.start(t, rec ? rec.off : 0); src.stop(t + dur + .5);
};
const oud = (midi, o) => {
  if (!sets.nylon && !tried.nylon) { load('nylon').then(() => { tried.nylon = 1; if (!o.at) oud(midi, o); }); return; }
  const t = Math.max(o.at, ctx.currentTime + .002);
  const one = (t, dur, vol, tech) => {
    const hp = ctx.createBiquadFilter(), pk = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70; pk.type = 'peaking'; pk.frequency.value = 290; pk.Q.value = .9; pk.gain.value = 5; lp.type = 'lowpass'; lp.frequency.value = 3600; hp.connect(pk); pk.connect(lp); hp.out = lp;
    if (vol > .1) noise(t, .018, 1900, 'bandpass', vol * .09, o.bus);   // the plectrum
    note(midi - .025, {at: t, dur, vol: vol * .62, tech, from: o.from, bus: o.bus, as: 'nylon', body: hp}); note(midi + .025, {at: t + .007, dur, vol: vol * .55, tech, from: o.from, bus: o.bus, as: 'nylon', body: hp});
  };
  if (o.tech !== 't') return one(t, o.dur, o.vol, o.tech);
  const n = Math.max(2, Math.round(o.dur / .085)); for (let i = 0; i < n; i++) one(t + i * o.dur / n, o.dur / n * 1.3, o.vol * (i % 2 ? .5 : .68), '');
};
const strum = (ms, {at = 0, up = false, spread = .02, ...o} = {}) => {
  init(); const list = ms.filter(m => m != null); if (up) list.reverse();
  const t = Math.max(at, ctx.currentTime + .002);
  list.forEach((m, i) => note(m, {...o, at: t + i * spread, vol: (o.vol || .5) * (.5 + .08 * Math.random())}));
};
const noise = (t, dur, f, type, vol, bus) => {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(Math.max(vol, .001), t + Math.min(.012, dur / 4)); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(fl); fl.connect(g); g.connect(bus?.clean || master); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
};
const blip = (t, f0, f1, dur, vol, bus, type = 'sine') => {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .5);
  g.gain.setValueAtTime(Math.max(vol, .001), t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(bus?.clean || master); o.start(t); o.stop(t + dur + .02);
};
const drum = { // felt kick, brushed snare, dark cymbals, wooden click
  k:(t,v,b) => blip(t, 105, 46, .24, .55*v, b), s:(t,v,b) => { noise(t, .2, 2600, 'bandpass', .3*v, b); blip(t, 190, 150, .07, .08*v, b); },
  h:(t,v,b) => noise(t, .05, 6500, 'bandpass', .13*v, b), o:(t,v,b) => noise(t, .24, 6000, 'bandpass', .11*v, b),
  r:(t,v,b) => { noise(t, .38, 5200, 'bandpass', .1*v, b); blip(t, 2350, 2340, .16, .008*v, b); },
  c:(t,v,b) => blip(t, 1150, 1100, .05, .13*v, b), t:(t,v,b) => blip(t, 780, 740, .06, .2*v, b), T:(t,v,b) => blip(t, 1170, 1110, .07, .28*v, b)
};
Object.assign(drum, { // goblet drum: dum in the middle, tak at the edge, a light tak
  D:(t,v,b) => { blip(t, 150, 78, .34, .5*v, b); noise(t, .03, 500, 'lowpass', .2*v, b); }, K:(t,v,b) => { noise(t, .06, 3100, 'bandpass', .3*v, b); blip(t, 560, 500, .07, .12*v, b); }, l:(t,v,b) => noise(t, .035, 3600, 'bandpass', .13*v, b)
});
const makeBus = () => {
  init(); const g = ctx.createGain(), w = ctx.createGain(), d = ctx.createGain(); g.connect(master); w.connect(wet); d.connect(drive);
  return {clean:g, wet:w, drive:d, end() { for (const x of [g,w,d]) { x.gain.setTargetAtTime(0, ctx.currentTime, .025); setTimeout(() => x.disconnect(), 300); } }};
};

let current = null;
/* events: [{t: beats, play(time, secondsPerBeat, bus), show()}], sorted. Tempo can change while it runs. */
const start = ({events, beats, bpm, swing = false, loop = true, countIn = 0, need: also = ['bass'], onLoop, onEnd}) => {
  stop(); init();
  const warp = t => { if (!swing) return t; const w = Math.floor(t + 1e-6), f = t - w; return w + (f <= .5 ? f * 4/3 : 2/3 + (f - .5) * 2/3); };
  const list = events.map(e => ({...e, t: warp(e.t)})).sort((a, b) => a.t - b.t);
  const me = {bpm, bus: makeBus(), stopped: false}, vis = [];
  let i = 0, base = ctx.currentTime + .12, pos = 0;                 // audio time `base` is beat `pos`
  const begin = () => { if (me.stopped) return; base = ctx.currentTime + .12;
  if (countIn) { for (let c = 0; c < countIn; c++) drum[c ? 't' : 'T'](base + c * 60 / bpm, 1, me.bus); base += countIn * 60 / bpm; }
  timer = setInterval(tick, 25); tick(); draw(); };
  const tick = () => {
    if (me.stopped) return;
    const horizon = ctx.currentTime + (document.hidden ? 1.6 : .16);
    for (;;) {
      const e = i < list.length ? list[i] : {t: beats, end: true}, spb = 60 / me.bpm, at = base + (e.t - pos) * spb;
      if (at > horizon) break;
      base = at; pos = e.t;
      if (e.end) {
        if (!loop) { vis.push([at, () => { stop(); onEnd?.(); }]); clearInterval(timer); return; }
        i = 0; pos = 0; me.round = (me.round || 0) + 1; onLoop?.(me); continue;
      }
      e.play?.(at, spb, me.bus); if (e.show) vis.push([at, e.show]); i++;
    }
  };
  const draw = () => { if (me.stopped) return; while (vis.length && vis[0][0] <= ctx.currentTime) vis.shift()[1](); requestAnimationFrame(draw); };
  let timer; const need = [...new Set([voice, ...(voice === 'oud' && also[0] === 'bass' && also.length === 1 ? [] : also)].map(bank))].filter(v => !sets[v] && !tried[v]).map(v => load(v).then(() => { tried[v] = 1; }));
  if (need.length) Promise.all(need).then(begin); else setTimeout(begin);
  me.stop = () => { me.stopped = true; clearInterval(timer); me.bus.end(); onEnd?.(); onEnd = null; };
  return current = me;
};
const stop = () => { const c = current; current = null; c?.stop(); };

/* Pitch from the microphone, by normalised autocorrelation. */
const detect = (buf, sr, low = 65, high = 420) => {
  let e = 0; for (const x of buf) e += x*x; if (Math.sqrt(e / buf.length) < .006) return null;
  const n = buf.length >> 1, lo = Math.floor(sr / high), hi = Math.min(n - 1, Math.floor(sr / low)), c = new Float32Array(hi + 2);
  let best = 0;
  for (let L = lo; L <= hi + 1; L++) { let a = 0, p = 0, q = 0; for (let i = 0; i < n; i++) { a += buf[i]*buf[i+L]; p += buf[i]**2; q += buf[i+L]**2; } c[L] = a / Math.sqrt(p*q + 1e-12); if (L <= hi && c[L] > best) best = c[L]; }
  if (best < .85) return null;
  for (let L = lo + 1; L <= hi; L++) if (c[L] > best * .93 && c[L] >= c[L-1] && c[L] >= c[L+1]) {
    const d = c[L-1] - 2*c[L] + c[L+1]; return sr / (L + (d ? .5 * (c[L-1] - c[L+1]) / d : 0));
  }
  return null;
};
globalThis.Sound = {init, note, strum, drum, load, start, stop, detect, setVoice, setLevel, ready, get ctx() { return ctx; }, get playing() { return current; }};
}
