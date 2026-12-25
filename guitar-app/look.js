// One piece of music, three ways to see it: the six lines, the sheet, or chord shapes on the neck. The student chooses once; every page follows.
globalThis.Look = A => {
const M = Music, {T} = School, {S, $, $$, esc, save, nn, neck, pluck, tuning, low, isOud, finger, chordBox} = A, K = x => x;
const can = () => S.inst === 'guitar' || S.inst === 'bass', kind = () => can() ? S.look : 'tab';
const KINDS = () => [['tab', T('Lines (tab)')], ['sheet', T('Sheet music')], ['box', S.inst === 'bass' ? T('On the neck') : T('Chords and neck')]];
const help = () => ({
  tab: S.inst === 'bass' ? T('Each line is a string. The bottom line is the thickest one. The number is the fret to press, 0 is the open string.') : T('Six lines are the six strings. The bottom line is the thickest one. The number is the fret to press, 0 is the open string.'),
  sheet: T('Each dot is a note. Higher on the lines means a higher sound. Its shape says how long it lasts.'),
  box: T('Red is what you play now, yellow comes next. A wide card is a long note, a narrow card a short one.')})[S.look];
const row = (words = true) => can() ? `<div class="looks"><span>${T('Show it as')}</span><div class="pick" role="group" aria-label="${T('Show it as')}">${KINDS().map(([k, t]) => `<button data-look="${k}" aria-pressed="${k === S.look}">${t}</button>`).join('')}</div></div>${words ? `<p class="lookp">${help()}</p>` : ''}` : '';
let subs = []; const on = (host, fn) => { subs.push([host, fn]); if (subs.length > 80) subs = subs.filter(x => x[0].isConnected); fn(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-look]'); if (!b) return; S.look = b.dataset.look; save(); $$('[data-look]').forEach(x => x.setAttribute('aria-pressed', x.dataset.look === S.look)); $$('.lookp').forEach(x => { x.textContent = help(); }); subs = subs.filter(x => x[0].isConnected); subs.forEach(x => x[1]()); });
// On a phone the neck is wider than the screen: bring the lit places into view.
const bring = box => { const c = $$('.dots circle', box); if (!c.length || box.scrollWidth <= box.clientWidth) return; const r = box.getBoundingClientRect(), xs = c.map(x => x.getBoundingClientRect()), l = Math.min(...xs.map(x => x.left)) - r.left, e = Math.max(...xs.map(x => x.right)) - r.left; if (l < 0 || e > r.width) box.scrollLeft += e - l > r.width ? l - 12 : (l + e - r.width) / 2; };

/* ---------- the three drawings. p: {notes, bars, per, nameOf(n)} from a tab; each event becomes a .ev with its number ---------- */
const lines = (box, w, {notes, bars, per, nameOf}) => {
  const z = low(), oud = isOud(), W = Math.max(280, box.clientWidth), need = Math.max(...bars.map(b => b.length * (oud ? 34 : b.some(e => e.dur < .4) ? 22 : 27) + 14)), cols = Math.max(1, Math.min(4, Math.floor((W - 20) / Math.max(need, 110)))), bw = (W - 20) / cols;
  const rh = 146 - z * 15; let h = ''; const rows = Math.ceil(bars.length / cols);
  bars.forEach((b, i) => {
    const r = Math.floor(i / cols), x0 = 16 + (i % cols) * bw, y0 = r * rh + 34, y = s => y0 + (5 - s) * 15;
    if (i % cols === 0) for (let s = z; s < 6; s++) h += `<line x1="16" x2="${16 + bw * Math.min(cols, bars.length - i)}" y1="${y(s)}" y2="${y(s)}"/>`;
    h += `<line class="bar" x1="${x0}" x2="${x0}" y1="${y(5)}" y2="${y(z)}"/><line class="bar" x1="${x0+bw}" x2="${x0+bw}" y1="${y(5)}" y2="${y(z)}"/>`;
    const t0 = i * per; let prev = '';
    b.forEach(e => {
      const cw = (bw - 12) / per, x = x0 + 8 + (e.t - t0) * cw + Math.min(cw * .25, 14); let g = '';
      if (e.rest) g = e.dur >= 1 || (e.t % 1 === 0) ? `<text class="sub" x="${x}" y="${y((5+z)/2)}">–</text>` : '';
      else {
        const ys = e.notes.map(n => y(n.s)); g += `<rect class="hl" x="${x-10}" y="${Math.min(...ys)-9}" width="20" height="${Math.max(...ys)-Math.min(...ys)+18}" rx="5"/>`;
        for (const n of e.notes) { const t = e.chop && e.chord || n.tech === 'x' ? '×' : oud ? finger(n.f) : n.f; g += `<rect class="bg" x="${x-(String(t).length > 1 ? 9 : 5)}" y="${y(n.s)-7}" width="${String(t).length > 1 ? 18 : 10}" height="14"/><text x="${x}" y="${y(n.s)}">${t}</text>`; if (oud) g += `<text class="sub nm" x="${x}" y="${y(5)-17}">${nn(nameOf(n))}${{t:' ≋', s:' ↗', v:' ~'}[n.tech] || n.tech}</text>`; else if (n.tech && n.tech !== 'x') g += `<text class="sub" x="${x}" y="${y(5)-16}">${{b:T('bend'), v:'~~', h:'h', p:'p', s:'s'}[n.tech]}</text>`; }
        if (e.chord) { if (e.chord !== prev) g += `<text class="ch" x="${Math.max(x, x0 + 14)}" y="${y(5)-17}">${e.chord}</text>`; prev = e.chord; g += `<text class="sub" x="${x}" y="${y(z)+17}">${e.dir === 'u' ? '↑' : '↓'}</text>`; }
      }
      if (!e.chord && !e.rest && e.t % 1 === 0) g += `<text class="sub" x="${x}" y="${y(z)+17}">${e.t - t0 + 1}</text>`;
      h += `<g class="ev" data-i="${notes.indexOf(e)}">${g}</g>`;
    });
  });
  (w.chs || []).forEach((c, k, all) => { const i = Math.floor(c.t / per + 1e-6); if (i < bars.length && !(k && all[k-1].name === c.name && i % cols)) h += `<text class="ch" x="${16 + (i % cols) * bw + 14 + (c.t - i * per) * (bw - 12) / per}" y="${Math.floor(i / cols) * rh + 12}">${c.name}</text>`; });
  box.className = 'tab'; box.innerHTML = `<svg viewBox="0 0 ${W} ${rows * rh}" role="img" aria-label="${esc(T(w.name))}">${h}</svg>`;
  const els = $$('.ev', box); return {els, mark: i => els.forEach(x => x.classList.toggle('on', +x.dataset.i === i))};
};
// A guitar and a bass sound one octave lower than they are written.
const written = (m, name) => { const a = name[1] || '', m2 = m + 12, nat = m2 - (a === '#' ? 1 : a === 'b' ? -1 : 0), o = Math.floor(nat / 12) - 1; return {l: name[0], a, o, step: 'CDEFGAB'.indexOf(name[0]) + 7 * o, m: m2, name}; };
const spelled = (e, n, nameOf) => { const m = tuning()[n.s] + n.f; if (!e.chord) return nameOf(n); const c = M.parseChord(e.chord); return M.spell(c.root, M.mod(m - c.p), /#|aug/.test(c.q)); };
let letters = true;
const sheet = (box, w, {notes, bars, per, nameOf}) => {
  let was = ''; const ns = notes.map(e => { const bar = Math.floor(e.t / per + 1e-6), marks = [], third = Math.abs(e.dur * 3 - Math.round(e.dur * 3)) < .01 && Math.abs(e.dur * 4 - Math.round(e.dur * 4)) > .01; if (third) marks.push('3'); if (e.chord && (e.chord !== was || !(e.t % per))) { marks.push('@' + e.chord); was = e.chord; } if (e.chop) marks.push('.'); const seen = new Set(), hs = e.rest ? [] : e.notes.map(n => written(tuning()[n.s] + n.f, spelled(e, n, nameOf))).filter(h => !seen.has(h.m) && seen.add(h.m)); return {t: e.t, dur: e.dur, marks, bar, ms: hs.map(h => h.m), hs}; });
  (w.chs || []).forEach((c, k, all) => { const b = Math.floor(c.t / per + 1e-6), x = ns.find(n => n.ms.length && n.t >= c.t - 1e-6 && n.bar === b && !(all[k + 1] && n.t >= all[k + 1].t - 1e-6)); if (x && !x.marks.some(m => m[0] === '@') && !(k && all[k-1].name === c.name && b % 4)) x.marks.push('@' + c.name); });
  box.className = 'tab score one'; const els = A.sheet(box, {notes: ns, bars: bars.map((b, i) => ({t: i * per, len: per})), beats: bars.length * per}, {clef: S.inst === 'bass' ? 'f' : 'g', names: letters, label: T(w.name), rowH: 176});
  return {els, mark: i => els.forEach(x => x.classList.toggle('on', +x.dataset.i === i))};
};
const shape = name => { try { return Jam.compGrip(name) || M.voicing(name); } catch { return null; } };
const shapes = (box, w, {notes, bars, per, nameOf}) => {
  const fr = notes.flatMap(e => e.rest ? [] : e.notes.map(n => n.f)), hi = Math.max(...fr, 0), lo0 = Math.min(...fr.filter(Boolean), 99), lo = hi <= 7 || fr.includes(0) ? 0 : Math.max(0, lo0 - 1), chords = S.inst === 'guitar' && (w.chs?.length || notes.some(e => e.chord));
  box.className = 'bview'; box.innerHTML = `<div class="bv">${chords ? '<div class="bcx bx"></div>' : ''}<div class="nk"></div></div><div class="nbs">${bars.map((b, i) => `<div class="nb"><small>${i + 1}</small>${b.map(e => { const t = e.rest ? '' : e.chord ? e.chord + (e.dir === 'u' ? ' ↑' : ' ↓') : e.notes[0].tech === 'x' ? '×' : e.notes.map(n => nn(nameOf(n))).join('+'); return `<span class="ev${e.rest ? ' rst' : ''}" data-i="${notes.indexOf(e)}" style="flex-grow:${e.dur}">${t}</span>`; }).join('')}</div>`).join('')}</div>`;
  const nk = neck($('.nk', box), {lo, hi: Math.max(hi + 1, lo + 6), onTap: pluck}), els = $$('.ev', box), cx = $('.bcx', box); let shown = '';
  const chordAt = e => e.chord ? [e.chord, e.v] : (c => c ? [c.name, null] : null)((w.chs || []).findLast(c => c.t <= e.t + 1e-6));
  const mark = i => {
    els.forEach(x => x.classList.toggle('on', +x.dataset.i === i)); const cur = notes[Math.max(0, i)] || notes[0], bar = Math.floor(cur.t / per + 1e-6), nx = i >= 0 && notes.slice(i + 1).find(e => !e.rest), seen = new Set(), ds = [];
    const put = (e, cls) => { if (!e || e.rest) return; for (const n of e.notes) { const id = n.s + ':' + n.f; if (!seen.has(id)) { seen.add(id); ds.push({s: n.s, f: n.f, label: nn(spelled(e, n, nameOf)), cls}); } } };
    if (i >= 0) { put(cur, 'hit'); put(nx, 'tone'); } if (!cur.chord) bars[bar]?.forEach(e => put(e, '')); else if (i < 0) put(cur, ''); nk.set(ds); bring($('.nk', box));
    const c = cx && chordAt(cur); if (c && c[0] !== shown) { shown = c[0]; const v = c[1] || shape(c[0]); cx.innerHTML = `<b dir="ltr">${c[0]}</b>${v ? chordBox(v) : ''}`; }
  }; mark(-1);
  return {els, mark};
};
const paper = (box, w, p) => ({tab: lines, sheet, box: shapes}[kind()])(box, w, p);
// From the words of a tab to what the drawings need.
const read = w => {
  const p = M.parseTab(w.src), bars = []; let b = []; for (const e of p.events) if (e.bar) { bars.push(b); b = []; } else b.push(e); if (b.length) bars.push(b);
  const flats = isOud() || (w.flats ?? /(^|\s)[A-G]b/.test((w.chs || []).map(c => c.name).join(' ')));
  return {beats: p.beats, notes: p.events.filter(e => !e.bar), bars, per: w.beats || 4, nameOf: n => w.sp?.[M.mod(tuning()[n.s] + n.f)] || M.noteName(tuning()[n.s] + n.f, flats)};
};

/* ---------- one chord as a picture ---------- */
const chordPic = v => {
  if (S.look === 'box' || S.inst !== 'guitar') return chordBox(v);
  if (S.look === 'tab') { const y = s => 24 + (5 - s) * 20; let h = ''; for (let s = 0; s < 6; s++) h += `<line x1="16" x2="118" y1="${y(s)}" y2="${y(s)}"/>`; v.frets.forEach((f, s) => { if (f != null) h += `<rect class="cover" x="56" y="${y(s) - 9}" width="22" height="18"/><text x="67" y="${y(s)}" style="font-size:16px">${f}</text>`; }); return `<svg viewBox="0 0 134 146" aria-hidden="true">${h}</svg>`; }
  const c = M.parseChord(v.label), G = 5.2, y = st => 44 + (38 - st) * G, hs = v.frets.map((f, s) => f == null ? null : written(M.TUNE[s] + f, M.spell(c.root, M.mod(M.TUNE[s] + f - c.p), /#|aug/.test(c.q)))).filter(Boolean).sort((a, b) => a.step - b.step); let h = '';
  for (let i = 0; i < 5; i++) h += `<line x1="8" x2="100" y1="${y(38 - 2 * i)}" y2="${y(38 - 2 * i)}"/>`; h += `<text x="22" y="${y(33)}" style="font:36px 'Noto Music',serif">𝄞</text>`;
  const led = q => `<line x1="65" x2="93" y1="${y(q)}" y2="${y(q)}"/>`; for (let q = 28; q >= hs[0].step; q -= 2) h += led(q); for (let q = 40; q <= hs.at(-1).step; q += 2) h += led(q);
  let was = -9, sh = false; hs.forEach((z, k) => { sh = z.step - was === 1 && !sh; was = z.step; const x = 79 + (sh ? 11 : 0); h += `<ellipse class="f" cx="${x}" cy="${y(z.step)}" rx="7" ry="5" fill="currentColor"/>${z.a ? `<text x="${(k % 2 ? 54 : 63)}" y="${y(z.step)}" style="font:15px 'Noto Music',serif">${z.a === '#' ? '♯' : '♭'}</text>` : ''}<text x="${k % 2 ? 126 : 112}" y="${y(z.step)}" style="font-size:11px">${z.name}</text>`; });
  return `<svg viewBox="0 0 134 146" aria-hidden="true">${h}</svg>`;
};
return {row, on, paper, read, chordPic, bring, kind, can, get letters() { return letters; }, set letters(v) { letters = v; }};
};
