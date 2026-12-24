{
const M = Music, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const view = $('#view'), KEY = 'fretwise-v1';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const say = t => { $('#say').textContent = t; };
const S = {done:{}, step:{}, whole:false, lefty:false, jam:{id:'blues', key:'A', bpm:0, mix:{drums:true, bass:true, chords:true}, scale:''}, chord:{root:'C', q:''}, sc:{root:'A', id:'minpent', deg:true}, met:{bpm:80, n:4, sub:1}, best:{ear:0, neck:0}};
const merge = o => { if (!o) return; for (const k in S) if (o[k] !== undefined) S[k] = typeof S[k] === 'object' ? {...S[k], ...o[k]} : o[k]; if (!Jam.JAMS[S.jam.id]) S.jam.id = 'blues'; if (!M.SCALES[S.sc.id]) S.sc.id = 'minpent'; };
try { merge(JSON.parse(localStorage.getItem(KEY))); } catch {}
let mine = null; // the viewer's private collection, when signed in
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const isDone = id => !!S.done[id]?.on;
const setDone = (id, on) => { S.done[id] = {on, at: Date.now()}; save(); mine?.doc(id).set(S.done[id]).catch(() => {}); };
const nextLesson = () => LESSONS.find(l => !isDone(l.id));

/* ---------- drawings ---------- */
const INLAY = [3,5,7,9,12,15];
// A horizontal neck, thin string on top like tab. dots: [{s, f, label, cls}]
const neck = (host, {lo = 0, hi = 12, dots = [], onTap}) => {
  const W = 1240, open = lo <= 1, x0 = open ? 62 : 10, top = 26, gap = 38, H = top*2 + gap*5 + 30, n = hi - (open ? 0 : lo - 1), first = open ? 0 : lo - 1;
  const k = 2 ** (-1/22), sum = (1 - k**n) / (1 - k), unit = (W - x0 - 14) / sum, fx = i => x0 + unit * (1 - k**i) / (1 - k);
  const X = x => S.lefty ? W - x : x, sy = s => top + (5 - s) * gap, cx = f => f === 0 ? X(x0 - 30) : X((fx(f - first - 1) + fx(f - first)) / 2);
  const bot = top + gap*5 + 22;
  let h = `<rect width="${W}" height="${bot}" y="0" fill="url(#rw)"/><g opacity=".22" stroke="#1c0c08" stroke-width="1.5" fill="none">${[18,63,97,141,188,214].map((y, i) => `<path d="M0 ${y}C${300+i*40} ${y-9} ${700-i*30} ${y+11} ${W} ${y-3}"/>`).join('')}</g>`;
  for (const f of INLAY) if (f > first && f <= hi) h += (f === 12 ? [sy(1)-gap/2, sy(3)-gap/2] : [sy(2)-gap/2]).map(y => `<circle cx="${cx(f)}" cy="${y}" r="10" fill="#e9e6dc" opacity=".85"/>`).join('');
  for (let i = open ? 1 : 0; i <= n; i++) { const x = X(fx(i)); h += `<rect x="${x-3}" width="6" height="${bot}" fill="#b9bec4"/><rect x="${x-2}" width="2" height="${bot}" fill="#f4f6f8"/>`; }
  if (open) h += `<rect x="${X(x0)-6}" width="12" height="${bot}" fill="#f3efe2"/>`;
  for (let s = 0; s < 6; s++) { const w = [6,5,4,3,2.2,1.8][s]; h += `<rect x="0" y="${sy(s)-w/2+2.5}" width="${W}" height="${w}" fill="#00000059"/><rect x="0" y="${sy(s)-w/2}" width="${W}" height="${w}" fill="${s < 3 ? '#cfae7a' : '#dfe4e8'}"/><rect x="0" y="${sy(s)-w/2}" width="${W}" height="${w/3}" fill="#ffffff80"/>`; }
  for (let f = Math.max(1, first + 1); f <= hi; f++) if (INLAY.includes(f) || f === first + 1) h += `<text x="${cx(f)}" y="${bot+15}" fill="var(--nk,currentColor)">${f}</text>`;
  h += `<g class="dots"></g>`;
  if (onTap) for (let s = 0; s < 6; s++) for (let f = open ? 0 : lo; f <= hi; f++) { const a = f ? fx(f-first-1) : 0, b = f ? fx(f-first) : x0; h += `<rect class="tap" data-s="${s}" data-f="${f}" x="${S.lefty ? W-b : a}" y="${sy(s)-gap/2}" width="${b-a}" height="${gap}"/>`; }
  host.classList.add('neck');
  host.innerHTML = `<svg viewBox="0 0 ${W} ${bot+30}" role="img" aria-label="Guitar neck, frets ${lo} to ${hi}"><defs><linearGradient id="rw" x2="0" y2="1"><stop stop-color="#6b3a2a"/><stop offset="1" stop-color="#46231a"/></linearGradient></defs>${h}</svg>`;
  const g = $('.dots', host), set = ds => { g.innerHTML = ds.filter(d => d.f >= (open ? 0 : lo) && d.f <= hi).map(d => `<circle class="dot ${d.cls || ''}" cx="${cx(d.f)}" cy="${sy(d.s)}" r="16"/><text x="${cx(d.f)}" y="${sy(d.s)}">${d.label ?? ''}</text>`).join(''); };
  set(dots);
  if (S.lefty) host.scrollLeft = 9999;
  if (onTap) host.onclick = e => { const t = e.target.closest('.tap'); if (t) onTap(+t.dataset.s, +t.dataset.f); };
  return {set};
};
const pluck = (s, f) => Sound.note(M.TUNE[s] + f, {dur: 1.8, vol: .6});
const scaleDots = (root, id, lo, hi, {tones, chord, degrees = true} = {}) => {
  const r = M.pc(root), out = [];
  for (let s = 0; s < 6; s++) for (let f = lo; f <= hi; f++) {
    const p = M.mod(M.TUNE[s] + f), d = M.mod(p - r), inS = M.SCALES[id].i.includes(d), tone = tones?.includes(p);
    if (inS || tone) out.push({s, f, label: degrees ? M.DEG[d] : tone && chord ? M.spell(chord, p - M.pc(chord), false) : M.spell(root, d), cls: tones ? (p === tones[0] ? 'root' : tone ? 'tone' : '') : d === 0 ? 'root' : ''});
  }
  return out;
};
const chordBox = (v, upto = 9, now) => {
  const fr = v.frets.filter(f => f), max = Math.max(...fr), base = max <= 4 ? 1 : Math.min(...fr), W = 130, x = i => { const p = 27 + i*17; return S.lefty ? W + 6 - p : p; }, y = f => 30 + (f - base) * 22 + 11;
  let h = '';
  for (let i = 0; i < 6; i++) h += `<line x1="${x(i)}" x2="${x(i)}" y1="30" y2="140"/>`;
  for (let i = 0; i <= 5; i++) h += `<line x1="${x(0)}" x2="${x(5)}" y1="${30+i*22}" y2="${30+i*22}" stroke-width="${i === 0 && base === 1 ? 5 : 1}"/>`;
  if (base > 1) h += `<text x="${S.lefty ? 122 : 11}" y="${y(base)}">${base}</text>`;
  const byF = {}; v.frets.forEach((f, s) => { if (f && v.fingers[s] <= upto) (byF[v.fingers[s]] ||= []).push(s); });
  for (const g in byF) { const a = byF[g]; if (a.length > 1) h += `<line x1="${x(a[0])}" x2="${x(a.at(-1))}" y1="${y(v.frets[a[0]])}" y2="${y(v.frets[a[0]])}" stroke-width="13" stroke-linecap="round"/>`; }
  v.frets.forEach((f, s) => { h += f === null ? `<text x="${x(s)}" y="16">×</text>` : f === 0 ? `<circle cx="${x(s)}" cy="17" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/>` : v.fingers[s] > upto ? '' : `<circle class="f${v.fingers[s] === now ? ' now' : ''}" cx="${x(s)}" cy="${y(f)}" r="8"/><text class="fn" x="${x(s)}" y="${y(f)}">${v.fingers[s]}</text>`; });
  return `<svg viewBox="0 0 ${W+4} 146" aria-hidden="true">${h}</svg>`;
};
const FORM = {open:'open position', E:'root on string 6', J:'jazz grip, root on 6', S6:'shell, root on 6', A:'root on string 5', S5:'shell, root on 5', mini:'thin strings only', D:'root on string 4'};
const boxBtn = v => `<button class="box" data-fr="${v.frets.map(f => f ?? 'x')}" aria-label="Play ${v.label}, ${FORM[v.form]}"><b>${v.label}</b>${chordBox(v)}<small>${FORM[v.form]}</small></button>`;
view.addEventListener('click', e => { const b = e.target.closest('.box'); if (b) Sound.strum(M.midis(b.dataset.fr.split(',').map(f => f === 'x' ? null : +f)), {dur: 2.4, spread: .035, vol: .6}); });

/* ---------- players ---------- */
let stopUI = null;
const halt = () => { Sound.stop(); stopUI?.(); stopUI = null; };
const own = fn => { halt(); stopUI = fn; };
let uid = 0;
const tabWidget = (host, w) => {
  const id = 't' + uid++, p = M.parseTab(w.src), per = w.beats || 4, notes = p.events.filter(e => !e.bar);
  const cfg = {bpm: w.start || w.bpm, loop: true, click: false, train: false}; let me = null, els = [];
  host.innerHTML = `<h3>${esc(w.name)}</h3><div class="tab"></div>
    <div class="row"><button class="go" data-a="play">Play</button><label class="fld" for="${id}b">Tempo <input type="range" id="${id}b" min="30" max="${Math.max(180, w.bpm + 40)}" value="${w.start || w.bpm}"><output>${w.start || w.bpm}</output></label></div>
    <div class="row"><label class="fld"><input type="checkbox" id="${id}l" checked> Loop</label><label class="fld"><input type="checkbox" id="${id}c"> Click</label><label class="fld"><input type="checkbox" id="${id}t"> Speed trainer (+3 each loop)</label></div>`;
  const box = $('.tab', host), btn = $('[data-a=play]', host), out = $('output', host), rng = $('input[type=range]', host);
  const bars = []; { let b = []; for (const e of p.events) if (e.bar) { bars.push(b); b = []; } else b.push(e); if (b.length) bars.push(b); }
  const draw = () => {
    const W = Math.max(280, box.clientWidth), need = Math.max(...bars.map(b => b.length * (b.some(e => e.dur < .4) ? 22 : 27) + 14)), cols = Math.max(1, Math.min(4, Math.floor((W - 20) / Math.max(need, 110)))), bw = (W - 20) / cols;
    const swing = w.swing, rh = 146; let h = ''; const rows = Math.ceil(bars.length / cols);
    bars.forEach((b, i) => {
      const r = Math.floor(i / cols), x0 = 16 + (i % cols) * bw, y0 = r * rh + 34, y = s => y0 + (5 - s) * 15;
      if (i % cols === 0) for (let s = 0; s < 6; s++) h += `<line x1="16" x2="${16 + bw * Math.min(cols, bars.length - i)}" y1="${y(s)}" y2="${y(s)}"/>`;
      h += `<line class="bar" x1="${x0}" x2="${x0}" y1="${y(5)}" y2="${y(0)}"/><line class="bar" x1="${x0+bw}" x2="${x0+bw}" y1="${y(5)}" y2="${y(0)}"/>`;
      const t0 = i * per; let prev = '';
      // 16th-note bars wider than the space are laid out by event, the rest by time
      b.forEach((e, j) => {
        const cw = (bw - 12) / per, x = x0 + 8 + (e.t - t0) * cw + Math.min(cw * .25, 14), num = notes.indexOf(e);
        let g = '';
        if (e.rest) g = e.dur >= 1 || (e.t % 1 === 0) ? `<text class="sub" x="${x}" y="${y(2.5)}">–</text>` : '';
        else {
          const ys = e.notes.map(n => y(n.s)); g += `<rect class="hl" x="${x-10}" y="${Math.min(...ys)-9}" width="20" height="${Math.max(...ys)-Math.min(...ys)+18}" rx="5"/>`;
          for (const n of e.notes) { const t = e.chop && e.chord || n.tech === 'x' ? '×' : n.f; g += `<rect class="bg" x="${x-(String(t).length > 1 ? 9 : 5)}" y="${y(n.s)-7}" width="${String(t).length > 1 ? 18 : 10}" height="14"/><text x="${x}" y="${y(n.s)}">${t}</text>`; if (n.tech && n.tech !== 'x') g += `<text class="sub" x="${x}" y="${y(5)-16}">${{b:'bend', v:'~~', h:'h', p:'p', s:'s'}[n.tech]}</text>`; }
          if (e.chord) { if (e.chord !== prev) g += `<text class="ch" x="${Math.max(x, x0 + 14)}" y="${y(5)-17}">${e.chord}</text>`; prev = e.chord; g += `<text class="sub" x="${x}" y="${y(0)+17}">${e.dir === 'u' ? '↑' : '↓'}</text>`; }
        }
        if (!e.chord && !e.rest && e.t % 1 === 0) g += `<text class="sub" x="${x}" y="${y(0)+17}">${e.t - t0 + 1}</text>`;
        h += `<g class="ev" data-i="${num}">${g}</g>`;
      });
    });
    box.innerHTML = `<svg viewBox="0 0 ${W} ${rows * rh}" role="img" aria-label="Tab: ${esc(w.name)}">${h}</svg>`; els = $$('.ev', box);
  };
  draw(); let lastW = box.clientWidth; const tabRO = new ResizeObserver(() => { if (Math.abs(box.clientWidth - lastW) > 4) { lastW = box.clientWidth; draw(); } }); tabRO.observe(box);
  const from = {}; const lastF = {}; notes.forEach((e, i) => e.notes?.forEach(n => { from[i + '-' + n.s] = lastF[n.s]; lastF[n.s] = n.f; }));
  const sound = (e, i, at, spb, bus) => {
    if (e.rest) return; const ms = e.notes.map(n => M.TUNE[n.s] + n.f), dur = e.dur * spb;
    if (e.chord) return Sound.strum(ms, {at, up: e.dir === 'u', dur: e.chop ? .07 : dur, vol: e.chop && e.dur < .5 ? .3 : .62, tone: w.tone, bus, spread: e.dur < .5 ? .004 : .012});
    e.notes.forEach((n, k) => { const pf = from[i + '-' + n.s]; Sound.note(ms[k], {at, dur: w.beats === 3 && e.dur < 1 ? dur * 4 : dur * 1.1, vol: .6, tech: n.tech, from: pf != null ? M.TUNE[n.s] + pf : ms[k] - 2, tone: w.tone, bus}); });
  };
  box.onclick = e => { const g = e.target.closest('.ev'); if (g && !me) { const i = +g.dataset.i; Sound.init(); sound(notes[i], i, 0, 60 / cfg.bpm); } };
  const off = () => { me = null; btn.textContent = 'Play'; els.forEach(x => x.classList.remove('on')); };
  btn.onclick = () => {
    if (me) return halt();
    own(off); cfg.loop = $(`#${id}l`).checked; cfg.click = $(`#${id}c`).checked;
    const ev = notes.map((e, i) => ({t: e.t, play: (at, spb, bus) => sound(e, i, at, spb, bus), show: () => { els.forEach(x => x.classList.toggle('on', +x.dataset.i === i)); }}));
    for (let b = 0; b < p.beats; b++) ev.push({t: b, play: (at, s, bus) => $(`#${id}c`)?.checked && Sound.drum[b % per ? 't' : 'T'](at, .8, bus)});
    me = Sound.start({events: ev, beats: p.beats, bpm: cfg.bpm, swing: w.swing, loop: cfg.loop, countIn: per, onEnd: off, onLoop: m => { if ($(`#${id}t`)?.checked) { cfg.bpm = Math.min(+rng.max, cfg.bpm + 3); m.bpm = cfg.bpm; rng.value = cfg.bpm; out.textContent = cfg.bpm; } }});
    btn.textContent = 'Stop';
  };
  rng.oninput = () => { cfg.bpm = +rng.value; out.textContent = rng.value; if (me) me.bpm = cfg.bpm; };
  $(`#${id}l`).onchange = () => { if (me) { halt(); btn.click(); } };
};
const opts = (list, cur) => list.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`).join('');
const thin = (show, ds) => show === 'root' ? ds.filter(d => d.cls === 'root') : show === 'tones' ? ds.filter(d => d.cls) : ds;
const jamWidget = (host, st, persist) => {
  const id = 'j' + uid++, j = Jam.JAMS[st.id]; st.bpm ||= j.bpm; st.mix ||= {drums:true, bass:true, chords:true}; if (![j.scale[1], ...j.also].includes(st.scale)) st.scale = j.scale[1];
  let me = null, ch, nk, cells;
  host.innerHTML = `<h3>${j.n}</h3><p>${st.tip || j.tip}</p><div class="row"><button class="go">Play</button>
    <label class="fld" for="${id}k">Key <select id="${id}k">${opts(M.ROOTS.map(r => [r, r + (j.min ? ' minor' : '')]), st.key)}</select></label>
    <label class="fld" for="${id}b">Tempo <input type="range" id="${id}b" min="40" max="240" value="${st.bpm}"><output>${st.bpm}</output></label></div>
    <div class="chart"></div>
    <div class="row"><label class="fld" for="${id}s">Scale on the neck <select id="${id}s">${opts([j.scale[1], ...j.also].map(s => [s, M.SCALES[s].n]), st.scale)}</select></label>
    ${['drums','bass','chords'].map(m => `<label class="fld"><input type="checkbox" id="${id}${m}" data-m="${m}"${st.mix[m] ? ' checked' : ''}> ${m[0].toUpperCase() + m.slice(1)}</label>`).join('')}</div>
    <div class="nk"></div><div class="keys"><span><i style="background:#d92b2b"></i>root of the chord playing now</span><span><i style="background:#ffd23e"></i>other notes of that chord</span><span><i style="background:#fff"></i>rest of the scale</span></div>`;
  const btn = $('.go', host), chartEl = $('.chart', host), nkEl = $('.nk', host);
  const paint = i => {
    cells.forEach((c, k) => c.classList.toggle('on', !!me && k === i)); const c = M.parseChord(ch.chords[i].name);
    nk.set(thin(st.show, scaleDots(st.key, st.scale, 0, 15, {tones: M.QUALITIES[c.q].i.map(x => M.mod(c.p + x)), degrees: false, chord: c.root})));
  };
  const layout = () => {
    ch = Jam.chart(st.id, st.key); const bars = []; ch.chords.forEach((c, i) => (bars[c.bar] ||= []).push(`<span data-i="${i}">${c.name}</span>`));
    chartEl.innerHTML = bars.map(b => `<div>${b.join('')}</div>`).join(''); cells = $$('span', chartEl);
    nk = neck(nkEl, {lo: 0, hi: 15, onTap: pluck}); paint(0);
  };
  const off = () => { me = null; btn.textContent = 'Play'; cells.forEach(c => c.classList.remove('on')); };
  const go = () => { own(off); me = Sound.start({...Jam.build(st.id, st.key, st.mix, i => paint(i)), bpm: st.bpm, countIn: 4, onEnd: off}); btn.textContent = 'Stop'; };
  btn.onclick = () => me ? halt() : go();
  $(`#${id}k`).onchange = e => { const was = me; halt(); st.key = e.target.value; layout(); persist?.(); if (was) go(); };
  $(`#${id}b`).oninput = e => { st.bpm = +e.target.value; $('output', host).textContent = st.bpm; if (me) me.bpm = st.bpm; persist?.(); };
  $(`#${id}s`).onchange = e => { st.scale = e.target.value; const i = Math.max(0, cells.findIndex(c => c.classList.contains('on'))); paint(i); persist?.(); };
  $$('[data-m]', host).forEach(c => c.onchange = () => { st.mix[c.dataset.m] = c.checked; persist?.(); });
  layout();
};
const playScale = (root, id, lo, hi, nk, base, btn, strings = [0,1,2,3,4,5]) => {
  const r = M.pc(root), set = M.SCALES[id].i, seq = []; let last = -1;
  for (const s of strings) for (let f = lo; f <= hi; f++) { const m = M.TUNE[s] + f; if (m > last && set.includes(M.mod(m - r))) { seq.push({s, f, m}); last = m; } }
  const a = seq.findIndex(n => M.mod(n.m - r) === 0), up = seq.slice(Math.max(0, a)), run = [...up, ...up.slice(0, -1).reverse()];
  own(() => { btn.textContent = 'Hear it'; nk.set(base()); }); btn.textContent = 'Stop';
  Sound.start({bpm: 110, beats: run.length * .5 + 1, loop: false, onEnd: () => halt(), events: run.map((n, i) => ({t: i * .5, play: (at, spb, bus) => Sound.note(n.m, {at, dur: spb * .55, vol: .6, bus}), show: () => nk.set(base().map(d => d.s === n.s && d.f === n.f ? {...d, cls: 'hit'} : d))}))});
};
const scaleWidget = (host, w) => {
  host.innerHTML = `<h3>${w.root} ${M.SCALES[w.scale].n.toLowerCase()}, frets ${w.lo} to ${w.hi}</h3><div class="row"><button class="go">Hear it</button><button data-a="lab">Show note names</button></div><div class="nk"></div>`;
  let deg = true; const dots = () => scaleDots(w.root, w.scale, w.lo, w.hi, {degrees: deg}).filter(d => (!w.strings || w.strings.includes(d.s)) && (!w.roots || d.cls === 'root')), nk = neck($('.nk', host), {lo: Math.max(0, w.lo - 1), hi: Math.max(w.hi + 1, w.lo + 5), dots: dots(), onTap: pluck}), b = $('.go', host);
  b.onclick = () => b.textContent === 'Stop' ? halt() : playScale(w.root, w.scale, w.lo, w.hi, nk, dots, b, w.strings);
  if (w.roots) b.remove();
  $('[data-a=lab]', host).onclick = e => { deg = !deg; e.target.textContent = deg ? 'Show note names' : 'Show scale numbers'; nk.set(dots()); };
};
const widget = w => {
  const d = document.createElement('section'); d.className = 'w';
  queueMicrotask(() => {
    if (w.k === 'tab') tabWidget(d, w); else if (w.k === 'scale') scaleWidget(d, w); else if (w.k === 'jam') jamWidget(d, {id: w.id, key: w.key, show: w.show, tip: w.tip, bpm: w.start});
    else if (w.k === 'chords') d.innerHTML = `<h3>${w.v.length > 1 ? 'Chord shapes' : 'Chord shape'}</h3><p style="margin-bottom:10px">Tap a box to hear it.</p><div class="boxes">${w.v.map(v => boxBtn(M.voicing(v))).join('')}</div>`;
    else if (EXTRA[w.k]) EXTRA[w.k](d);
    else d.innerHTML = `<a class="btn" href="#${w.id}">${esc(w.label)}</a>`;
  });
  return d;
};

