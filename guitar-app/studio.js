// Piano staff and keyboard, chord cards for every instrument, and the style library page. Uses the tools of app.js, passed in as `A`.
globalThis.Studio = A => {
const M = Music, P = Phrase, {T, both} = School, {S, $, $$, view, esc, opts, deck, halt, own, save, nn, chordBox, jamWidget, tabWidget, neck, scaleDots, playScale, isDone, setDone, Lk, trio} = A;
const inst = () => S.inst;

/* ---------- keyboard ---------- */
const BLACK = [1,3,6,8,10], WHITE = m => !BLACK.includes(M.mod(m));
const keyboard = (host, {lo = 48, hi = 83, dots = [], onTap, small} = {}) => {
  if (small) { while (!WHITE(lo)) lo--; hi = Math.max(hi, lo + 18); while (!WHITE(hi)) hi++; } else { lo -= M.mod(lo); hi += 11 - M.mod(hi); } const w = 46, H = small ? 120 : 176, whites = []; for (let m = lo; m <= hi; m++) if (!BLACK.includes(M.mod(m))) whites.push(m);
  const X = m => { const b = BLACK.includes(M.mod(m)), i = whites.indexOf(b ? m - 1 : m); return b ? (i + 1) * w - 14 : i * w; }, W = whites.length * w;
  const key = m => { const b = BLACK.includes(M.mod(m)); return `<rect class="key ${b ? 'bk' : 'wk'}" data-m="${m}" x="${X(m)}" y="0" width="${b ? 28 : w}" height="${b ? H * .62 : H}" rx="4"/>`; };
  const all = []; for (let m = lo; m <= hi; m++) all.push(m);
  host.classList.add('neck', 'kb'); if (small) host.classList.add('small');
  host.innerHTML = `<svg viewBox="0 -2 ${W} ${H + 4}" style="${small ? '' : `min-width:${Math.min(W, whites.length * 34)}px`}" role="img" aria-label="${T('Piano keyboard')}">${whites.map(key).join('')}${all.filter(m => !whites.includes(m)).map(key).join('')}${small ? '' : whites.filter(m => M.mod(m) === 0).map(m => `<text class="oct" x="${X(m) + w / 2}" y="${H - 9}">C${m / 12 - 1}</text>`).join('')}<g class="dots"></g></svg>`;
  const g = $('.dots', host), set = ds => { g.innerHTML = ds.filter(d => d.m >= lo && d.m <= hi).map(d => { const b = BLACK.includes(M.mod(d.m)), x = X(d.m) + (b ? 14 : w / 2), y = b ? H * .46 : H * .74, r = b ? 13 : 16; return `<circle class="dot ${d.cls || ''}" cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y}"${String(d.label ?? '').length > 2 ? ' class="long"' : ''}>${d.label ?? ''}</text>`; }).join(''); };
  set(dots); if (onTap) host.onclick = e => { const k = e.target.closest('.key'); if (k) onTap(+k.dataset.m); };
  return {set};
};
const label = (m, flats) => nn(M.noteName(m, flats));

/* ---------- piano notation: a grand staff with the letter inside each note ---------- */
let letters = true;
const list = x => typeof x === 'string' ? (x ? P.parse(x) : []) : x || [];
const pianoWidget = (host, w) => {
  const per = w.beats || 4, R = list(w.r), L = list(w.l), beats = Math.max(P.total(R), P.total(L)), n = Math.round(beats / per), flats = w.flats ?? /[A-G]b\d/.test(`${w.r} ${w.l}`); const name = m => w.sp?.[M.mod(m)] || M.noteName(m, flats);
  let hand = w.hand || 'both', reg = [0, 1e9], d;
  host.innerHTML = `<h3>${esc(T(w.name))}</h3><div class="row seg2">${R.length && L.length ? `<div class="pick hands2" role="group" aria-label="${T('Hands')}">${[['both','Both hands'],['r','Right hand'],['l','Left hand']].map(([k, t]) => `<button data-h="${k}">${T(t)}</button>`).join('')}</div>` : ''}<label class="fld"><input type="checkbox" class="sw1 nl"${letters ? ' checked' : ''}> ${T('Letters in the notes')}</label></div><div class="tab score"></div><p class="read">${T('Tap any note to hear it and see its name.')}</p><div class="nk"></div><div class="co"></div><div class="dk"></div>`;
  const box = $('.score', host), every = [...R, ...L].flatMap(x => x.ms), kb = keyboard($('.nk', host), {lo: Math.min(60, ...every), hi: Math.max(71, ...every), onTap: m => { Sound.note(m, {dur: 2, vol: .6}); kb.set([{m, label: nn(name(m)), cls: 'root'}]); }});
  const G = 7.5, LX = 66, two = L.length > 0, one = R.length > 0;
  const step = m => { const nm = name(m); return 'CDEFGAB'.indexOf(nm[0]) + 7 * (Math.floor(m / 12) - 1 + (nm === 'Cb') - (nm === 'B#')); };
  // The two staves stand as close as their notes allow.
  const ends = v => { const q = v.flatMap(x => x.ms.map(step)); return [Math.min(...q), Math.max(...q)]; }, [rl, rh2] = one ? ends(R) : [30, 38], [ll, lh2] = two ? ends(L) : [18, 26], up1 = one ? rh2 - 38 : lh2 - 26, top = Math.max(38, up1 * G + 42) + (w.chs?.length ? 8 : 0), off2 = one ? 8 * G + Math.max(58, Math.max(0, 30 - rl) * G + Math.max(0, lh2 - 26) * G + 44) : 0, rowH = top + (two ? off2 + Math.max(8, 26 - ll) * G : Math.max(8, 38 - rl) * G) + 34;
  const draw = () => {
    const W = Math.max(300, box.clientWidth);
    const sp = Array.from({length: n}, (_, i) => P.spread([...R, ...L].map(x => x.t - i * per).filter(t => t > -1e-6 && t < per - 1e-6), per)), need = Math.max(...sp.map(x => Math.max(x.n * 24, 20 / x.min))) + 26, cols = Math.max(1, Math.min(4, n, Math.floor((W - LX - 8) / Math.max(need, 120)))), rows = Math.ceil(n / cols), bw = (W - LX - 8) / cols; let h = '';
    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH, k = Math.min(cols, n - r * cols), end = LX + k * bw, st = [[one, y0 + top, '𝄞', 6], [two, y0 + top + off2, '𝄢', 2]].filter(x => x[0]);
      for (const [, y, clef, l] of st) h += [0,1,2,3,4].map(i => `<line x1="6" x2="${end}" y1="${y + i * 2 * G}" y2="${y + i * 2 * G}"/>`).join('') + `<text class="clef" x="22" y="${y + l * G}">${clef}</text>` + (r ? '' : `<text class="ts" x="50" y="${y + 2 * G}">${per}</text><text class="ts" x="50" y="${y + 6 * G}">4</text>`);
      const a = st[0][1], b = st.at(-1)[1] + 8 * G; for (let i = 0; i <= k; i++) h += `<line class="bar" x1="${LX + i * bw}" x2="${LX + i * bw}" y1="${a}" y2="${b}"/>`; h += `<line class="bar" x1="6" x2="6" y1="${a}" y2="${b}"/>`;
    }
    (w.chs || []).forEach((c, i, all) => { const b = Math.floor(c.t / per + 1e-6); if (b >= n || (i && all[i-1].name === c.name && b % cols)) return; h += `<text class="ch" x="${LX + (b % cols) * bw + 12 + (c.t - b * per) * (bw - 16) / per}" y="${Math.floor(b / cols) * rowH + 16}">${c.name}</text>`; });
    const voice = (v, hd, topLine, base) => {
      const at = x => { const b = Math.min(n - 1, Math.floor(x.t / per + 1e-6)); return {b, x: LX + (b % cols) * bw + 20 + sp[b].at(x.t - b * per) * (bw - 24), y: Math.floor(b / cols) * rowH + base}; };
      const groups = []; let g = null; v.forEach((x, i) => { const bt = Math.floor(x.t + 1e-6); if (x.ms.length && x.dur <= .5) { if (g && g.bt === bt && g.to === i - 1) { g.to = i; g.m.push(i); } else groups.push(g = {bt, to: i, m: [i]}); } });
      const beam = {}; groups.filter(q => q.m.length > 1).forEach(q => { const ys = q.m.flatMap(i => v[i].ms.map(step)), up = ys.reduce((a, c) => a + c, 0) / ys.length < topLine - 4, p = at(v[q.m[0]]), yy = s => p.y + (topLine - s) * G, end = up ? yy(Math.max(...ys)) - 32 : yy(Math.min(...ys)) + 32; q.m.forEach(i => beam[i] = {up, end}); const x1 = at(v[q.m[0]]).x + (up ? 8.8 : -8.8), x2 = at(v[q.m.at(-1)]).x + (up ? 8.8 : -8.8); h += `<path class="beam ${hd}" d="M${x1} ${end}H${x2}"/>${q.m.every(i => v[i].dur === .25) ? `<path class="beam ${hd}" d="M${x1} ${end + (up ? 7 : -7)}H${x2}"/>` : ''}`; });
      v.forEach((x, i) => {
        const p = at(x), yy = s => p.y + (topLine - s) * G; let s = '';
        if (!x.ms.length) { const q = x.dur >= 3 || x.dur >= per ? '𝄻' : x.dur >= 2 ? '𝄼' : x.dur >= 1 ? '𝄽' : x.dur >= .5 ? '𝄾' : '𝄿'; h += `<text class="rest" x="${x.dur >= per ? p.x + bw / 2 - 26 : p.x}" y="${p.y + (x.dur >= 2 ? 2 : 4) * G + (x.dur >= 2 ? 2 : 0)}">${q}</text>`; return; }
        const ms = [...x.ms].sort((a, b) => a - b), ss = ms.map(step), lo = ss[0], hi = ss.at(-1), open = x.dur >= 2, bm = beam[i], up = bm ? bm.up : (lo + hi) / 2 < topLine - 4;
        s += `<rect class="hl" x="${p.x - 14}" y="${yy(hi) - 13}" width="28" height="${yy(lo) - yy(hi) + 26}" rx="7"/>`;
        for (let q = topLine + 2; q <= hi; q += 2) s += `<path class="led" d="M${p.x - 14} ${yy(q)}h28"/>`; for (let q = topLine - 10; q >= lo; q -= 2) s += `<path class="led" d="M${p.x - 14} ${yy(q)}h28"/>`;
        let was = -9, sh = false; ms.forEach((m, k) => { sh = ss[k] - was === 1 && !sh; was = ss[k]; const nm = name(m), cx = p.x + (sh ? 17 : 0), cy = yy(ss[k]); s += `<ellipse class="${open ? 'open' : 'full'}" cx="${cx}" cy="${cy}" rx="9.8" ry="7.2"/>${letters ? `<text class="lt ${open ? 'dk2' : ''}" x="${cx}" y="${cy + .5}">${nm[0]}</text>` : ''}${nm[1] ? `<text class="acc2" x="${p.x - 18 - (k % 2 ? 7 : 0)}" y="${cy}">${nm[1] === '#' ? '♯' : '♭'}</text>` : ''}`; });
        if (x.dur < 4) { const sx = p.x + (up ? 8.8 : -8.8), y1 = up ? yy(lo) : yy(hi), y2 = bm ? bm.end : up ? yy(hi) - 34 : yy(lo) + 34; s += `<path class="stem" d="M${sx} ${y1}V${y2}"/>`; if (!bm && x.dur < 1) for (let f = 0; f < (x.dur <= .25 ? 2 : 1); f++) s += `<path class="flag" d="M${sx} ${y2 + (up ? f * 8 : -f * 8)}q3 ${up ? 8 : -8} 9 ${up ? 13 : -13}"/>`; }
        if ([3, 1.5, .75].includes(x.dur)) s += `<circle class="full" cx="${p.x + 16}" cy="${yy(hi) - 4}" r="2.4"/>`;
        h += `<g class="ev ${hd}" data-v="${hd}" data-i="${i}" data-b="${p.b}">${s}</g>`;
      });
    };
    if (one) voice(R, 'r', 38, top); if (two) voice(L, 'l', 26, top + off2);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${rows * rowH}" role="img" aria-label="${esc(T(w.name))}">${h}</svg>`; dim();
  };
  const dim = () => { $$('.ev', box).forEach(x => x.classList.toggle('off', +x.dataset.b < reg[0] || +x.dataset.b > reg[1] || (hand !== 'both' && x.dataset.v !== hand))); $$('[data-h]', host).forEach(b => b.setAttribute('aria-pressed', b.dataset.h === hand)); };
  const now = {r: [], l: []}, paint = () => kb.set([...now.l.map(m => ({m, label: nn(name(m)), cls: 'root'})), ...now.r.map(m => ({m, label: nn(name(m)), cls: 'tone'}))]);
  const tell = ms => { if (ms.length) $('.read', host).textContent = ms.map(m => both(name(m))).join(' + '); };
  draw(); let last = box.clientWidth; new ResizeObserver(() => { if (Math.abs(box.clientWidth - last) > 4) { last = box.clientWidth; draw(); } }).observe(box);
  const ring = (x, hd, at, spb, bus) => x.ms.forEach(m => Sound.note(m, {at, dur: x.dur * spb * 1.05, vol: (hd === 'l' ? .42 : .6) / Math.sqrt(x.ms.length) * 1.1, bus}));
  box.onclick = e => { const g = e.target.closest('.ev'); if (!g || d.on) return; const hd = g.dataset.v, x = (hd === 'r' ? R : L)[g.dataset.i]; Sound.init(); ring(x, hd, 0, 60 / d.bpm); now.r = now.l = []; now[hd] = x.ms; paint(); tell(x.ms); };
  $('.nl', host).onchange = e => { letters = e.target.checked; draw(); };
  $('.hands2', host)?.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { hand = b.dataset.h; dim(); } });
  d = deck($('.dk', host), {title: T(w.name), chs: w.chs, back: w.back, bpm: w.start || w.bpm, goal: w.bpm, per, bars: n, swing: w.swing, guitar: true, band: w.trio && 'trio', need: w.trio ? ['piano','bass'] : ['piano'], look: k => $(`.ev[data-b="${k}"]`, box) || box, onRegion: (a, b) => { reg = [a, b]; dim(); }, onOff: () => { $$('.on', box).forEach(x => x.classList.remove('on')); now.r = now.l = []; paint(); },
    events: () => [['r', R], ['l', L]].flatMap(([hd, v]) => v.map((x, i) => ({t: x.t, play: (at, spb, bus) => x.ms.length && d.guitar() && (hand === 'both' || hand === hd) && ring(x, hd, at, spb, bus), show: () => { $$('.ev.' + hd, box).forEach(g => g.classList.toggle('on', +g.dataset.i === i)); now[hd] = x.ms; paint(); if (hd === 'r' || !one) tell(x.ms); }}))).concat(w.trio ? trio(w.chs, () => d.band(), w.trio, true) : [])});
  const both2 = () => { const at = {}; for (const [hd, v] of [['r', R], ['l', L]]) if (hand === 'both' || hand === hd) v.forEach((x, i) => { const b = Math.floor(x.t / per + 1e-6); if (x.ms.length && b >= reg[0] && b <= reg[1]) { const o = at[x.t] ||= {t: x.t, bar: b + 1, ms: [], els: [], r: [], l: []}; o.ms.push(...x.ms); o[hd] = x.ms; o.els.push(hd + i); } }); return Object.values(at).sort((a, b) => a.t - b.t).map(o => ({...o, names: o.ms.map(m => name(m))})); };
  A.teacher.coach($('.co', host), {items: both2, show: (it, st) => { $$('.ev', box).forEach(g => { const on = !!it && it.els.includes(g.dataset.v + g.dataset.i); g.classList.toggle('on', on); g.classList.toggle('bad', on && st === 'bad'); }); now.r = it?.r || []; now.l = it?.l || []; paint(); }});
};
const player = (host, w) => w.k === 'keys' ? pianoWidget(host, w) : tabWidget(host, w);

