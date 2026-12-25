// Written music on one staff, reading games, and the oud's maqam and rhythm tools. Uses the tools of app.js, passed in as `A`.
/* Score notation, on top of the note names of phrase.js. A note without * lasts one quarter note.
   C4*2          a half note           Bb4  F#5  Eh4   flat, sharp, half flat      r*1  a rest
   C4*1;.,p      marks after ;         .  staccato   >  accent   -  tenuto   ^  fermata   _  tie to the next note   (  )  slur
                                       pp p mp mf f ff   <  louder until !   }  softer until !   3  triplet   @Am7  chord   =Fine  text
   |  |:  :|  ||  |.   bar lines       [1  [2  endings */
globalThis.Score = A => {
const M = Music, {T, both, sol} = School, {S, $, $$, esc, opts, deck, halt, own, save, nn, neck, pluck, where, tuning, teacher, setTab} = A, K = x => x;
const NAT = {C:0, D:2, E:4, F:5, G:7, A:9, B:11}, ALT = {'':0, '#':1, b:-1, h:-.5, t:.5}, SHOW = {'':'', '#':'#', b:'b', h:'½♭', t:'½♯'};
const parse = src => {
  const notes = [], bars = [{t: 0}]; let t = 0;
  for (const tok of src.trim().split(/\s+/)) {
    if (/^(\|\|?|\|:|:\||\|\.)$/.test(tok)) { const b = bars.at(-1); if (tok === '|:' && t === b.t) { b.rs = true; continue; } b.end = tok; b.len = t - b.t; bars.push({t, rs: tok === '|:'}); continue; }
    if (/^\[\d$/.test(tok)) { bars.at(-1).volta = tok[1]; continue; }
    const [body, ...mk] = tok.split(';'), [n, d] = body.split('*'), marks = mk.join(';').split(',').filter(Boolean), dur = (d ? +d : 1); if (!(dur > 0)) throw Error('Bad duration ' + tok);
    const e = {t, dur, marks, bar: bars.length - 1, ms: [], hs: []};
    if (n !== 'r') for (const x of n.split('+')) { const m = x.match(/^([A-G])([#bht]?)(\d)$/); if (!m) throw Error('Bad note ' + tok); e.hs.push({l: m[1], a: m[2], o: +m[3], step: 'CDEFGAB'.indexOf(m[1]) + 7 * m[3], m: 12 * (+m[3] + 1) + NAT[m[1]] + ALT[m[2]], name: m[1] + SHOW[m[2]]}); }
    e.ms = e.hs.map(h => h.m); notes.push(e); t = Math.round((t + dur) * 1e4) / 1e4;
  }
  const b = bars.at(-1); if (t > b.t) b.len = t - b.t; else bars.pop();
  return {notes, bars, beats: t};
};
const KEYS = {'#':'FCGDAEB', b:'BEADGCF'}, sig = k => { const s = {}; for (let i = 0; i < Math.abs(k); i++) s[KEYS[k > 0 ? '#' : 'b'][i]] = k > 0 ? '#' : 'b'; return s; };
const G = 7.5;   // half the space between two lines
/* o: {clef:'g'|'f', key, ts:[4,4]|null, names, perc, cols} */
const draw = (box, p, o = {}) => {
  const f = o.clef === 'f', top = f ? 26 : 38, key = o.key || 0, ts = o.ts, W = Math.max(280, box.clientWidth), left = 42 + Math.abs(key) * 11 + (ts ? 24 : 0), n = p.bars.length;
  const cnt = p.bars.map((b, i) => p.notes.filter(x => x.bar === i).length), wide = p.notes.some(x => x.marks.some(m => /^[@=]/.test(m))), sp = p.bars.map((b, i) => Phrase.spread(p.notes.filter(x => x.bar === i).map(x => x.t - b.t), b.len)), need = Math.max(...sp.map((x, i) => Math.max(cnt[i] * (wide ? 30 : 24), 20 / x.min))) + 30;
  const cols = o.cols || Math.max(1, Math.min(4, n, Math.floor((W - left - 8) / Math.max(need, 110)))), rows = Math.ceil(n / cols), bw = (W - left - 8) / cols, all = p.notes.flatMap(x => x.hs.map(z => z.step)), hiS = Math.max(top, ...all), loS = Math.min(top - 8, ...all), mk = p.notes.flatMap(x => x.marks), tall = p.bars.some(b => b.volta) || mk.some(m => /^[=^]/.test(m)), dynm = mk.some(m => /^(pp?|m[pf]|ff?|<|})$/.test(m));
  // Each row is only as tall as its notes need.
  const Y0 = Math.max(tall ? 58 : 38, (hiS - top) * G + 40) + (mk.some(m => m[0] === '@') ? 8 : 0), rowH = Y0 + (top - loS) * G + (dynm ? 46 : 34); let h = '';
  const Y = (r, s) => r * rowH + Y0 + (top - s) * G, X = x => { const b = p.bars[x.bar], c = x.bar % cols; return left + c * bw + 20 + sp[x.bar].at(x.t - b.t) * (bw - 26); };
  const glyph = (a, x, y, cls = 'acc2') => a === 'h' ? `<path class="stem" d="M${x-3} ${y-13}V${y+5}C${x+7} ${y-1} ${x+4} ${y-7} ${x-3} ${y-2}M${x-8} ${y-6}L${x+4} ${y-11}"/>` : a === 't' ? `<path class="stem" d="M${x} ${y-9}V${y+9}M${x-5} ${y-1}L${x+5} ${y-5}M${x-5} ${y+5}L${x+5} ${y+1}"/>` : `<text class="${cls}" x="${x}" y="${y}">${{'#':'♯', b:'♭', n:'♮'}[a]}</text>`;
  for (let r = 0; r < rows; r++) {
    const k = Math.min(cols, n - r * cols), end = left + k * bw, y = i => Y(r, top - i * 2);
    h += [0,1,2,3,4].map(i => `<line x1="6" x2="${end}" y1="${y(i)}" y2="${y(i)}"/>`).join('') + (o.perc ? '' : `<text class="clef" x="21" y="${f ? y(1) : y(3)}">${f ? '𝄢' : '𝄞'}</text>`) + `<line class="bar" x1="6" x2="6" y1="${y(0)}" y2="${y(4)}"/>`;
    const ks = f ? {'#':[24,21,25,22,19,23,20], b:[20,23,19,22,18,21,17]} : {'#':[38,35,39,36,33,37,34], b:[34,37,33,36,32,35,31]};
    for (let i = 0; i < Math.abs(key); i++) h += glyph(key > 0 ? '#' : 'b', 44 + i * 11, Y(r, ks[key > 0 ? '#' : 'b'][i]), 'acc2');
    if (ts && !r) h += `<text class="ts" x="${left - 12}" y="${y(1)}">${ts[0]}</text><text class="ts" x="${left - 12}" y="${y(3)}">${ts[1]}</text>`;
    for (let c = 0; c < k; c++) { const b = p.bars[r * cols + c], x = left + (c + 1) * bw, x0 = left + c * bw, dots = q => `<circle class="full" cx="${q}" cy="${y(1.5)}" r="2.6"/><circle class="full" cx="${q}" cy="${y(2.5)}" r="2.6"/>`, thick = q => `<rect class="full" x="${q}" y="${y(0)}" width="4" height="${8*G}"/>`;
      h += `<line class="bar" x1="${x}" x2="${x}" y1="${y(0)}" y2="${y(4)}"/>`; if (b.end === ':|' || b.end === '|.') h += thick(x - 1) + `<line class="bar" x1="${x-5}" x2="${x-5}" y1="${y(0)}" y2="${y(4)}"/>`; if (b.end === ':|') h += dots(x - 11); if (b.end === '||') h += `<line class="bar" x1="${x-4}" x2="${x-4}" y1="${y(0)}" y2="${y(4)}"/>`;
      if (b.rs) h += thick(x0 - 1) + `<line class="bar" x1="${x0+6}" x2="${x0+6}" y1="${y(0)}" y2="${y(4)}"/>` + dots(x0 + 11);
      if (b.volta) h += `<path class="stem" d="M${x0+4} ${y(0)-18}V${y(0)-34}H${x-6}"/><text class="sub" x="${x0+13}" y="${y(0)-25}">${b.volta}.</text>`; }
  }
  // beams join notes shorter than a beat inside the same beat
  const beat = ts?.[1] === 8 ? 1.5 : 1, groups = []; let g = null;
  p.notes.forEach((x, i) => { const k = x.bar + ':' + Math.floor((x.t - p.bars[x.bar].t) / beat + 1e-4); if (x.ms.length && x.dur < 1) { if (g && g.k === k && g.m.at(-1) === i - 1) g.m.push(i); else groups.push(g = {k, m: [i]}); } else g = null; });
  const mid = top - 4, beam = {}; groups.forEach(q => { if (q.m.length < 2) { if (p.notes[q.m[0]].marks.includes('3')) q.solo = 1; return; } const r = Math.floor(p.notes[q.m[0]].bar / cols), ss = q.m.flatMap(i => p.notes[i].hs.map(z => z.step)), up = o.perc || ss.reduce((a, b) => a + b, 0) / ss.length < mid, end = up ? Y(r, Math.max(...ss)) - 30 : Y(r, Math.min(...ss)) + 30, dx = up ? 8.8 : -8.8; q.m.forEach(i => beam[i] = {up, end});
    const x1 = X(p.notes[q.m[0]]) + dx, x2 = X(p.notes[q.m.at(-1)]) + dx, s2 = up ? 7 : -7; h += `<path class="beam" d="M${x1} ${end}H${x2}"/>`;
    q.m.forEach((i, j) => { const nx = q.m[j + 1], a = p.notes[i].dur <= .25, x = X(p.notes[i]) + dx; if (a && nx != null && p.notes[nx].dur <= .25) h += `<path class="beam" d="M${x} ${end + s2}H${X(p.notes[nx]) + dx}"/>`; else if (a && !(j && p.notes[q.m[j-1]].dur <= .25)) h += `<path class="beam" d="M${x} ${end + s2}h${j ? -8 : 8}"/>`; });
    if (p.notes[q.m[0]].marks.includes('3')) h += `<text class="sub" x="${(x1 + x2) / 2}" y="${end + (up ? -10 : 12)}">3</text>`; });
  const base = sig(key); let bar = -1, acc = {}, slur = null, hair = null;
  p.notes.forEach((x, i) => {
    const r = Math.floor(x.bar / cols), cx = X(x), y = s => Y(r, s), has = m => x.marks.includes(m); let s = '';
    if (x.bar !== bar) { bar = x.bar; acc = {...base}; }
    if (!x.ms.length) s = `<rect class="hl" x="${cx-12}" y="${y(top)}" width="24" height="${8*G}" rx="6"/><text class="rest" x="${x.dur >= p.bars[x.bar].len ? left + (x.bar % cols + .5) * bw : cx}" y="${y(mid) + (x.dur >= 2 ? -1 : 0)}">${x.dur >= 3 || x.dur >= p.bars[x.bar].len && x.dur > 2 ? '𝄻' : x.dur >= 2 ? '𝄼' : x.dur >= 1 ? '𝄽' : x.dur >= .5 ? '𝄾' : '𝄿'}</text>` + ([3, 1.5, .75].includes(x.dur) && p.bars[x.bar].len !== x.dur ? `<circle class="full" cx="${cx+12}" cy="${y(mid + 1)}" r="2.3"/>` : '');
    else {
      const ss = x.hs.map(z => z.step), lo = Math.min(...ss), hi = Math.max(...ss), open = x.dur >= 2, bm = beam[i], up = bm ? bm.up : o.perc || (lo + hi) / 2 < mid;
      s += `<rect class="hl" x="${cx-13}" y="${y(hi)-13}" width="26" height="${y(lo)-y(hi)+26}" rx="7"/>`;
      for (let q = top + 2; q <= hi; q += 2) s += `<path class="led" d="M${cx-13} ${y(q)}h26"/>`; for (let q = top - 10; q >= lo; q -= 2) s += `<path class="led" d="M${cx-13} ${y(q)}h26"/>`;
      let was = -9, sh = false; [...x.hs].sort((a, b) => a.step - b.step).forEach(z => { sh = z.step - was === 1 && !sh; was = z.step; const nx = cx + (sh ? 17 : 0), ny = y(z.step); s += `<ellipse class="${open ? 'open' : 'full'}" cx="${nx}" cy="${ny}" rx="9.8" ry="7.2"/>`; if (o.names) s += `<text class="lt ${open ? 'dk2' : ''}" x="${nx}" y="${ny+.5}">${z.l}</text>`; const id = z.l + z.o, cur = acc[id] ?? acc[z.l] ?? ''; if (!o.perc && cur !== z.a) { s += glyph(z.a || 'n', cx - 18, ny); acc[id] = z.a; } });
      if (x.dur < 4) { const sx = cx + (up ? 8.8 : -8.8), y1 = up ? y(lo) : y(hi), y2 = bm ? bm.end : up ? y(hi) - 34 : y(lo) + 34; s += `<path class="stem" d="M${sx} ${y1}V${y2}"/>`; if (!bm && x.dur < 1) for (let f = 0; f < (x.dur <= .25 ? 2 : 1); f++) s += `<path class="flag" d="M${sx} ${y2 + (up ? f*8 : -f*8)}q3 ${up ? 8 : -8} 9 ${up ? 13 : -13}"/>`; }
      if ([6, 3, 1.5, .75].includes(x.dur)) s += `<circle class="full" cx="${cx+16}" cy="${y(hi % 2 ? hi : hi + 1)}" r="2.4"/>`;
      const by = up ? y(lo) + 14 : y(hi) - 14; if (has('.')) s += `<circle class="full" cx="${cx}" cy="${by}" r="2.4"/>`; if (has('-')) s += `<path class="stem" d="M${cx-6} ${by}h12"/>`; if (has('>')) s += `<path class="stem" d="M${cx-6} ${by-4}L${cx+6} ${by}L${cx-6} ${by+4}"/>`;
      if (has('^')) { const fy = Math.min(y(top) - 14, y(hi) - (up ? 46 : 18)); s += `<path class="stem" d="M${cx-9} ${fy}a9 9 0 0 1 18 0"/><circle class="full" cx="${cx}" cy="${fy-2}" r="2.2"/>`; }
      const arc = (a, b, dn, ya, yb) => `<path class="stem" d="M${a} ${ya}Q${(a+b)/2} ${(ya+yb)/2 + (dn ? 13 : -13)} ${b} ${yb}"/>`;
      if (has('_')) { const q = p.notes[i + 1], q2 = Math.floor(q.bar / cols); s += q2 === r ? arc(cx + 5, X(q) - 5, up, y(lo) + (up ? 10 : -10), y(lo) + (up ? 10 : -10)) : arc(cx + 5, cx + 28, up, y(lo) + (up ? 10 : -10), y(lo) + (up ? 10 : -10)); }
      if (has('(')) slur = {x: cx, y: y(lo), r}; if (has(')') && slur) { const low = Math.max(slur.y, y(lo)) + 14; if (slur.r === r) h += arc(slur.x, cx, true, slur.y + 11, y(lo) + 11 > low ? low : y(lo) + 11); slur = null; }
      const chord = x.marks.find(m => m[0] === '@'), tx = x.marks.find(m => m[0] === '='); if (chord) s += `<text class="ch" x="${cx}" y="${r * rowH + 12}">${esc(chord.slice(1))}</text>`; if (tx) s += `<text class="itx" x="${Math.min(cx, W - 40)}" y="${r * rowH + (chord ? 26 : 12)}">${esc(tx.slice(1).replaceAll('_', ' '))}</text>`;
    }
    const dyn = x.marks.find(m => /^(pp|p|mp|mf|f|ff)$/.test(m)), dy = r * rowH + rowH - 12; if (dyn) s += `<text class="dyn" x="${cx}" y="${dy}">${dyn}</text>`;
    if (has('<') || has('}')) hair = {x: cx + (dyn ? 16 : 0), up: has('<'), r}; if (has('!') && hair) { const e = cx - (dyn ? 16 : 0); if (hair.r === r) h += hair.up ? `<path class="stem" d="M${e} ${dy-5}L${hair.x} ${dy}L${e} ${dy+5}"/>` : `<path class="stem" d="M${hair.x} ${dy-5}L${e} ${dy}L${hair.x} ${dy+5}"/>`; hair = null; }
    h += `<g class="ev" data-i="${i}" data-b="${x.bar}">${s}</g>`;
  });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${rows * rowH}" role="img" aria-label="${esc(o.label || T('Sheet music'))}">${h}</svg>`;
  return $$('.ev', box);
};
const live = (box, fn) => { fn(); let last = box.clientWidth; new ResizeObserver(() => { if (Math.abs(box.clientWidth - last) > 4) { last = box.clientWidth; fn(); } }).observe(box); };
// Guitar, bass and oud sound one octave lower than they are written.
const heard = (m, clef) => m - (S.inst === 'piano' ? 0 : S.inst === 'bass' ? (clef === 'f' ? 12 : 24) : clef === 'f' ? 0 : 12);
const place = m => { if (S.inst === 'piano') return ''; const tn = tuning(); let best = null; tn.forEach((o, s) => { if (o == null) return; const f = m - o; if (f >= 0 && f <= 12 && (S.inst === 'oud' || f % 1 === 0) && (!best || f < best.f)) best = {s, f}; }); return best; };
const VOL = {pp:.2, p:.3, mp:.42, mf:.55, f:.7, ff:.85};
const scoreWidget = (host, w) => {
  const p = parse(w.src), unit = 4 / (w.ts?.[1] || 4), per = w.ts?.[0] || 4, order = w.order || p.bars.map((_, i) => i), n = p.bars.length; let names = !!w.names, els = [], reg = [0, 1e9], d; const steady = p.bars.every(b => Math.abs(b.len - per * unit) < 1e-3);
  host.innerHTML = `<h3>${esc(T(w.name))}</h3><div class="row seg2"><label class="fld"><input type="checkbox" class="sw1 nl"${names ? ' checked' : ''}> ${T('Letters in the notes')}</label></div><div class="tab score one"></div><p class="read">${T('Tap any note to hear it and see its name.')}</p><div class="co"></div><div class="dk"></div>`;
  const box = $('.score', host), vols = []; { let v = .55; p.notes.forEach((x, i) => { const y = x.marks.find(m => VOL[m]); if (y) v = VOL[y]; vols[i] = v; }); let a = -1; p.notes.forEach((x, i) => { if (x.marks.includes('<') || x.marks.includes('}')) a = i; if (x.marks.includes('!') && a >= 0) { for (let k = a; k < i; k++) vols[k] = vols[a] + (vols[i] - vols[a]) * (k - a) / (i - a); a = -1; } }); }
  const held = i => { let d = p.notes[i].dur; for (let k = i; p.notes[k].marks.includes('_'); k++) d += p.notes[k + 1].dur; return d; };
  const ring = (i, at, spb, bus) => { const x = p.notes[i]; if (!x.ms.length || (i && p.notes[i-1].marks.includes('_'))) return; const st = x.marks.includes('.'), dur = held(i) / unit * spb * (st ? .4 : 1) * (x.marks.includes('^') ? 1.6 : 1); x.ms.forEach(m => Sound.note(heard(m, w.clef), {at, dur, vol: Math.min(.9, vols[i] * (x.marks.includes('>') ? 1.35 : 1)) / Math.sqrt(x.ms.length), bus})); };
  const tell = i => { const x = p.notes[i]; if (!x.ms.length) return; const pl = x.ms.length === 1 && place(heard(x.ms[0], w.clef)); $('.read', host).textContent = x.hs.map(z => both(z.name)).join(' + ') + (pl ? ': ' + where(pl, true) : ''); };
  const dim = () => els.forEach(x => x.classList.toggle('off', +x.dataset.b < reg[0] || +x.dataset.b > reg[1])), go = () => { els = draw(box, p, {...w, names, label: T(w.name)}); dim(); }; live(box, go);
  box.onclick = e => { const g = e.target.closest('.ev'); if (!g || d.on) return; Sound.init(); ring(+g.dataset.i, 0, 60 / d.bpm); tell(+g.dataset.i); };
  $('.nl', host).onchange = e => { names = e.target.checked; go(); };
  const mark = i => els.forEach(x => x.classList.toggle('on', +x.dataset.i === i));
  d = deck($('.dk', host), {bpm: w.start || w.bpm, goal: w.bpm, per: steady ? per : Math.max(1, Math.round(p.beats / unit)), bars: steady ? order.length : 1, chips: !w.order, swing: w.swing, guitar: true, click: w.click, need: [], look: k => $(`.ev[data-b="${order[k]}"]`, box) || box, onRegion: (a, b) => { reg = [a, b]; dim(); }, onOff: () => mark(-1),
    events: () => order.flatMap((b, k) => p.notes.map((x, i) => [x, i]).filter(([x]) => x.bar === b).map(([x, i]) => ({t: ((steady ? k * per * unit : p.bars[b].t) + x.t - p.bars[b].t) / unit, play: (at, spb, bus) => d.guitar() && ring(i, at, spb, bus), show: () => { mark(i); tell(i); }})))});
  if (!w.nocoach) teacher.coach($('.co', host), {items: () => p.notes.map((x, i) => ({x, i})).filter(({x, i}) => x.ms.length && x.bar >= reg[0] && x.bar <= reg[1] && !(i && p.notes[i-1].marks.includes('_'))).map(({x, i}) => ({ms: x.ms.map(m => heard(m, w.clef)), names: x.hs.map(z => z.name), at: x.ms.length === 1 && place(heard(x.ms[0], w.clef)), bar: x.bar + 1, i})), show: (it, st) => els.forEach(e => { if (+e.dataset.i === it?.i) { e.classList.add('on'); e.classList.toggle('bad', st === 'bad'); } else e.classList.remove('on', 'bad'); })});
};

/* ---------- reading games ---------- */
const INT = {2:K('second'), 3:K('third'), 4:K('fourth'), 5:K('fifth'), 6:K('sixth'), 7:K('seventh'), 8:K('octave')};
const sightWidget = (host, w) => {
  const pool = w.notes.split(' '), goal = w.n || 10; let cur, last, k = 0, ok = 0, t0 = 0, miss = false, stop = null;
  host.innerHTML = `<h3>${T(w.mode === 'int' ? 'How far apart are they?' : 'Name the note')}</h3><div class="meet"><div class="chalk"><div class="tab score one sg"></div></div><div class="stack"><p class="cnt2"></p><div class="ans"></div><p class="msg" role="status"></p>${w.mode === 'int' ? '' : `<button class="lis">${T('Answer by playing it')}</button>`}</div></div>`;
  const msg = $('.msg', host), pick = () => pool[Math.floor(Math.random() * pool.length)], step = n => 'CDEFGAB'.indexOf(n[0]) + 7 * n.at(-1);
  const note = () => parse(cur).notes[0], paint = () => { draw($('.sg', host), parse(w.mode === 'int' ? cur.replace(' ', '*2 ') + '*2' : cur + '*4'), {clef: w.clef, key: w.key, cols: 1}); $('.cnt2', host).textContent = T('Note {a} of {b}', {a: Math.min(goal, k + 1), b: goal}); };
  const ask = () => { do { if (w.mode === 'int') { const a = pick(), c = pool.filter(x => { const d = Math.abs(step(x) - step(a)); return d >= 1 && d <= 7; }); cur = a + ' ' + c[Math.floor(Math.random() * c.length)]; } else cur = pick(); } while (cur === last && pool.length > 1); last = cur; miss = false; paint(); };
  const start = () => { k = ok = 0; t0 = Date.now(); ask(); };
  const right = () => { parse(cur).notes.forEach((x, i) => Sound.note(heard(x.ms[0], w.clef), {at: Sound.init().currentTime + .03 + i * .45, dur: 1.2, vol: .6})); if (!miss) ok++; k++; if (k >= goal) { const s = Math.round((Date.now() - t0) / 1000 / goal * 10) / 10; msg.textContent = T('{a} of {b} right first time, {s} seconds for each note.', {a: ok, b: goal, s}) + ' ' + (ok >= goal * .9 ? T(s < 3 ? 'You read like a musician.' : 'Very good. Now try to be faster.') : T('Go again. Look at the nearest note you know and count from it.')); k = ok = 0; t0 = Date.now(); } else msg.textContent = T('Right.') + ' ' + (w.mode === 'int' ? T(INT[+want()]) : both(note().hs[0].name)); setTimeout(() => host.isConnected && ask(), k ? 500 : 1800); };
  const want = () => w.mode === 'int' ? String(Math.abs(step(cur.split(' ')[1]) - step(cur.split(' ')[0])) + 1) : note().hs[0].l;
  $('.ans', host).innerHTML = w.mode === 'int' ? Object.entries(INT).map(([v, t]) => `<button data-n="${v}">${T(t)}</button>`).join('') : [...'CDEFGAB'].map(l => `<button data-n="${l}">${nn(l)}</button>`).join('');
  $('.ans', host).onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.n === want()) right(); else { miss = true; msg.textContent = T('Not that one.') + ' ' + (w.mode === 'int' ? T('Count both notes and every line and space between them.') : w.clef === 'f' ? T('Lines from the bottom: G B D F A. Spaces: A C E G.') : T('Lines from the bottom: E G B D F. Spaces: F A C E.')); } };
  const lis = $('.lis', host); if (lis) lis.onclick = async () => { if (stop) return halt(); own(() => { stop?.(); stop = null; lis.textContent = T('Answer by playing it'); }); lis.textContent = T('Stop listening'); stop = await teacher.listen({target: () => [heard(note().ms[0], w.clef)], right: () => right(), wrong: m => { miss = true; msg.textContent = T('I heard {n}. Try again.', {n: both(M.noteName(m))}); }, fail: t => { msg.textContent = t; halt(); }}); };
  requestAnimationFrame(start);
};
// Tap a rhythm in time. Every tap is compared with the written notes.
const clapWidget = (host, w) => {
  const p = parse(w.src.replace(/(^|\s)x/g, '$1B4')), unit = 4 / (w.ts?.[1] || 4), per = w.ts?.[0] || 4; let els, when = [], taps = [], on = false, bpm = w.bpm || 70;
  host.innerHTML = `<h3>${esc(T(w.name))}</h3><div class="tab score one"></div><div class="row"><button class="go st">${T('Start')}</button><button class="he">${T('Hear it')}</button><label class="fld">${T('Tempo')} <input type="range" min="40" max="140" value="${bpm}"><output>${bpm}</output></label></div><button class="pad">${T('Tap here')}</button><p class="msg" role="status">${T('Press Start. After the count, tap once for every note.')}</p>`;
  const box = $('.score', host), msg = $('.msg', host), padB = $('.pad', host); live(box, () => { els = draw(box, p, {ts: w.ts || [4,4], perc: true, label: T(w.name)}); });
  const hits = p.notes.map((x, i) => ({x, i})).filter(({x, i}) => x.ms.length && !(i && p.notes[i-1].marks.includes('_'))), paint = (i, c) => { const e = els[i]; if (e) { e.classList.remove('good', 'late', 'miss', 'on'); if (c) e.classList.add(c); } };
  const rng = $('input', host); rng.oninput = () => { bpm = +rng.value; $('output', host).textContent = bpm; };
  const run = sound => {
    halt(); when = []; taps = []; els.forEach((_, i) => paint(i)); const beats = p.beats / unit, ev = [];
    own(() => { on = false; padB.classList.remove('on'); $('.st', host).textContent = T('Start'); $('.he', host).textContent = T('Hear it'); }); if (sound) $('.he', host).textContent = T('Stop');
    for (let b = 0; b < beats; b++) ev.push({t: b, play: (at, s, bus) => Sound.drum[b % per ? 't' : 'T'](at, .8, bus)});
    hits.forEach(({x, i}) => ev.push({t: x.t / unit, play: (at, s, bus) => { when[i] = at; if (sound) Sound.drum.K(at, 1.6, bus); }, show: () => { if (sound) { els.forEach((_, k) => paint(k)); paint(i, 'on'); } }}));
    Sound.start({events: ev, beats: beats + .6, bpm, loop: false, countIn: per, onEnd: () => {}}); const me = Sound.playing, was = me.stop; me.stop = () => { was(); if (!sound && on && when.filter(Boolean).length === hits.length) judge(); on = false; };
    on = !sound; if (on) { padB.classList.add('on'); padB.focus({preventScroll: true}); $('.st', host).textContent = T('Stop'); } msg.textContent = sound ? '' : T('Get ready');
  };
  const judge = () => {
    const spb = 60 / bpm, free = [...taps]; let good = 0, late = 0, early = 0, missed = 0;
    for (const {i} of hits) { let k = -1; free.forEach((t, j) => { if (Math.abs(t - when[i]) < Math.min(.3, spb * .3) && (k < 0 || Math.abs(t - when[i]) < Math.abs(free[k] - when[i]))) k = j; }); if (k < 0) { missed++; paint(i, 'miss'); continue; } const d = free.splice(k, 1)[0] - when[i]; if (Math.abs(d) < Math.min(.11, spb * .16)) { good++; paint(i, 'good'); } else { d > 0 ? late++ : early++; paint(i, 'late'); } }
    const t = good === hits.length && !free.length ? T('Perfect. Every note was in time.') : [T('In time: {a} of {b}.', {a: good, b: hits.length}), early ? T('Early: {n}.', {n: early}) : '', late ? T('Late: {n}.', {n: late}) : '', missed ? T('Missed: {n}.', {n: missed}) : '', free.length ? T('Extra taps: {n}.', {n: free.length}) : ''].filter(Boolean).join(' ') + ' ' + T(early > late ? 'You are rushing. Wait for the click.' : late > early ? 'You are a little behind. Get ready before the click.' : 'Say the count aloud and go again.');
    msg.textContent = t; teacher.tell(t);
  };
  const tap = () => { if (!on || !Sound.ctx) return; taps.push(Sound.ctx.currentTime - (Sound.ctx.outputLatency || 0)); padB.classList.remove('hit'); void padB.offsetWidth; padB.classList.add('hit'); };
  padB.onpointerdown = e => { e.preventDefault(); tap(); }; padB.onkeydown = e => { if (e.repeat) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tap(); } };
  $('.st', host).onclick = () => on ? halt() : run(false); $('.he', host).onclick = e => e.target.textContent === T('Stop') ? halt() : run(true);
};

/* ---------- maqamat and rhythms ---------- */
const Q = M.MAQAM, R = M.IQA, HIT = {D:'D', T:'K', k:'l'}, home = root => { const p = M.pc(root), m = 36 + p; return m < 43 ? m + 12 : m; };
const degs = (root, i, n) => home(root) + i[M.mod(n - 1) % 7 >= 0 ? ((n - 1) % 7 + 7) % 7 : 0] + 12 * Math.floor((n - 1) / 7);
const spot = m => { const tn = tuning(); let s = 5; while (s && (tn[s] > m)) s--; return {s, f: m - tn[s], m}; };
const names7 = (root, i) => { const o = {}; M.spellScale(root, i).forEach((n, k) => o[M.mod(M.pc(root) + i[k])] = n); return o; };
const phrase = (id, root, k, {fifth} = {}) => { const q = Q[id], sp = names7(root, q.i), src = q.ph[k].split(' ').map(x => { if (x === '|') return x; const [n, d] = x.split('*'); return {ms: [degs(root, q.i, +n)], dur: d ? +d : .5}; }); let t = 0; const ns = src.filter(x => x !== '|').map(x => { const o = {...x, t, tech: x.dur >= 2 ? 't' : ''}; t += x.dur; return o; }); return {ns, sp, beats: t}; };
const phraseTab = (id, root, k, name) => { const x = phrase(id, root, k); return {k:'tab', name, bpm: 84, src: Phrase.toTab(x.ns, 'oud', 4), sp: x.sp}; };
const maqamDots = (id, root, {lo = 0, hi = 7, part, label = 'name', only} = {}) => { const q = Q[id], r = M.pc(root), nm = M.spellScale(root, q.i), out = [], h = home(root); for (let s = 0; s < 6; s++) for (let f = lo; f <= hi; f += .5) { const m = tuning()[s] + f, k = q.i.indexOf(M.mod(m - r)); if (k < 0) continue; const d = k + 1 + 7 * Math.round((m - h - q.i[k]) / 12); if (part === 'low' && (d < 1 || d > q.gh) || part === 'high' && (d < q.gh || d > 8) || only && !only.includes(d)) continue; out.push({s, f, m, label: label === 'name' ? nn(nm[k]) : k + 1, cls: k === 0 ? 'root' : k + 1 === q.gh ? 'tone' : ''}); } return out; };
const jinsLine = q => T('{a} below, {b} above. They meet on note number {n}, called the ghammaz.', {a: T(Q[q.jins[0].toLowerCase()].n), b: T(Q[q.jins[1].toLowerCase()].n), n: q.gh});
const maqamWidget = (host, w) => {
  const q = Q[w.id], root = w.root || q.root; let lab = 'name', drone = false; const seq = (w.part === 'low' ? [1,2,3,4,5].slice(0, q.gh) : w.part === 'high' ? [1,2,3,4,5,6,7,8].slice(q.gh - 1) : [1,2,3,4,5,6,7,8]);
  host.innerHTML = `<h3>${T('Maqam {m} on {n}', {m: T(q.n), n: both(root)})}</h3><p>${T(q.use)}</p><p>${jinsLine(q)}</p><div class="tab score one"></div><div class="row"><button class="go">${T('Hear it')}</button><button class="lb"></button><label class="fld"><input type="checkbox" class="sw1 dr"> ${T('Hold the home note')}</label></div><div class="nk"></div><div class="keys"><span><i style="background:#d92b2b"></i>${T('home')}</span><span><i style="background:#ffd23e"></i>${T('ghammaz, the second home')}</span></div>`;
  const nm = M.spellScale(root, q.i), base = home(root) + 12, src = seq.map(d => { const n = nm[(d - 1) % 7], m = degs(root, q.i, d) + 12, a = n.slice(1), nat = NAT[n[0]], o = Math.round((m - nat - ({'½♭':-.5,'½♯':.5,b:-1,'#':1}[a] || 0)) / 12) - 1; return n[0] + ({'½♭':'h','½♯':'t'}[a] ?? a) + o; }).join(' ');
  const box = $('.score', host); let els; live(box, () => { els = draw(box, parse(src), {names: true, cols: 1, label: T(q.n)}); });
  const dots = () => maqamDots(w.id, root, {part: w.part, label: lab}), nk = neck($('.nk', host), {lo: 0, hi: 7, dots: dots(), onTap: pluck}), b = $('.go', host), l = $('.lb', host), lt = () => { l.textContent = lab === 'name' ? T('Show scale numbers') : T('Show note names'); }; lt();
  l.onclick = () => { lab = lab === 'name' ? 'deg' : 'name'; lt(); nk.set(dots()); }; $('.dr', host).onchange = e => { drone = e.target.checked; };
  b.onclick = () => { if (b.textContent === T('Stop')) return halt(); const run = [...seq, ...seq.slice(0, -1).reverse()], ev = run.map((d, i) => ({t: i, play: (at, spb, bus) => Sound.note(degs(root, q.i, d), {at, dur: spb * 1.2, vol: .6, bus}), show: () => { const z = spot(degs(root, q.i, d)); nk.set(dots().map(x => x.s === z.s && x.f === z.f ? {...x, cls: 'hit'} : x)); els.forEach((x, k) => x.classList.toggle('on', seq[k] === d)); }}));
    if (drone) for (let t = 0; t < run.length; t += 4) ev.push({t, play: (at, spb, bus) => Sound.note(home(root) - 12, {at, dur: spb * 4, vol: .4, bus})});
    own(() => { b.textContent = T('Hear it'); nk.set(dots()); els.forEach(x => x.classList.remove('on')); }); b.textContent = T('Stop'); Sound.start({bpm: 96, beats: run.length + 1, loop: false, onEnd: () => halt(), events: ev}); };
};
const beatEvents = (id, on = () => true, vol = 1) => { const r = R[id]; return [...r.s].map((c, i) => c === '-' ? null : {t: i * r.cell, i, play: (at, s, bus) => on() && Sound.drum[HIT[c]](at, vol, bus)}).filter(Boolean); };
const iqaWidget = (host, w) => {
  const r = R[w.id], n = r.s.length, id = 'q' + Math.random().toString(36).slice(2, 7);
  host.innerHTML = `<h3>${T(r.n)}</h3><p>${T(r.use)}</p><div class="iqa" style="--n:${n <= 10 ? n : n / 2}" dir="ltr" lang="${School.lang}">${[...r.s].map((c, i) => `<button data-i="${i}" class="${c === 'D' ? 'dum' : c === 'T' ? 'tak' : ''}"${c === '-' ? ' disabled' : ''}>${c === 'D' ? T('dum') : c === 'T' ? T('tak') : '·'}</button>`).join('')}</div><div class="row"><label class="fld"><input type="checkbox" class="sw1 fl"> ${T('Add light notes between')}</label><label class="fld" for="${id}">${T('Home note')} <select id="${id}">${opts([['', T('none')], ...['C','D','E½♭','F','G','A','Bb'].map(x => [x, x])], w.root || '')}</select></label></div><div class="dk"></div>`;
  const cells = $$('.iqa button', host), fill = $('.fl', host), rt = $('select', host); cells.forEach((b, i) => b.onclick = () => { Sound.init(); Sound.drum[HIT[r.s[i]]](Sound.ctx.currentTime + .02, 1.2); });
  deck($('.dk', host), {bpm: Math.round((w.start || r.bpm * .8)), goal: r.bpm, per: r.per, bars: 1, chips: false, need: [], onOff: () => cells.forEach(c => c.classList.remove('on')),
    events: () => [...beatEvents(w.id, undefined, 1.3), ...[...r.s].map((c, i) => c === '-' && {t: i * r.cell, play: (at, s, bus) => fill.checked && Sound.drum.l(at, .8, bus)}).filter(Boolean), ...cells.map((_, i) => ({t: i * r.cell, show: () => cells.forEach((c, k) => c.classList.toggle('on', k === i))})), {t: 0, play: (at, spb, bus) => rt.value && Sound.note(home(rt.value) - 12, {at, dur: spb * r.per, vol: .38, bus})}]});
};
const PATH = [[K('Home'),K('Begin with the first three notes. Say little. Return to the red note.')],[K('The lower family'),K('Use all the notes up to the yellow one. Leave silence between phrases.')],[K('The second home'),K('Stay around the yellow note, the ghammaz. Rest on it, not on the red one.')],[K('The top'),K('Climb to the high home note. This is the strongest moment.')],[K('The way back'),K('Come down step by step and close with a clear ending on red.')]];
const taqsimWidget = (host, w) => {
  const q = Q[w.id], root = w.root || q.root, g = q.gh, zone = [[0,1,2,3],Array.from({length: g + 1}, (_, i) => i),[g-1,g,g+1,g+2],[g,g+1,g+2,g+3,8,9].filter((x, i, a) => a.indexOf(x) === i),[0,1,2,3,4,5,6,7,8]], ex = [0,0,1,1,2];
  host.innerHTML = `<h3>${T('A taqsim in {m}', {m: T(q.n)})}</h3><p>${T('Five parts, two bars each. The neck shows only the notes of the part you are in.')}</p><ol class="path">${PATH.map(([a], i) => `<li data-i="${i}"><i>${i + 1}</i>${T(a)}</li>`).join('')}</ol><p class="lead now2" role="status">${T(PATH[0][1])}</p><div class="nk"></div><div class="row"><label class="fld"><input type="checkbox" class="sw1 ex"${w.ex === false ? '' : ' checked'}> ${T('Hear an example')}</label><label class="fld"><input type="checkbox" class="sw1 rh"> ${T('With the wahda rhythm')}</label></div><div class="dk"></div>`;
  const li = $$('.path li', host), nk = neck($('.nk', host), {lo: 0, hi: 7, onTap: pluck}); let now = -1; const show = i => { if (i === now) return; now = i; li.forEach((x, k) => x.classList.toggle('on', k === i)); $('.now2', host).textContent = T(PATH[i][1]); nk.set(maqamDots(w.id, root, {only: zone[i]})); }; show(0); li.forEach((x, i) => x.onclick = () => { now = -1; show(i); });
  const ec = $('.ex', host), rh = $('.rh', host);
  deck($('.dk', host), {bpm: 60, goal: 66, per: 4, bars: 10, need: [], onOff: () => { now = -1; show(0); }, events: () => PATH.flatMap((_, i) => [{t: i * 8, show: () => show(i)}, ...[0, 4].map(t => ({t: i * 8 + t, play: (at, spb, bus) => { const d = i === 2 || i === 3 ? degs(root, q.i, g) : home(root); Sound.note(d - (d >= 48 ? 12 : 0), {at, dur: spb * 3.9, vol: .34, bus}); }})), ...[0, 4].flatMap(t => beatEvents('wahda', () => rh.checked, .8).map(e => ({...e, t: e.t + i * 8 + t}))), ...phrase(w.id, root, ex[i]).ns.map(x => ({t: i * 8 + x.t, play: (at, spb, bus) => ec.checked && Sound.note(x.ms[0], {at, dur: x.dur * spb * 1.05, vol: .58, tech: x.tech, bus}), show: () => { if (ec.checked) { const z = spot(x.ms[0]); nk.set(maqamDots(w.id, root, {only: zone[i]}).map(y => y.s === z.s && y.f === z.f ? {...y, cls: 'hit'} : y)); } }}))])});
};
return {parse, draw, scoreWidget, sightWidget, clapWidget, maqamWidget, iqaWidget, taqsimWidget, phraseTab, place, INT, PATH, spot, names7, home};
};