/* ---------- guided lessons ---------- */
const FINGER = {1:'Index finger', 2:'Middle finger', 3:'Ring finger', 4:'Little finger'};
const today = nx => {
  const old = LESSONS.filter(l => isDone(l.id)).sort((a, b) => S.done[a.id].at - S.done[b.id].at)[0], out = [[2, 'Tune up', 'Get all six strings right', 'tune']];
  out.push(old ? [4, 'Review', old.t, 'l-' + old.id] : [3, 'Say hello to the neck', 'Tap the notes and listen', 'train']);
  if (nx) out.push([Math.min(nx.m, 10), 'Learn', nx.t, 'l-' + nx.id]);
  out.push(old && isDone('em-am') ? [4, 'Play', 'Have fun with a backing track', 'jam'] : [2, 'Listen', 'Hear a blues and tap your foot', 'jam']); return out;
};
const words = (l, i) => { const before = l.s.slice(0, i).join(' '); return WORDS.map(w => ({m: l.s[i].match(w.re), w})).filter(x => x.m && !x.w.re.test(before)).slice(0, 3).map(x => [x.m[2], x.w.d]); };
const describe = (src, beats) => { // a bar of tab in plain words
  const out = []; let t = 0;
  for (const e of M.parseTab(src).events) {
    if (e.bar) continue;
    const say = e.rest ? 'rest' : e.chord ? `strum ${e.chord}${e.chop ? ' short' : ''} ${e.dir === 'u' ? 'up' : 'down'}` : e.notes.map(n => n.tech === 'x' ? `string ${6-n.s} muted` : `string ${6-n.s} ${n.f ? 'fret ' + n.f : 'open'}${{b:', bend up', h:' (hammer on)', p:' (pull off)', s:' (slide)', v:', with vibrato'}[n.tech] || ''}`).join(' and ');
    const at = (t % beats) + 1, f = at % 1, beat = Math.floor(at) + (f ? f === .5 ? ' and' : f < .5 ? ' e' : ' a' : '');
    const L = out.at(-1); if (L && L.say === say) L.n++; else out.push({beat, say, n: 1}); t += e.dur;
  }
  return out.map(o => `<li><b>${o.beat}</b> ${esc(o.say)}${o.n > 1 ? ` <em>×${o.n}</em>` : ''}</li>`).join('');
};
const ladder = w => {
  const out = [], T = w.name;
  if (w.k === 'chords') {
    out.push({g:'Chords', t: w.v.length > 1 ? 'Build each chord, one finger at a time' : 'Build the chord, one finger at a time', p:'Press Next finger and copy it on your guitar. When all the fingers are down, pick the strings one by one.', build:w.v});
    if (w.v.length > 1) out.push({g:'Chords', t:'Practise the changes', p:'The first box is the chord to play now. The second is what comes next, so you can get ready. Start slowly.', change:w.v});
  } else if (w.k === 'tab') {
    const bars = w.src.split('|').map(b => b.trim()), per = bars.length > 4 ? 2 : 1, slow = Math.max(40, Math.round(w.bpm * .6)), seen = new Set(), base = {...w, k:'tab'};
    out.push({g:'Play it', t:`Listen to it first`, p:'Do not play yet. Press Play, watch the red marker, and tap your foot.', w:[{...base}]});
    if (bars.length > 1) for (let i = 0; i < bars.length; i += per) {
      const src = bars.slice(i, i + per).join(' | '); if (seen.has(src)) continue; seen.add(src);
      const nm = per > 1 && i + 1 < bars.length ? `Bars ${i+1} and ${i+2}` : `Bar ${i+1}`;
      out.push({g:'Play it', t:`${nm}, slowly`, p:`Only this small part of "${T}". Read the list, find the notes without the player, then loop it.`, bar:src, beats:w.beats || 4, w:[{...base, name:nm, src, start:slow}]});
    }
    out.push({g:'Play it', t: bars.length > 1 ? 'Put it together, slowly' : 'Play it slowly', p:'Keep going if you make a mistake. Get three clean passes before you move on.', reps:1, ...(bars.length > 1 ? {} : {bar:w.src, beats:w.beats || 4}), w:[{...base, start:slow}]});
    out.push({g:'Play it', t:'Bring it up to speed', p:`Switch on the speed trainer and let it carry you to ${w.bpm}. If it falls apart, go down by 10.`, reps:1, w:[{...base, start:Math.round(w.bpm * .8)}]});
  } else if (w.k === 'scale') {
    const nm = `${w.root} ${M.SCALES[w.scale].n.toLowerCase()}`;
    out.push({g:'Scale', t:'Find the home notes', p:`These are all the ${w.root}s in this part of the neck. Play each one and say its name. They are where your phrases come to rest.`, w:[{...w, roots:true}]});
    out.push({g:'Scale', t:'The three thick strings', p:`Half of ${nm}. Play it up and down five times, slowly.`, w:[{...w, strings:[0,1,2]}]});
    out.push({g:'Scale', t:'The three thin strings', p:'Now the other half, the same way.', w:[{...w, strings:[3,4,5]}]});
    out.push({g:'Scale', t:'The whole shape', p:'Join the two halves. Then turn the numbers off and name the notes.', reps:1, w:[w]});
  } else if (w.k === 'jam') {
    const slow = Math.max(50, Math.round(Jam.JAMS[w.id].bpm * .8));
    out.push({g:'Play along', t:'Follow the chords', p:'Play one note for each chord: the red one. It is the root, and it moves when the chord does.', w:[{...w, show:'root', start:slow, tip:'Watch the chart and say each chord as it arrives.'}]});
    out.push({g:'Play along', t:'Use the notes of the chord', p:'Red and yellow notes always sound right. Stay in one small area and move to the nearest one when the chord changes.', w:[{...w, show:'tones', start:slow, tip:'Two or three notes in a bar is plenty.'}]});
    out.push({g:'Play along', t:'Now make some music', p:'All the scale notes are here. White notes are for passing through. Come to rest on red or yellow.', w:[w]});
  }
  return out;
};
const stages = l => {
  const G = GUIDE[l.id], a = [{g:'Understand', t:'What you will do', why:true}];
  l.s.forEach((s, i) => { const k = G[3][i], w = k !== '-' && l.w[k]; a.push({g:'Understand', big:s, i, words:words(l, i), w: w ? [w.k === 'jam' ? {...w} : w] : []}); });
  let last = ''; for (const w of l.w) for (const x of ladder(w)) a.push(x);
  a.push({g:'Check', t:'Avoid this common mistake', big2:l.x}, {g:'Check', t:'Quick check', quiz:true});
  const ch = l.w.find(w => w.k === 'chords'), names = ch && [...new Set(ch.v.map(v => M.parseChord(v).label))]; if (names?.length > 2) a.push({g:'Check', t:'Which chord is this?', name:ch.v});
  a.push({g:'Check', t:'Are you ready to move on?', end:true}); return a;
};
const EXTRA = {
  parts(d) {
    const P = [['Tuning pegs',62,38,'Turn these to tighten or loosen a string.'],['Headstock',96,214,'Holds the tuning pegs.'],['Nut',208,84,'The strings rest in its slots. Open strings start here.'],['Frets',350,72,'Metal strips. Press a string just behind one to choose a note.'],['Neck',300,176,'Your thumb rests behind it.'],['Sound hole',520,52,'Lets the sound out. You pick near here.'],['Bridge',672,72,'Holds the strings to the body.'],['Body',612,196,'Makes the strings louder.']];
    const fl = S.lefty, X = x => fl ? 800 - x : x, m = fl ? 'transform="translate(800 0) scale(-1 1)"' : '';
    d.innerHTML = `<h3>Tap a part to see what it does</h3><div class="parts scroll"><svg viewBox="0 10 800 236" role="group" aria-label="Acoustic guitar"><g ${m}>
      <path d="M455 124C455 74 478 38 520 38C560 38 566 56 598 50C650 14 772 18 772 124S650 234 598 198C566 192 560 210 520 210C478 210 455 174 455 124Z" fill="#d98a3d" stroke="#5a2d12" stroke-width="7"/><path d="M462 110C466 74 484 46 520 45C558 45 568 64 600 57C640 32 740 30 762 100C700 60 560 80 462 110Z" fill="#fff" opacity=".18"/>
      <circle cx="528" cy="124" r="40" fill="#3a1d10"/><circle cx="528" cy="124" r="46" fill="none" stroke="#fbe6c0" stroke-width="5"/><rect x="664" y="92" width="20" height="64" rx="5" fill="#3a1d10"/>
      <path d="M146 104H494V144H146Z" fill="#5a3022"/>${Array.from({length:14}, (_, i) => `<rect x="${150 + 344 * (1 - 2 ** (-(i+1)/12)) * 1.72}" y="104" width="3" height="40" fill="#dfe4e8"/>`).join('')}
      <path d="M150 102L50 88Q36 124 50 160L150 146Z" fill="#7a4327" stroke="#5a2d12" stroke-width="3"/><rect x="146" y="102" width="7" height="44" fill="#fbf6e6"/>
      ${[0,1,2].map(i => `<g fill="#c3c8cd" stroke="#5f666d"><rect x="${66+i*26}" y="70" width="6" height="22"/><ellipse cx="${69+i*26}" cy="66" rx="9" ry="7"/><rect x="${66+i*26}" y="156" width="6" height="22"/><ellipse cx="${69+i*26}" cy="182" rx="9" ry="7"/></g>`).join('')}
      ${[0,1,2,3,4,5].map(i => `<path d="M${70 + (i % 3) * 26} ${i < 3 ? 98 : 150}L150 ${109+i*6}H674" fill="none" stroke="#f4f1e6" stroke-width="${1 + i*.3}"/>`).join('')}</g>
      ${P.map(([n, x, y], i) => `<g class="lab" data-i="${i}" tabindex="0" role="button"><rect x="${X(x)-52}" y="${y-17}" width="104" height="32" rx="6"/><text x="${X(x)}" y="${y}">${n}</text></g>`).join('')}</svg></div><p class="msg" role="status">Start with the nut.</p>`;
    const pick = e => { const g = e.target.closest('.lab'); if (!g || e.type === 'keydown' && !/Enter| /.test(e.key)) return; e.preventDefault(); $$('.lab', d).forEach(x => x.classList.toggle('on', x === g)); const p = P[g.dataset.i]; $('.msg', d).textContent = `${p[0]}: ${p[3]}`; };
    d.onclick = pick; d.onkeydown = pick;
  },
  hand(d) {
    const hand = (x, flip, labs, name, sub) => `<g transform="translate(${x} 0)"><g transform="${flip ? 'translate(200 0) scale(-1 1)' : ''}"><g fill="#e8b58f" stroke="#9b6240" stroke-width="3">${[[40,64,1],[74,40,2],[108,50,3],[142,84,4]].map(([a, y]) => `<rect x="${a}" y="${y}" width="30" height="${190-y}" rx="15"/>`).join('')}<rect x="-2" y="140" width="32" height="96" rx="16" transform="rotate(-32 14 188)"/><path d="M38 160H174V222Q174 262 134 262H88Q56 262 38 222Z"/></g><path d="M41 156H171V175H41Z" fill="#e8b58f"/></g>
      ${[[55,88],[89,64],[123,74],[157,108],[2,158]].map(([a, y], i) => `<circle cx="${flip ? 200-a : a}" cy="${y}" r="14" fill="#10233a"/><text x="${flip ? 200-a : a}" y="${y}" fill="#fff">${labs[i]}</text>`).join('')}<text class="nm" x="100" y="292">${name}</text><text class="sm" x="100" y="314">${sub}</text></g>`;
    d.innerHTML = `<h3>Finger names</h3><div class="hands"><svg viewBox="-40 20 560 306" role="img" aria-label="Fretting hand: index 1, middle 2, ring 3, little 4. Picking hand: thumb p, index i, middle m, ring a.">${hand(0, false, S.lefty ? ['i','m','a','','p'] : ['1','2','3','4','T'], S.lefty ? 'Picking hand' : 'Fretting hand', S.lefty ? 'letters, for fingerstyle' : 'numbers, for chords').replace(/<circle[^>]*\/><text[^>]*><\/text>/, '')}${hand(270, true, S.lefty ? ['1','2','3','4','T'] : ['i','m','a','','p'], S.lefty ? 'Fretting hand' : 'Picking hand', S.lefty ? 'numbers, for chords' : 'letters, for fingerstyle').replace(/<circle[^>]*\/><text[^>]*><\/text>/, '')}</svg></div>`;
  },
  circle(d) {
    const R = ['C','G','D','A','E','B','F#','Db','Ab','Eb','Bb','F']; let cur = 0;
    const draw = () => { d.innerHTML = `<h3>Tap a key</h3><div class="circ"><svg viewBox="0 0 320 320" role="group" aria-label="Circle of fifths">${R.map((r, i) => { const a = i * Math.PI / 6, n = (i - cur + 12) % 12, c = n === 0 ? 'me' : n === 1 || n === 11 ? 'nb' : ''; return `<g class="${c}" data-i="${i}" role="button" tabindex="0" aria-label="${r}"><circle cx="${160 + 124*Math.sin(a)}" cy="${160 - 124*Math.cos(a)}" r="29"/><text x="${160 + 124*Math.sin(a)}" y="${160 - 124*Math.cos(a)}">${r}</text></g>`; }).join('')}<text class="mid" x="160" y="146">${R[cur]}</text><text x="160" y="176">I ${R[cur]}, IV ${R[(cur+11)%12]}, V ${R[(cur+1)%12]}</text></svg></div>`; };
    const pick = e => { const g = e.target.closest('g[data-i]'); if (!g || e.type === 'keydown' && !/Enter| /.test(e.key)) return; e.preventDefault(); cur = +g.dataset.i; draw(); $(`g[data-i="${cur}"]`, d).focus(); const t = Sound.init().currentTime + .05; [0, 11, 1, 0].forEach((k, i) => Sound.strum(M.midis(Jam.compGrip(R[(cur + k) % 12]).frets), {at: t + i * .7, dur: .7, vol: .5})); };
    d.onclick = pick; d.onkeydown = pick; draw();
  },
  capo(d) {
    const id = 'c' + uid++; d.innerHTML = `<h3>Capo calculator</h3><div class="row"><label class="fld" for="${id}">Capo at fret <select id="${id}">${opts([0,1,2,3,4,5,6,7].map(x => [x, x || 'none']), 2)}</select></label></div><div class="capo"></div>`;
    const sel = $('select', d), go = () => { $('.capo', d).innerHTML = ['G','C','D','Em','Am'].map(c => { const p = M.parseChord(c), n = M.ROOTS[M.mod(p.p + +sel.value)] + p.q; return `<button data-c="${c}"><span>You play ${c}</span><b>You hear ${n}</b></button>`; }).join(''); };
    sel.onchange = go; go(); d.onclick = e => { const b = e.target.closest('[data-c]'); if (b) Sound.strum(M.midis(M.voicing(b.dataset.c).frets).map(m => m === null ? null : m + +sel.value), {dur: 2.2, spread: .03, vol: .6}); };
  }
};
const buildChord = (host, list) => {
  let c = 0, n = 0; const draw = () => {
    const v = M.voicing(list[c]), fs = [...new Set(v.fingers.replace(/[x0]/g, ''))].sort(), done = n >= fs.length, now = fs[n], on = now && v.frets.map((f, s) => v.fingers[s] === now ? s : -1).filter(s => s >= 0);
    const line = done ? `All fingers down. Pick each string from string ${6 - v.frets.findIndex(f => f !== null)} to string 1, then strum.` : `${FINGER[now]} (${now}): ${on.length > 1 ? `lay it flat across strings ${6 - on[0]} to ${6 - on.at(-1)}` : `string ${6 - on[0]}`}, fret ${v.frets[on[0]]}.`;
    host.innerHTML = `<div class="pick">${list.length > 1 ? list.map((x, i) => `<button data-c="${i}" aria-pressed="${i === c}">${M.voicing(x).label}${list.filter(y => M.voicing(y).label === M.voicing(x).label).length > 1 ? ' ' + (list.slice(0, i + 1).filter(y => M.voicing(y).label === M.voicing(x).label).length) : ''}</button>`).join('') : ''}</div>
      <div class="build"><div class="bx">${chordBox(v, done ? 9 : now, done ? null : now)}</div><div class="stack"><h3>${v.label}, ${FORM[v.form]}</h3><p class="say2" role="status">${line}</p><div class="row">${done ? `<button class="go" data-a="pick">Hear it string by string</button><button data-a="strum">Strum</button>` : `<button class="go" data-a="next">${n === fs.length - 1 ? 'Finger is down' : 'Next finger'}</button>`}<button data-a="again">Start over</button></div></div></div><div class="nk"></div>`;
    const fr = v.frets.filter(f => f), lo = Math.max(...fr) <= 5 ? 0 : Math.min(...fr) - 1;
    neck($('.nk', host), {lo, hi: lo + 6, onTap: pluck, dots: v.frets.map((f, s) => f === null ? null : f === 0 ? (done ? {s, f, label:'0'} : null) : done || v.fingers[s] <= now ? {s, f, label: v.fingers[s], cls: v.fingers[s] === now ? 'root' : ''} : null).filter(Boolean)});
  };
  host.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const v = M.voicing(list[c]), ms = M.midis(v.frets), a = b.dataset.a;
    if (b.dataset.c) { c = +b.dataset.c; n = 0; draw(); $(`[data-c="${c}"]`, host).focus(); }
    else if (a === 'next' || a === 'again') { n = a === 'next' ? n + 1 : 0; draw(); $('.go', host).focus(); }
    else if (a === 'pick') { const t = Sound.init().currentTime + .05; ms.filter(m => m !== null).forEach((m, i) => Sound.note(m, {at: t + i * .45, dur: 1.4, vol: .6})); }
    else if (a === 'strum') Sound.strum(ms, {dur: 2.4, spread: .03, vol: .6});
  };
  draw();
};
const changer = (host, list) => {
  const id = 'x' + uid++; let bpm = 50, on = null, i = 0; const vs = list.map(M.voicing);
  host.innerHTML = `<div class="two2"></div><div class="beats" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="row"><button class="go">Start</button><label class="fld" for="${id}">Tempo <input type="range" id="${id}" min="30" max="140" value="50"><output>50</output></label><label class="fld"><input type="checkbox" id="${id}h" checked> Play the chords with me</label></div>`;
  const b = $('.go', host), show = k => { i = k; $('.two2', host).innerHTML = [['Now', vs[k]], ['Next', vs[(k + 1) % vs.length]]].map(([t, v]) => `<div><small>${t}</small><b>${v.label}</b>${chordBox(v)}</div>`).join(''); }; show(0);
  const off = () => { on = null; b.textContent = 'Start'; $$('.beats i', host).forEach(x => x.classList.remove('on')); };
  b.onclick = () => { if (on) return halt(); own(off); const ev = []; vs.forEach((v, k) => { for (let q = 0; q < 4; q++) ev.push({t: k*4 + q, show: () => { if (!q) show(k); $$('.beats i', host).forEach((x, z) => x.classList.toggle('on', z === q)); }, play: (at, spb, bus) => { Sound.drum[q ? 't' : 'T'](at, .7, bus); if ($(`#${id}h`)?.checked) Sound.strum(M.midis(v.frets), {at, dur: spb * .9, vol: .5, bus}); }}); }); on = Sound.start({events: ev, beats: vs.length * 4, bpm, countIn: 4, onEnd: off}); b.textContent = 'Stop'; };
  $(`#${id}`, host).oninput = e => { bpm = +e.target.value; $('output', host).textContent = bpm; if (on) on.bpm = bpm; };
};
const quizInto = (host, l) => {
  const [q, as, why] = l.q, turn = l.id.length % 3;
  host.classList.add('quiz'); host.innerHTML = `<p class="big">${esc(q)}</p>${[0,1,2].map(k => (k + turn) % 3).map(k => `<button data-k="${k}">${esc(as[k])}</button>`).join('')}<p class="msg" role="status"></p>`;
  $$('button', host).forEach(b => b.onclick = () => { const ok = b.dataset.k === '0'; b.className = ok ? 'yes' : 'no'; $('.msg', host).textContent = ok ? 'Right. ' + why : 'Not that one. Try again.'; if (ok) $$('button', host).forEach(x => x.disabled = true); });
};
const guided = l => {
  const st = stages(l), G = GUIDE[l.id], groups = [...new Set(st.map(s => s.g))], nx = LESSONS[LESSONS.indexOf(l) + 1]; let n = Math.min(S.step[l.id] || 0, st.length - 1);
  view.innerHTML = `<section class="band sky ghead"><div class="row" style="justify-content:space-between"><p><a href="#learn">Course</a> / ${l.unit.t}</p><button class="ghost" id="mode">Whole lesson</button></div><h1>${esc(l.t)}</h1><nav class="groups" aria-label="Parts of this lesson">${groups.map(g => { const k = st.filter(s => s.g === g).length; return `<button data-g="${g}" style="flex:${k}"><span>${g}</span><i>${'<u></u>'.repeat(k)}</i></button>`; }).join('')}</nav></section>
    <section class="band stage" id="stage" tabindex="-1"></section><div class="bar2"><button id="back">Back</button><span id="count"></span><button id="hard">This is hard</button><button class="go" id="next">Next</button></div>`;
  $('#mode').onclick = () => { S.whole = true; save(); route(true); scrollTo(0, 0); };
  const dots = $$('.groups u', view), host = $('#stage');
  const show = (k, focus) => {
    halt(); n = k; S.step[l.id] = n; save(); const s = st[n];
    dots.forEach((d, i) => d.className = i < n ? 'was' : i === n ? 'is' : ''); $$('[data-g]', view).forEach(b => b.toggleAttribute('aria-current', b.dataset.g === s.g));
    $('#count').textContent = `Step ${n + 1} of ${st.length}`; $('#back').disabled = !n; $('#next').hidden = !!s.end;
    let h = s.t ? `<h2>${esc(s.t)}</h2>` : '';
    if (s.why) h += `<p class="big">${esc(l.g)}</p><p>${esc(G[0])}</p><h3>By the end you can say</h3><ul class="can">${G[2].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p>About ${l.m} minutes. You can stop at any step, and it will remember your place.</p>`;
    if (s.big) h += `<p class="big">${esc(s.big)}</p>${s.words.length ? `<dl class="words">${s.words.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}`;
    if (s.big2) h += `<p class="big">${esc(s.big2)}</p>`; if (s.p) h += `<p class="lead">${esc(s.p)}</p>`;
    if (s.bar) h += `<ol class="notes" aria-label="Notes in this part">${s.bar.split(' | ').map((b, i, a) => (a.length > 1 ? `<li class="br">${i ? 'Second' : 'First'} bar</li>` : '') + describe(b, s.beats)).join('')}</ol>`;
    host.innerHTML = `<p class="help" hidden></p>${h}<div class="slot"></div>`; const slot = $('.slot', host);
    if (s.w) slot.append(...s.w.map(widget));
    if (s.build) buildChord(slot, s.build); if (s.change) changer(slot, s.change); if (s.quiz) quizInto(slot, l);
    if (s.name) { let v; const ask = () => { v = s.name[Math.floor(Math.random() * s.name.length)]; const labs = [...new Set(s.name.map(x => M.voicing(x).label))]; slot.innerHTML = `<div class="build"><div class="bx">${chordBox(M.voicing(v))}</div><div class="stack"><div class="ans">${labs.map(x => `<button data-n="${x}">${x}</button>`).join('')}</div><p class="msg" role="status"></p></div></div>`; }; ask();
      slot.onclick = e => { const b = e.target.closest('[data-n]'); if (e.target.closest('.more')) return ask(); if (!b) return; const V = M.voicing(v), ok = b.dataset.n === V.label; $('.msg', slot).innerHTML = ok ? `Yes, ${V.label}. <button class="more">Another one</button>` : 'Look at where the root is, and try again.'; if (ok) Sound.strum(M.midis(V.frets), {dur: 2, spread: .03, vol: .6}); }; }
    if (s.reps) { const d = document.createElement('div'); d.className = 'reps'; let r = 0; const dr = () => { d.innerHTML = `<button>I played it cleanly</button><span aria-hidden="true">${[0,1,2].map(i => `<i class="tick ${i < r ? 'on' : ''}"></i>`).join('')}</span><span role="status">${r >= 3 ? 'Three clean passes. Go to the next step.' : `${r} of 3 clean passes`}</span>`; $('button', d).onclick = () => { r = Math.min(3, r + 1); dr(); $('button', d).focus(); }; }; dr(); host.append(d); }
    if (s.end) {
      slot.innerHTML = `<p class="lead">Tick what is true. If something is not true yet, that is fine. Repeat the part you need tomorrow.</p><ul class="ready">${G[2].map((x, i) => `<li><label class="fld"><input type="checkbox" id="rd${i}"> ${esc(x)}</label></li>`).join('')}</ul><div class="row"><button class="go" id="done"></button><button id="again">Practise it again</button>${nx ? `<a class="btn" id="nxl" href="#l-${nx.id}">Next: ${esc(nx.t)}</a>` : '<a class="btn" id="nxl" href="#learn">Back to the course</a>'}</div>`;
      const d = $('#done'), lab = () => { d.textContent = isDone(l.id) ? 'Done. Undo?' : 'Mark lesson as done'; d.classList.toggle('go', !isDone(l.id)); $('#nxl').classList.toggle('go', isDone(l.id)); }; lab();
      d.onclick = () => { const on = !isDone(l.id); setDone(l.id, on); if (on) { S.step[l.id] = 0; save(); } lab(); say(on ? 'Lesson marked done' : 'Lesson marked not done'); }; $('#again').onclick = () => show(Math.max(0, st.findIndex(x => x.g !== 'Understand')), true);
    }
    if (focus) { host.focus({preventScroll: true}); scrollTo(0, 0); }
  };
  $('#next').onclick = () => show(n + 1, true); $('#back').onclick = () => show(n - 1, true);
  $('#hard').onclick = () => { const h = $('.help', host); h.hidden = !h.hidden; h.innerHTML = `<b>Make it easier.</b> ${esc(G[1])}`; if (!h.hidden) h.scrollIntoView({block: 'center'}); };
  $$('[data-g]', view).forEach(b => b.onclick = () => show(st.findIndex(s => s.g === b.dataset.g), true)); show(n);
};
/* ---------- pages ---------- */
const DEMOS = [
  ['Folk','4:0','5:3 4:2 3:0 1:0 2:1 3:0 5:0 4:2 3:2 1:0 2:1 3:2',{bpm:100,ring:1}],
  ['Blues','','3:5 3:7 3:8 3:7 3:5 4:7*1 5:5 5:7 5:0 4:7 3:5 4:7v*2',{bpm:92,swing:true}],
  ['Funk','','5:7+4:6+3:7*.25 5:0x*.25 5:0x*.25 5:7+4:6+3:7*.25 5:0x*.25 5:0x*.25 5:7+4:6+3:7*.25 5:0x*.25 5:7+4:6+3:7+2:7*.5 6:0*.25 6:3*.25 5:0*.25 5:2*.25 6:0*.5',{bpm:92}],
  ['Bossa','','5:3 4:5+3:4+2:5 r 4:5+3:4+2:5 5:3 4:5+3:4+2:5 r 4:5+3:4+2:5 5:5 4:7+3:5+2:6 r 4:7+3:5+2:6 5:5 4:7+3:5+2:6*1.5',{bpm:120}],
  ['Jazz','','5:5 5:7 5:8 4:7 3:5 2:5 3:7 3:5 3:4 3:7 2:6 1:4 2:8 2:6 3:7 3:4 5:3+4:2+3:4+2:3*4',{bpm:120,swing:true}]
];
const pages = {
  learn() {
    const n = LESSONS.filter(l => isDone(l.id)).length, nx = nextLesson(), plan = today(nx);
    view.innerHTML = `<section class="band sky hero"><div class="in"><div><h1>Learn guitar, from first notes to jazz</h1><p>${LESSONS.length} lessons, each broken into small steps you do one at a time. Press a style to hear where you are heading, or tap the neck to play it.</p></div>
      <a class="btn go" href="#l-${(nx || LESSONS[0]).id}">${!nx ? 'Go round again' : n ? 'Continue: ' : 'Start: '}${nx ? esc(nx.t) : ''}</a></div>
      <div class="row demos">${DEMOS.map((d, i) => `<button data-d="${i}" aria-pressed="false">${d[0]}</button>`).join('')}</div><div class="nk" style="--nk:#fff"></div></section>
      <section class="band pale"><h2>Today, about ${plan.reduce((a, x) => a + x[0], 0)} minutes</h2><ol class="plan">${plan.map(([m, t, d, h]) => `<li><a href="#${h}"><b>${esc(t)}</b><span>${esc(d)}</span><small>${m} min</small></a></li>`).join('')}</ol></section>
      <section class="band"><div class="row" style="justify-content:space-between"><h2>The course</h2><p>${n} of ${LESSONS.length} lessons done</p></div><div class="meter" style="margin-top:12px"><i style="width:${n / LESSONS.length * 100}%"></i></div>
      <p style="margin-top:14px">Go in order if you are new. If you already play, open any lesson that interests you.</p>
      <div class="units">${COURSE.map(u => `<div class="unit"><h3>${u.t}<span>${u.l.filter(l => isDone(l.id)).length}/${u.l.length}</span></h3><p>${u.d}</p><ul>${u.l.map(l => `<li class="${l === nx ? 'next' : ''}"><a href="#l-${l.id}"><i class="tick ${isDone(l.id) ? 'on' : ''}"></i><span>${esc(l.t)}${isDone(l.id) ? '<b class="sr"> (done)</b>' : ''}</span><small>${l === nx ? 'Next up' : l.m + ' min'}</small></a></li>`).join('')}</ul></div>`).join('')}</div></section>`;
    const rest = [[5,3],[4,2],[2,1]].map(([a, f]) => ({s: 6 - a, f, label: M.noteName(M.TUNE[6-a] + f), cls: a === 5 ? 'root' : ''}));
    const flash = ns => ns.map(n => ({s: n.s, f: n.f, label: M.noteName(M.TUNE[n.s] + n.f), cls: 'hit'}));
    const nk = neck($('.nk', view), {lo: 0, hi: 12, dots: rest, onTap: (s, f) => { halt(); pluck(s, f); nk.set(flash([{s, f}])); }});
    $$('[data-d]', view).forEach(b => b.onclick = () => {
      if (b.getAttribute('aria-pressed') === 'true') return halt();
      const d = DEMOS[b.dataset.d], p = M.parseTab(d[2]), o = d[3];
      own(() => { $$('[data-d]', view).forEach(x => x.setAttribute('aria-pressed', false)); nk.set(rest); }); b.setAttribute('aria-pressed', true);
      Sound.start({bpm: o.bpm, swing: o.swing, beats: p.beats, onEnd: () => {}, events: p.events.map(e => ({t: e.t, show: () => e.notes && e.notes[0].tech !== 'x' && nk.set(flash(e.notes)), play: (at, spb, bus) => e.notes?.forEach(n => Sound.note(M.TUNE[n.s] + n.f, {at, dur: e.dur * spb * (o.ring ? 4 : 1), vol: .55, tech: n.tech, bus}))}))});
    });
  },
  lesson(l) {
    if (!S.whole) return guided(l);
    const i = LESSONS.indexOf(l), nx = LESSONS[i + 1], pv = LESSONS[i - 1], [q, as, why] = l.q, turn = l.id.length % 3, order = [0,1,2].map(k => (k + turn) % 3);
    view.innerHTML = `<section class="band sky"><p><a href="#learn">Course</a> / ${l.unit.t}</p><h1 style="margin:8px 0 10px">${esc(l.t)}</h1><p style="font-size:18px">${esc(l.g)} About ${l.m} minutes.</p><button class="ghost" id="mode">Go step by step</button></section>
      <div class="band lesson"><div class="stack"><ol>${l.s.map(s => `<li>${esc(s)}</li>`).join('')}</ol><div class="watch"><h3>Common mistake</h3><p style="margin-top:6px">${esc(l.x)}</p></div></div><div class="ws"></div></div>
      <section class="band pale"><div class="two"><div class="quiz"><h2>Quick check</h2><p style="margin-top:10px">${esc(q)}</p>${order.map(k => `<button data-k="${k}">${esc(as[k])}</button>`).join('')}<p class="msg" role="status" style="margin-top:12px"></p></div>
      <div class="stack"><h2>Finished?</h2><p>Mark it done when you can play it slowly without stopping. You can come back to it at any time.</p><div class="row"><button class="go" id="done"></button>${nx ? `<a class="btn" href="#l-${nx.id}">Next: ${esc(nx.t)}</a>` : '<a class="btn" href="#learn">Back to the course</a>'}</div>${pv ? `<p><a href="#l-${pv.id}">Previous: ${esc(pv.t)}</a></p>` : ''}</div></div></section>`;
    $('#mode').onclick = () => { S.whole = false; save(); route(true); scrollTo(0, 0); };
    $('.ws', view).append(...l.w.map(widget));
    $$('.quiz button', view).forEach(b => b.onclick = () => { const ok = b.dataset.k === '0'; b.className = ok ? 'yes' : 'no'; $('.quiz .msg', view).textContent = ok ? 'Right. ' + why : 'Not that one. Try again.'; if (ok) $$('.quiz button', view).forEach(x => x.disabled = true); });
    const d = $('#done'), lab = () => { d.textContent = isDone(l.id) ? 'Done. Undo?' : 'Mark as done'; d.classList.toggle('go', !isDone(l.id)); }; lab();
    d.onclick = () => { setDone(l.id, !isDone(l.id)); lab(); say(isDone(l.id) ? 'Lesson marked done' : 'Lesson marked not done'); };
  },
  jam() {
    const groups = [...new Set(Object.values(Jam.JAMS).map(j => j.g))];
    view.innerHTML = `<section class="band"><h1>Backing tracks</h1><p style="margin:10px 0 22px">Pick a style and solo over it. The neck shows which notes belong to the chord you are hearing.</p><div class="w" id="player"></div></section>
      <section class="band pale"><h2 style="margin-bottom:18px">Choose a style</h2><div class="jams">${groups.map(g => `<div><h3>${g}</h3>${Object.entries(Jam.JAMS).filter(([, j]) => j.g === g).map(([id, j]) => `<button data-j="${id}" aria-pressed="${id === S.jam.id}"><span>${j.n}</span><span>${j.bpm}</span></button>`).join('')}</div>`).join('')}</div></section>`;
    jamWidget($('#player'), S.jam, save);
    $$('[data-j]', view).forEach(b => b.onclick = () => { halt(); const j = Jam.JAMS[b.dataset.j]; Object.assign(S.jam, {id: b.dataset.j, key: j.key, bpm: j.bpm, scale: ''}); save(); $$('[data-j]', view).forEach(x => x.setAttribute('aria-pressed', x === b)); jamWidget($('#player'), S.jam, save); $('#player').scrollIntoView({block: 'start'}); $('#player .go').click(); });
  },
  chords() {
    view.innerHTML = `<section class="band"><h1>Chord library</h1><p style="margin:10px 0 20px">Choose a root and a type. Tap a box to hear it.</p><div class="stack"><div class="pick" id="roots" role="group" aria-label="Root"></div><div class="pick" id="quals" role="group" aria-label="Chord type"></div></div></section><section class="band pale big" id="res" aria-live="polite"></section>`;
    const go = () => {
      const c = S.chord, q = M.QUALITIES[c.q];
      $('#roots').innerHTML = M.ROOTS.map(r => `<button data-r="${r}" aria-pressed="${r === c.root}">${r}</button>`).join('');
      $('#quals').innerHTML = Object.keys(M.QUALITIES).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(k => `<button data-q="${k}" aria-pressed="${k === c.q}">${k || 'major'}</button>`).join('');
      $('#res').innerHTML = `<h2>${c.root}${c.q}</h2><p style="margin:8px 0 18px">${q.n}. Notes: ${q.i.map(i => M.spell(c.root, i, /#|aug/.test(c.q))).join(', ')}.</p><div class="boxes">${M.voicings(c.root + c.q).map(boxBtn).join('')}</div>`;
    };
    const ORDER = ['','m','5','7','maj7','m7','m7b5','dim7','6','m6','6/9','9','m9','maj9','13','7b9','7#9','7#5#9','sus2','sus4','add9','aug'];
    go(); $('#roots').parentElement.onclick = e => { const b = e.target.closest('button'); if (!b) return; const at = b.dataset.r ? `[data-r="${b.dataset.r}"]` : `[data-q="${b.dataset.q}"]`; if (b.dataset.r) S.chord.root = b.dataset.r; else S.chord.q = b.dataset.q; save(); go(); $(at, view).focus(); };
  },
  scales() {
    const s = S.sc;
    view.innerHTML = `<section class="band"><h1>Scale explorer</h1><div class="row" style="margin:18px 0"><label class="fld" for="sr">Root <select id="sr">${opts(M.ROOTS.map(r => [r, r]), s.root)}</select></label><label class="fld" for="ss">Scale <select id="ss">${opts(Object.entries(M.SCALES).map(([k, v]) => [k, v.n]), s.id)}</select></label><button class="go">Hear it</button><button id="lab"></button></div><p id="use" style="margin-bottom:18px"></p><div class="nk"></div></section>
      <section class="band pale"><h2>One position at a time</h2><p style="margin:8px 0 14px">Limit the neck to a few frets while you learn. Then move up.</p><div class="pick" id="pos"></div></section>`;
    let lo = 0, hi = 15, nk; const b = $('.go', view), dots = () => scaleDots(s.root, s.id, lo, hi, {degrees: s.deg});
    const go = () => { halt(); nk = neck($('.nk', view), {lo: 0, hi: 15, dots: dots(), onTap: pluck}); $('#lab').textContent = s.deg ? 'Show note names' : 'Show scale numbers'; $('#use').textContent = `${M.SCALES[s.id].use} Notes: ${M.SCALES[s.id].i.map(i => M.spell(s.root, i)).join(', ')}.`; $('#pos').innerHTML = [[0,15],[0,3],[2,5],[5,8],[7,10],[9,12],[12,15]].map(([a, z]) => `<button data-p="${a}-${z}" aria-pressed="${a === lo && z === hi}">${z - a > 9 ? 'Whole neck' : `Frets ${a}–${z}`}</button>`).join(''); save(); };
    go(); $('#sr').onchange = e => { s.root = e.target.value; go(); }; $('#ss').onchange = e => { s.id = e.target.value; go(); }; $('#lab').onclick = () => { s.deg = !s.deg; go(); };
    $('#pos').onclick = e => { const p = e.target.dataset.p; if (p) { [lo, hi] = p.split('-').map(Number); go(); $(`[data-p="${p}"]`).focus(); } };
    b.onclick = () => b.textContent === 'Stop' ? halt() : lo === 0 && hi === 15 ? playScale(s.root, s.id, 5, 9, nk, dots, b) : playScale(s.root, s.id, lo, hi, nk, dots, b);
  },
  tune() {
    const m = S.met, N = ['E','A','D','G','B','E'];
    view.innerHTML = `<section class="band sky"><h1>Tuner</h1><div class="two" style="margin-top:18px"><div class="dial"><div class="nt" id="nt">E</div><div class="scale" aria-hidden="true"><i></i></div><p id="hint" role="status" style="margin:10px auto 14px">Use the microphone, or tune by ear with the string buttons.</p><button class="go" id="mic">Use microphone</button></div>
      <div class="stack"><h3>Tune by ear</h3><p>Tap a string, then match it. Tap again to stop.</p><div class="pick" id="ref">${N.map((n, i) => `<button data-s="${i}" aria-pressed="false">${6-i}: ${n}</button>`).join('')}</div></div></div></section>
      <section class="band"><h2>Metronome</h2><div class="stack" style="margin-top:16px"><div class="beats" aria-hidden="true"></div><div class="row"><button class="go" id="mp">Start</button><button id="tap">Tap tempo</button><label class="fld" for="mb">Tempo <input type="range" id="mb" min="30" max="240" value="${m.bpm}"><output id="mo">${m.bpm}</output></label></div>
      <div class="row"><label class="fld" for="mn">Beats in a bar <select id="mn">${opts([2,3,4,5,6,7].map(x => [x, x]), m.n)}</select></label><label class="fld" for="ms">Click on <select id="ms">${opts([[1,'the beat'],[2,'eighths'],[3,'triplets'],[4,'sixteenths'],[0,'2 and 4 only (jazz)']], m.sub)}</select></label></div></div></section>`;
    // tuner
    let stream, raf, node, live = false; const micOff = () => { live = false; stream?.getTracks().forEach(t => t.stop()); stream = null; node?.disconnect(); node = null; cancelAnimationFrame(raf); if ($('#mic')) $('#mic').textContent = 'Use microphone'; };
    cleanup = micOff;
    $('#mic').onclick = async () => {
      if (live) { micOff(); $('#hint').textContent = 'Microphone off.'; return; }
      halt(); const hint = $('#hint');
      try {
        const ctx = Sound.init(); const got = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
        if (!hint.isConnected) return got.getTracks().forEach(t => t.stop());
        stream = got; live = true; node = ctx.createMediaStreamSource(stream); const an = ctx.createAnalyser(); an.fftSize = 4096; node.connect(an); const buf = new Float32Array(4096); let last = 0; const hist = [];
        $('#mic').textContent = 'Stop listening'; hint.textContent = 'Listening. Play one string.';
        const loop = t => {
          if (!live) return; raf = requestAnimationFrame(loop); if (t - last < 90) return; last = t;
          an.getFloatTimeDomainData(buf); const f = Sound.detect(buf, ctx.sampleRate); if (!f) return;
          hist.push(f); if (hist.length > 5) hist.shift(); const mid = [...hist].sort((a, b) => a - b)[hist.length >> 1], semi = 69 + 12 * Math.log2(mid / 440);
          let s = 0; M.TUNE.forEach((x, i) => { if (Math.abs(x - semi) < Math.abs(M.TUNE[s] - semi)) s = i; });
          const cents = (semi - M.TUNE[s]) * 100; $('#nt').textContent = N[s]; $('.scale i').style.left = 50 + Math.max(-50, Math.min(50, cents)) + '%';
          const msg = `String ${6-s}: ` + (Math.abs(cents) <= 5 ? 'in tune' : cents < 0 ? 'too low, tighten it' : 'too high, loosen it'); if (hint.textContent !== msg) hint.textContent = msg;
        }; raf = requestAnimationFrame(loop);
      } catch (e) { micOff(); hint.textContent = e.name === 'NotFoundError' ? 'No microphone was found. Tune by ear with the string buttons.' : 'The microphone is not available here. Tune by ear with the string buttons.'; }
    };
    $('#ref').onclick = e => { const b = e.target.closest('button'); if (!b) return; const on = b.getAttribute('aria-pressed') === 'true'; micOff(); halt(); if (on) return; const s = +b.dataset.s; own(() => b.setAttribute('aria-pressed', false)); b.setAttribute('aria-pressed', true); $('#nt').textContent = N[s]; $('.scale i').style.left = '50%'; $('#hint').textContent = `Match string ${6-s} to this note.`; Sound.start({bpm: 60, beats: 2.5, events: [{t: 0, play: (at, spb, bus) => Sound.note(M.TUNE[s], {at, dur: 2.4, vol: .8, bus})}], onEnd: () => {}}); };
    // metronome
    let on = null; const lights = () => { $('.beats').innerHTML = '<i></i>'.repeat(m.n); }; lights();
    const off = () => { on = null; if ($('#mp')) { $('#mp').textContent = 'Start'; $$('.beats i').forEach(x => x.classList.remove('on')); } };
    const go = () => { micOff(); own(off); const ev = []; for (let b = 0; b < m.n; b++) { ev.push({t: b, show: () => $$('.beats i').forEach((x, k) => x.classList.toggle('on', k === b)), play: (at, s, bus) => { if (m.sub || b % 2) Sound.drum[b ? 't' : 'T'](at, 1.3, bus); }}); for (let k = 1; k < m.sub; k++) ev.push({t: b + k / m.sub, play: (at, s, bus) => Sound.drum.h(at, 1.6, bus)}); } on = Sound.start({events: ev, beats: m.n, bpm: m.bpm, onEnd: off}); $('#mp').textContent = 'Stop'; };
    const tempo = v => { m.bpm = Math.max(30, Math.min(240, Math.round(v))); $('#mb').value = m.bpm; $('#mo').textContent = m.bpm; if (on) on.bpm = m.bpm; save(); };
    $('#mp').onclick = () => on ? halt() : go(); $('#mb').oninput = e => tempo(+e.target.value);
    $('#mn').onchange = e => { m.n = +e.target.value; save(); lights(); if (on) go(); }; $('#ms').onchange = e => { m.sub = +e.target.value; save(); if (on) go(); };
    let taps = []; $('#tap').onclick = () => { const t = performance.now(); if (taps.length && t - taps.at(-1) > 2000) taps = []; taps.push(t); taps = taps.slice(-6); if (taps.length > 1) tempo(60000 * (taps.length - 1) / (t - taps[0])); };
  },
  train() {
    view.innerHTML = `<section class="band"><h1>Ear and neck</h1><p style="margin-top:10px">Five minutes a day on these two games will help everything else you play.</p><div class="two" style="margin-top:26px">
      <div class="stack" id="ear"><h2>Name what you hear</h2><label class="fld" for="em">Listen for <select id="em">${opts([['i1','easy intervals'],['i2','all intervals'],['c1','major or minor'],['c2','seventh chords']], 'c1')}</select></label><div class="row"><button class="go" id="ep">Play sound</button></div><div class="ans"></div><p class="msg" role="status"></p><p class="sc"></p></div>
      <div class="stack" id="find"><h2>Find the note</h2><label class="fld" for="fm">Use <select id="fm">${opts([['0','string 6'],['1','string 5'],['01','strings 6 and 5'],['012345','the whole neck']], '01')}</select></label><p id="ask" style="font-size:22px;font-weight:650" role="status"></p><p class="msg" role="status"></p><p class="sc"></p></div></div></section><div class="band pale"><div class="nk"></div></div>`;
    const IV = {1:'Minor 2nd',2:'Major 2nd',3:'Minor 3rd',4:'Major 3rd',5:'Perfect 4th',6:'Tritone',7:'Perfect 5th',8:'Minor 6th',9:'Major 6th',10:'Minor 7th',11:'Major 7th',12:'Octave'};
    const SET = {i1:[3,4,5,7,12], i2:Object.keys(IV).map(Number), c1:['','m'], c2:['maj7','7','m7','m7b5','dim7']}, any = a => a[Math.floor(Math.random() * a.length)];
    const ear = $('#ear'), em = $('#em'); let cur, run = 0, tried = false;
    const nameOf = k => typeof k === 'number' ? IV[k] : M.QUALITIES[k].n, best = () => { $('.sc', ear).textContent = `In a row: ${run}. Best: ${S.best.ear}.`; };
    const sound = () => { const t = Sound.init().currentTime + .05; if (typeof cur.k === 'number') { [0, cur.k].forEach((x, i) => Sound.note(cur.r + x, {at: t + i * .7, dur: .8})); Sound.strum([cur.r, cur.r + cur.k], {at: t + 1.5, dur: 1.4}); } else Sound.strum(cur.g, {at: t, dur: 2, spread: .05, vol: .6}); };
    const fresh = () => { const k = any(SET[em.value]); cur = {k, r: 48 + Math.floor(Math.random() * 12)}; if (typeof k === 'string') cur.g = M.midis(any(M.voicings(any(M.ROOTS) + k).filter(v => v.form === 'A' || v.form === 'E' || v.form === 'J')).frets); tried = false; };
    const setup = () => { cur = null; $('.ans', ear).innerHTML = SET[em.value].map(k => `<button data-k="${k}">${nameOf(k)}</button>`).join(''); $('.msg', ear).textContent = ''; $('#ep').textContent = 'Play sound'; best(); };
    setup(); em.onchange = setup; $('#ep').onclick = () => { if (!cur) { fresh(); $('.msg', ear).textContent = 'What was that?'; $('#ep').textContent = 'Hear it again'; } sound(); };
    $('.ans', ear).onclick = e => { const k = e.target.dataset.k; if (k === undefined) return; const m = $('.msg', ear); if (!cur) { m.textContent = 'Press Play sound first.'; return; }
      if (k === String(cur.k)) { if (!tried) { run++; if (run > S.best.ear) { S.best.ear = run; save(); } } m.textContent = `Yes, ${nameOf(cur.k).toLowerCase()}. Press Play sound for the next one.`; cur = null; $('#ep').textContent = 'Play sound'; } else { run = 0; tried = true; m.textContent = `Not ${nameOf(typeof cur.k === 'number' ? +k : k).toLowerCase()}. Listen again.`; } best(); };
    const F = $('#find'); let want, fr = 0; const score = () => { $('.sc', F).textContent = `In a row: ${fr}. Best: ${S.best.neck}.`; };
    const ask = () => { const s = +any([...$('#fm').value]), nat = [0,2,4,5,7,9,11]; let p; do p = any(nat); while (want && want.p === p && want.s === s); want = {s, p}; $('#ask').textContent = `Tap ${M.noteName(p)} on string ${6 - s}`; };
    const nk = neck($('.nk', view), {lo: 0, hi: 12, onTap: (s, f) => {
      pluck(s, f); const p = M.mod(M.TUNE[s] + f), ok = s === want.s && p === want.p, m = $('.msg', F);
      nk.set([{s, f, label: M.noteName(p), cls: ok ? 'tone' : 'hit'}]);
      if (ok) { fr++; if (fr > S.best.neck) { S.best.neck = fr; save(); } m.textContent = `Yes, ${M.noteName(p)}.`; ask(); } else { fr = 0; m.textContent = s !== want.s ? `That is string ${6 - s}. Look for string ${6 - want.s}.` : `That is ${M.noteName(p)}. Try again.`; } score();
    }}); ask(); score(); $('#fm').onchange = () => { want = null; ask(); };
  }
};

/* ---------- routing and start ---------- */
let cleanup = null, here = null;
const route = (keep) => {
  const h = location.hash.slice(1), l = h.startsWith('l-') && LESSONS.find(x => 'l-' + x.id === h), pg = l ? 'lesson' : pages[h] && h !== 'lesson' ? h : 'learn';
  halt(); cleanup?.(); cleanup = null; pages[pg](l);
  $$('.top nav a').forEach(a => { if (a.hash.slice(1) === (l ? 'learn' : pg)) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({block: 'nearest', inline: 'nearest'}); } else a.removeAttribute('aria-current'); });
  if (keep !== true) { scrollTo(0, 0); if (here !== null) view.focus({preventScroll: true}); } here = h;
};
const start = data => {
  merge(data); $('#lefty').checked = S.lefty; route(true);
  $('#lefty').onchange = e => { S.lefty = e.target.checked; save(); route(true); };
  addEventListener('hashchange', route);
  sync();
};
// Signed-in viewers of the published page keep their progress on every device. The newer mark wins.
const sync = async () => {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return; const col = db.collection('data/users/' + id), snap = await col.get(); mine = col; let changed = false;
    const seen = {}; for (const d of snap.docs) { const v = d.data(); seen[d.id] = v; if (LESSONS.some(l => l.id === d.id) && typeof v.at === 'number' && v.at > (S.done[d.id]?.at || 0)) { S.done[d.id] = {on: !!v.on, at: v.at}; changed = true; } }
    if (!snap.metadata?.fromCache) for (const k in S.done) if (S.done[k].at > (seen[k]?.at || 0)) await col.doc(k).set(S.done[k]);
    if (changed) { save(); if (!Sound.playing && !location.hash.startsWith('#l-') && (!location.hash || location.hash === '#learn')) route(true); }
  } catch {}
};
window.claude?.hot?.snapshot?.(() => JSON.parse(JSON.stringify(S)));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