/* ---------- chord cards ---------- */
const bassDots = name => { const c = M.parseChord(name), q = M.QUALITIES[c.q].i, r = 28 + M.mod(c.p - 28) + (M.mod(c.p - 28) < 1 ? 12 : 0), ns = [...new Set([0, q[1], q[2], q[3] ?? 12, 12])].filter(x => x != null).sort((a, b) => a - b); return ns.map(x => r + x); };
const card = (name, style = 'full', prev, grip) => {
  if (inst() === 'piano') { const h = P.hands(name, style, prev?.rh), all = [...h.lh, ...h.rh], el = document.createElement('div'), f = M.usesFlats(M.parseChord(name).root) || /b/.test(name) || /^m|7b9/.test(M.parseChord(name).q); keyboard(el, {lo: h.rh[0], hi: h.rh.at(-1), small: true, dots: h.rh.map(m => ({m, label: label(m, f), cls: M.mod(m - M.parseChord(name).p) ? '' : 'root'}))}); return {name, ...h, ms: all, html: `<div class="neck kb small">${el.innerHTML}</div><small>${h.lh.length ? T('Left hand: {n}', {n: both(M.noteName(h.lh[0], f))}) : T('Bass player: {n}', {n: both(M.parseChord(name).root)})}</small>`}; }
  if (inst() === 'bass') { const ms = bassDots(name), c = M.parseChord(name); return {name, ms, html: `<ol class="tones" dir="ltr">${ms.map(m => `<li class="${M.mod(m - c.p) ? '' : 'root'}"><b>${nn(M.spell(c.root, m - c.p))}</b><small>${m - ms[0] === 12 ? 8 : M.DEG[M.mod(m - c.p)]}</small></li>`).join('')}</ol>`}; }
  const v = grip || (style === 'shell' ? P.shellGrip(name) : style === 'full' ? Jam.compGrip(name) : M.voicing(name)); return {name: v.label, v, ms: M.midis(v.frets), pic: () => Lk.chordPic(v), get html() { return Lk.chordPic(v); }};
};
// The cards of a whole progression, each one close to the last.
const grips = (chords, style) => { if (inst() === 'guitar') return P.grips(chords, style).map(v => card(v.label, style, null, v)); let prev; return chords.map(c => { prev = card(c.name, {colour:'rootless', shell:'shell', guide:'guide', full:'full'}[style] || style, prev); const x = prev; return Object.assign(x, {pic: () => x.html}); }); };
const sound = (c, o = {}) => { if (inst() !== 'bass') return Sound.strum(c.ms, {dur: 2.4, spread: inst() === 'piano' ? .004 : .035, vol: .55, ...o}); const t = Math.max(o.at || 0, Sound.init().currentTime + .03), s = o.step || .34; c.ms.forEach((m, i) => (!o.max || i < o.max) && Sound.note(m, {at: t + i * s, dur: s * .95, vol: .65, bus: o.bus})); };
const cardsWidget = (host, w) => {
  let prev; const cs = w.grips || w.v.map(v => prev = card(v, w.style, prev)); Lk.on(host, () => { host.innerHTML = `<h3>${cs.length > 1 ? T('Chord shapes') : T('Chord shape')}</h3>${inst() === 'guitar' ? Lk.row(false) : ''}<p style="margin-bottom:10px">${T('Tap a box to hear it.')}</p><div class="cards ${inst()}">${cs.map((c, i) => `<button data-i="${i}" aria-label="${T('Play')} ${c.name}"><b dir="ltr">${c.name}</b>${c.html}</button>`).join('')}</div>`; });
  host.onclick = e => { const b = e.target.closest('[data-i]'); if (b) sound(cs[b.dataset.i]); };
};
// The chords of a piece in time: now, next, and the chart. chords: [{name, t, len}]
const progress = (host, {chords, beats, bpm, per = 4, swing, style, near, title, feel, back}) => {
  let prev, cur = 0; const cs = near ? grips(chords, style) : chords.map(c => prev = card(c.name, style, prev)), bars = []; chords.forEach((c, i) => (bars[Math.floor(c.t / per + 1e-6)] ||= []).push(`<span data-i="${i}">${c.name}</span>`));
  host.innerHTML = `${inst() === 'guitar' ? Lk.row(false) : ''}<div class="two2 ${inst()}"></div><div class="chart">${bars.map(b => `<div>${b.join('')}</div>`).join('')}</div><div class="dk"></div>`; const cells = $$('.chart span', host);
  const show = (k, on) => { cur = k; cells.forEach((c, i) => c.classList.toggle('on', !!on && i === k)); $('.two2', host).innerHTML = [[T('Now'), cs[k]], [T('Next'), cs[(k + 1) % cs.length]]].map(([t, c]) => `<div><small>${t}</small><b dir="ltr">${c.name}</b>${c.html}</div>`).join(''); }; Lk.on(host, () => show(cur, d?.on));
  var d = deck($('.dk', host), {title: title || T('Chords'), chs: chords, band: feel && 'trio', need: feel ? ['bass'] : [], back, bpm: Math.max(40, Math.round(bpm * .7)), goal: bpm, per, bars: beats / per, swing, click: true, guitar: true, onRegion: (a, b) => cells.forEach((c, i) => { const x = Math.floor(chords[i].t / per + 1e-6); c.classList.toggle('off', x < a || x > b); }), onOff: () => cells.forEach(c => c.classList.remove('on')),
    events: () => chords.map((c, k) => ({t: c.t, show: () => show(k, true), play: (at, spb, bus) => d.guitar() && sound(cs[k], {at, dur: c.len * spb * .95, bus, step: spb, max: c.len, vol: .5})})).concat(feel ? trio(chords, () => d.band(), feel, true) : [])});
  cells.forEach((c, i) => c.onclick = () => { if (!d.on) { show(i); sound(cs[i]); } });
};

/* ---------- making playable pieces for the chosen instrument ---------- */
const FLAT = (key, minor) => minor ? ['C','F','G','D','Bb','Eb','Ab','Db'].includes(key) : ['F','Bb','Eb','Ab','Db'].includes(key);
const piece = (ns, {name, bpm, beats = 4, swing, chs, flats, left, raw, ...more}) => {
  if (inst() === 'piano') { ns = P.fit(ns, 'piano'); const l = left || (chs ? chs.map(c => { const p = M.parseChord(c.name), q = M.QUALITIES[p.q].i, r = 41 + M.mod(p.p - 41), s = q.find(x => x === 10 || x === 11) || q[2] || 7; return {t: c.t, dur: c.len, ms: [r, r + s], tech: ''}; }) : []); return {...more, k:'keys', name, bpm, beats, swing, chs, flats, r: ns, l}; }
  return {...more, k:'tab', name, bpm, beats, swing, chs, flats, src: P.toTab(raw ? ns : P.fit(ns, inst()), inst(), beats)};
};
const INST = [['guitar','Guitar'],['bass','Bass guitar'],['piano','Piano'],['oud','Oud']];

/* ---------- the library ---------- */
const STEPS = ['Listen','Chords','Scale','Licks','Solo','Your turn'], FEELS = [['rock','Rock'],['shuffle','Blues'],['slow','Slow blues'],['swing','Swing'],['ballad','Jazz ballad'],['bossa','Bossa nova'],['funk','Funk'],['soul','Soul ballad'],['gospel','Gospel'],['country','Country'],['folk','Folk'],['reggae','Reggae'],['samba','Samba'],['salsa','Salsa'],['arab','Arabic rhythm'],['house','House'],['lofi','Hip hop']];
const styleKey = id => `g-${S.inst}-${id}`;
const lib = () => {
  const B = S.lib, J = Jam.JAMS; if (!J[B.id] || B.id === 'mine') B.id = 'blues'; if (!Library.SONGS[B.song]) B.song = 0; if (!M.ROOTS.includes(B.key)) B.key = J[B.id].key; let step = B.step = Math.min(5, Math.max(0, B.step | 0));
  const ids = Object.keys(J), total = ids.length, done = ids.filter(id => isDone(styleKey(id))).length;
  view.innerHTML = `<section class="band sky"><h1>${T('Style library')}</h1><p class="lead">${T('{n} styles from every corner of music. Each one is a small course: listen, chords, scale, licks, solo, play.', {n: total})}</p>
    <div class="modes" role="group">${[['style','Styles'],['song','Songs'],['mine','My song']].map(([k, t]) => `<button data-mode="${k}" aria-pressed="${B.mode === k}">${T(t)}</button>`).join('')}</div></section><section class="band" id="lb"></section>`;
  const host = $('#lb');
  view.onclick = e => { const m = e.target.closest('[data-mode]'); if (m) { halt(); B.mode = m.dataset.mode; save(); lib(); $(`[data-mode="${B.mode}"]`, view).focus(); } };
  if (B.mode === 'song') return songs(host); if (B.mode === 'mine') return mine(host);
  const groups = [...new Set(Object.values(J).map(j => j.g))];
  host.innerHTML = `<div class="row picks"><label class="fld wide" for="ls"><b>${T('Choose a style')}</b><select id="ls">${groups.map(g => `<optgroup label="${esc(T(g))}">${opts(ids.filter(i => J[i].g === g).map(i => [i, (isDone(styleKey(i)) ? '✓ ' : '') + esc(T(J[i].n))]), B.id)}</optgroup>`).join('')}</select></label><label class="fld wide" for="lk"><b>${T('Key')}</b><select id="lk">${opts(M.ROOTS.map(r => [r, r]), B.key)}</select></label><p class="cnt">${T('{a} of {b} styles done', {a: done, b: total})}</p></div>
    <ol class="steps">${STEPS.map((s, i) => `<li><button data-s="${i}"><i>${i + 1}</i>${T(s)}</button></li>`).join('')}</ol><div id="lc" tabindex="-1"></div><div class="row nextrow"><button id="lp">${T('Back')}</button><button class="go" id="ln"></button></div>`;
  $('#ls').onchange = e => { halt(); B.id = e.target.value; B.key = J[B.id].key; B.step = 0; save(); lib(); $('#ls').focus(); };
  $('#lk').onchange = e => { halt(); B.key = e.target.value; save(); show(); };
  $('.steps', host).onclick = e => { const b = e.target.closest('button'); if (b) { step = +b.dataset.s; show(); } };
  $('#lp').onclick = () => { step--; show(true); }; $('#ln').onclick = () => { if (step < 5) { step++; return show(true); } setDone(styleKey(B.id), !isDone(styleKey(B.id))); show(); $('.cnt', host).textContent = T('{a} of {b} styles done', {a: ids.filter(id => isDone(styleKey(id))).length, b: total}); };
  const show = focus => { halt(); B.step = step; save(); $$('[data-s]', host).forEach((b, i) => { b.toggleAttribute('aria-current', i === step); b.classList.toggle('was', i < step || isDone(styleKey(B.id))); }); $('#lp').disabled = !step; $('#ln').textContent = step < 5 ? `${T('Next')}: ${T(STEPS[step + 1])}` : isDone(styleKey(B.id)) ? T('Done. Undo?') : T('Mark this style as done'); draw(); if (focus) { $('#lc').focus({preventScroll: true}); $('.steps', host).scrollIntoView({block: 'start'}); } };
  const draw = () => {
    const c = $('#lc'), id = B.id, j = J[id], key = B.key, ch = Jam.chart(id, key), by = M.mod(M.pc(key)), flats = ch.flats, swing = Jam.build(id, key, {}, () => {}).swing, [rec, ...licks] = Library.STYLES[id];
    const head = (t, p) => `<h2>${T(t)}</h2><p class="lead">${T(p)}</p>`, sec = () => { const d = document.createElement('div'); d.className = 'w'; c.append(d); return d; };
    if (step === 0) { c.innerHTML = `<h2>${T(j.n)}</h2><p class="lead">${T(j.tip)}</p><div class="recs"><h3>${T('Records to hear')}</h3><ul>${rec.map(r => `<li><bdi>${esc(r)}</bdi></li>`).join('')}</ul></div>`; jamWidget(sec(), {id, key, show: 'root', tip: T('Do not play yet. Tap your foot and follow the red note.')}); }
    if (step === 1) {
      const styles = {guitar:[['shell','Shell voicings'],['full','Full chords']], piano:[['full','Full chords'],['shell','Shell voicings'],['rootless','Rootless voicings']], bass:[['full','Chord notes']]}[inst()]; let st = styles.some(s => s[0] === B.voice) ? B.voice : styles[0][0];
      const WHY = {shell:'Only root, third and seventh. Light, clear, and used by every jazz player.', full:'All the notes of the chord.', rootless:'Third, fifth or sixth, seventh and ninth. The bass player has the root.'};
      const go = () => { halt(); c.innerHTML = head('Chords', inst() === 'bass' ? 'Learn the notes of each chord, then outline the whole progression in time.' : 'Learn each shape, then change in time with the click.') + (styles.length > 1 ? `<div class="pick" id="vs">${styles.map(([k, t]) => `<button data-v="${k}" aria-pressed="${k === st}">${T(t)}</button>`).join('')}</div><p>${T(WHY[st])}</p>` : ''); cardsWidget(sec(), {v: [...new Set(ch.chords.map(x => x.name))], style: st}); progress(sec(), {chords: ch.chords, beats: ch.beats, bpm: j.bpm, swing, style: st}); $('#vs') && ($('#vs').onclick = e => { const b = e.target.closest('button'); if (b) { st = B.voice = b.dataset.v; save(); go(); $(`[data-v="${st}"]`, c).focus(); } }); }; go();
    }
    if (step === 2) {
      const ss = [j.scale[1], ...j.also]; let s = ss[0], deg = false; const [lo, hi] = inst() === 'piano' ? [60, 84] : inst() === 'bass' ? [0, 12] : [0, 15];
      c.innerHTML = head('Scale', 'Every note here fits this style. Red is home. Start and finish there.') + `<div class="pick" id="ss2">${ss.map((x, i) => `<button data-x="${x}" aria-pressed="${!i}">${T(M.SCALES[x].n)}</button>`).join('')}</div><p class="use"></p><div class="row"><button class="go hr">${T('Hear it')}</button><button class="lb"></button></div><div class="nk"></div>`;
      const pos = inst() === 'piano' ? [60 + M.mod(M.pc(key)), 72 + M.mod(M.pc(key))] : (f => [f, f + 4])(Math.max(0, M.mod(M.pc(key) - 4) - 1)), dots = () => scaleDots(key, s, lo, hi, {degrees: deg}); let nk;
      const go = () => { halt(); nk = neck($('.nk', c), {lo, hi, dots: dots(), onTap: A.pluck}); $('.use', c).textContent = T(M.SCALES[s].use); $('.lb', c).textContent = deg ? T('Show note names') : T('Show scale numbers'); $$('[data-x]', c).forEach(b => b.setAttribute('aria-pressed', b.dataset.x === s)); }; go();
      $('#ss2').onclick = e => { const b = e.target.closest('button'); if (b) { s = b.dataset.x; go(); } }; $('.lb', c).onclick = () => { deg = !deg; go(); }; const b = $('.hr', c); b.onclick = () => b.textContent === T('Stop') ? halt() : playScale(key, s, ...pos, nk, dots, b);
    }
    if (step === 3) { c.innerHTML = head('Licks', 'Short phrases to learn by heart. Loop one bar slowly, then let the speed trainer lift you.'); licks.forEach((l, i) => { const ns = P.shift(P.parse(l), by), beats = P.total(ns); player(sec(), piece(ns, {name: T('Lick {n}', {n: i + 1}), bpm: Math.min(j.bpm, inst() === 'bass' ? 120 : 150), swing, flats, chs: [{name: ch.chords[0].name, t: 0, len: beats}]})); }); }
    if (step === 4) {
      const go = () => { halt(); c.innerHTML = head('Solo', 'A study solo over the whole progression. It lands on chord notes and repeats its ideas, so you can hear how a solo is built.') + `<div class="row"><button class="go" id="ns">${T('Make a new solo')}</button><span>${T('Solo number {n}', {n: B.seed})}</span></div>`; player(sec(), piece(P.solo({chords: ch.chords, beats: ch.beats, scale: j.scale[1], root: key, feel: j.feel, seed: B.seed, inst: inst()}), {name: T('Solo in {k}', {k: key}), bpm: Math.min(j.bpm, 150), swing, flats, chs: ch.chords})); $('#ns').onclick = () => { B.seed = B.seed % 99 + 1; save(); go(); $('#ns').focus(); }; }; go();
    }
    if (step === 5) { c.innerHTML = head('Your turn', 'Now it is your turn. Play one lick, leave two bars empty, then answer it with your own idea.'); jamWidget(sec(), {id, key, tip: T(j.tip), mix: {drums: true, bass: inst() !== 'bass', chords: inst() !== 'piano'}}); }
  };
  show();
};
const songs = host => {
  const B = S.lib, L = Library.SONGS, s = L[B.song], key = M.ROOTS.includes(B.skey) ? B.skey : s.key, by = M.pc(key) - M.pc(s.key), flats = FLAT(key, s.min), up = c => { const p = M.parseChord(c); return M.noteName(p.p + by, flats) + p.q; };
  const chs = []; s.ch.split(' ').forEach((w, b) => { const p = w.split(','); p.forEach((c, i) => chs.push({name: up(c), t: b * s.beats + i * s.beats / p.length, len: s.beats / p.length})); }); const beats = s.ch.split(' ').length * s.beats;
  host.innerHTML = `<div class="row picks"><label class="fld wide" for="so"><b>${T('Choose a song')}</b><select id="so">${opts(L.map((x, i) => [i, esc(x.n)]), B.song)}</select></label><label class="fld wide" for="sk"><b>${T('Key')}</b><select id="sk">${opts(M.ROOTS.map(r => [r, r + (s.min ? ' ' + T('minor') : '')]), key)}</select></label></div><h2 style="margin-top:30px"><bdi>${esc(s.n)}</bdi></h2><p>${s.by === 'traditional' ? T('Traditional') : `<bdi>${esc(s.by)}</bdi>`}</p><div class="w" id="s1"></div><div class="w"><h3>${T('The chords of the song')}</h3><div id="s2"></div></div>${inst() === 'bass' ? `<div class="w" id="s3"></div>` : ''}<p class="note">${T('These songs are old and free for everyone. For a modern song you love, open My song and type its chords.')}</p>`;
  const ns = P.shift(P.parse(s.mel), by > 6 ? by - 12 : by < -6 ? by + 12 : by), left = s.l && inst() === 'piano' ? P.shift(P.parse(s.l), by > 6 ? by - 12 : by < -6 ? by + 12 : by) : null;
  player($('#s1'), piece(ns, {name: T('Melody'), bpm: s.bpm, beats: s.beats, chs, flats, left}));
  progress($('#s2'), {chords: chs, beats, per: s.beats, bpm: s.bpm, style: 'full'});
  if (inst() === 'bass') player($('#s3'), piece(chs.flatMap(c => { const p = M.parseChord(c.name), r = 28 + M.mod(p.p - 28), f = r + (M.QUALITIES[p.q].i[2] || 7); return c.len === 3 ? [[r, 2], [f, 1]] : c.len === 4 ? [[r, 1.5], [r, .5], [f, 1], [r, 1]] : [[r, c.len]]; }).reduce((a, [m, d]) => { a.push({t: P.total(a), dur: d, ms: [m], tech: ''}); return a; }, []), {raw: true, name: T('Bass line'), bpm: s.bpm, beats: s.beats, chs, flats}));
  $('#so').onchange = e => { halt(); B.song = +e.target.value; B.skey = ''; save(); lib(); $('#so').focus(); }; $('#sk').onchange = e => { halt(); B.skey = e.target.value; save(); lib(); $('#sk').focus(); };
};
const mine = host => {
  const B = S.lib;
  host.innerHTML = `<h2>${T('My song')}</h2><p class="lead">${T('Type the chords of any song you like. The band will play it, and you get the chords, a scale and a solo for your instrument.')}</p><form class="mine"><label for="mc">${T('Chords, one bar after another. Use a comma for two chords in one bar.')}</label><textarea id="mc" dir="ltr" rows="3" spellcheck="false" autocapitalize="off">${esc(B.chords)}</textarea><div class="row"><label class="fld" for="mf">${T('Rhythm')} <select id="mf">${opts(FEELS.map(([k, t]) => [k, T(t)]), B.feel)}</select></label><label class="fld" for="mt">${T('Tempo')} <input id="mt" type="number" inputmode="numeric" min="40" max="200" value="${B.bpm}"></label><button class="go">${T('Make my track')}</button></div><p class="msg" role="status"></p></form><div id="mo2"></div>`;
  const make = quiet => {
    halt(); const words = $('#mc').value.replace(/[|\n]+/g, ' ').replace(/\s*,\s*/g, ',').trim().split(/\s+/).filter(Boolean).slice(0, 32), msg = $('.msg', host);
    const fix = c => c.replace(/♭/g, 'b').replace(/♯/g, '#').replace(/\/[A-G][b#]?$/, '').replace(/^([a-g])(?=[b#]?($|m|7|6|9|maj|sus|dim|add|aug|5|13))/, x => x.toUpperCase()).replace(/min|-(?=$|\d)/, 'm').replace(/(M7|Maj7|Δ7?)$/, 'maj7').replace(/maj$/, '').replace(/dim$/, 'dim7').replace(/ø7?$/, 'm7b5').replace(/sus$/, 'sus4');
    let bad = ''; const bars = words.map(w => w.split(',').filter(Boolean).slice(0, 4).map(c => { const f = fix(c); try { M.parseChord(f); if (!Jam.compGrip(f)) throw 0; } catch { bad ||= c; } return f; }).join(','));
    if (bad || !bars.length) { msg.textContent = bad ? T('I do not know this chord: {c}. Try a simpler name, such as C, Am or G7.', {c: bad}) : T('Type at least one chord.'); $('#mo2').innerHTML = ''; return; }
    msg.textContent = quiet ? '' : T('Your track is ready.'); B.chords = $('#mc').value.slice(0, 400); B.feel = $('#mf').value; B.bpm = Math.max(40, Math.min(200, +$('#mt').value || 90)); save();
    // Home is the root whose major or minor scale holds most of the chord notes; the first and last chords count extra.
    const cs = bars.flatMap(b => b.split(',')).map(c => M.parseChord(c)), score = (r, sc) => cs.reduce((a, c) => a + M.QUALITIES[c.q].i.filter(i => M.SCALES[sc].i.includes(M.mod(c.p + i - r))).length / M.QUALITIES[c.q].i.length, 0) + [cs[0], cs.at(-1)].reduce((a, c) => a + (c.p === r && /^m(?!aj)/.test(c.q) === (sc === 'minor') ? 1 : 0), 0);
    let best = [-1]; for (let r = 0; r < 12; r++) for (const sc of ['major', 'minor']) { const v = score(r, sc); if (v > best[0]) best = [v, r, sc]; } const root = M.ROOTS[best[1]], min = best[2] === 'minor';
    Jam.JAMS.mine = {...Jam.JAMS.mine, feel: B.feel, bpm: B.bpm, base: root, key: root, bars: bars.join(' '), min: min ? 1 : 0, scale: ['C', min ? 'minpent' : 'majpent'], also: min ? ['minor','blues','dorian','harmmin'] : ['major','blues','mixo','minpent']};
    const out = $('#mo2'); out.innerHTML = `<div class="w"></div><div class="w"><h3>${T('Chords')}</h3><div class="pr"></div></div><div class="w"></div>`; const [a, , c] = out.children, st = {id: 'mine', key: root, bpm: B.bpm}, rest = () => { const ch = Jam.chart('mine', st.key), swing = Jam.build('mine', st.key, {}, () => {}).swing; progress($('.pr', out), {chords: ch.chords, beats: ch.beats, bpm: B.bpm, swing, style: 'full'}); player(c, piece(P.solo({chords: ch.chords, beats: ch.beats, scale: Jam.JAMS.mine.scale[1], root: st.key, feel: B.feel, seed: B.seed, inst: inst()}), {name: T('Solo in {k}', {k: st.key}), bpm: Math.min(150, B.bpm), swing, flats: ch.flats, chs: ch.chords})); };
    let was = st.key; jamWidget(a, st, () => { if (st.key !== was) { was = st.key; rest(); } }); rest();
  };
  $('form', host).onsubmit = e => { e.preventDefault(); make(); }; make(true);
};
return {keyboard, pianoWidget, player, card, cardsWidget, sound, progress, grips, piece, FLAT, lib, INST};
};
