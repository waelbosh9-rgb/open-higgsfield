// Phrases written once in note names, then shown as guitar tab, bass tab or piano notes. Also piano voicings and the solo maker.
{
const M = Music, mod = M.mod;
/* Notation: C4 is an eighth note (or `unit` beats), C4*1.5 is a beat and a half, C4+E4 two notes together, r a rest, | a bar line, C4*2~ vibrato, C4*2= tremolo. Eh4 is E half flat, Ft4 is F half sharp. */
const midi = n => { const m = n.match(/^([A-G](?:#|b|h|t)?)(\d)$/); if (!m) throw Error('Bad note ' + n); const i = 'C D EF G A B'.indexOf(m[1][0]) + ({'#':1, b:-1, h:-.5, t:.5}[m[1][1]] || 0); return 12 * (+m[2] + 1) + i; };
const parse = (src, unit = .5) => { const out = []; let t = 0; for (const tok of src.trim().split(/\s+/)) { if (tok === '|') continue; const [b, d] = tok.replace(/[~=]/, '').split('*'), dur = d ? +d : unit; if (!(dur > 0)) throw Error('Bad duration ' + tok); out.push({t, dur, tech: tok.includes('~') ? 'v' : tok.includes('=') ? 't' : '', ms: b === 'r' ? [] : b.split('+').map(midi)}); t += dur; } return out; };
// Places in one bar for drawing: a short note gets a little more room than its time, so notes never sit on each other. ts: the starts in the bar. Gives a place from 0 to 1 for any time, and the smallest gap.
const spread = (ts, per) => { const a = [...new Set([0, ...ts].map(t => +t.toFixed(4)))].filter(t => t < per).sort((x, y) => x - y), w = a.map((t, i) => ((a[i + 1] ?? per) - t) ** .5), sum = w.reduce((x, y) => x + y, 0), p = [0]; w.forEach((x, i) => p.push(p[i] + x / sum)); const at = t => { let i = a.length - 1; while (i && a[i] > t + 1e-6) i--; const end = a[i + 1] ?? per; return p[i] + (p[i + 1] - p[i]) * Math.min(1, Math.max(0, (t - a[i]) / (end - a[i]))); }; return {at, n: a.length, min: Math.min(...w) / sum}; };
const total = ns => ns.length ? ns.at(-1).t + ns.at(-1).dur : 0;
const shift = (ns, by) => ns.map(n => ({...n, ms: n.ms.map(m => m + by)}));
const TUNES = {guitar: M.TUNE, bass: [null, null, 28, 33, 38, 43], oud: [36, 41, 45, 50, 55, 60]};
const RANGE = {guitar:[40,81], bass:[28,63], piano:[48,96], oud:[36,72]};
// Move a phrase by octaves until it sits well on the instrument.
const fit = (ns, inst) => { const all = ns.flatMap(n => n.ms); if (!all.length) return ns; const [lo, hi] = RANGE[inst], aim = {guitar:62, bass:43, piano:70, oud:56}[inst], mid = (Math.min(...all) + Math.max(...all)) / 2; let by = Math.round((aim - mid) / 12) * 12; while (Math.min(...all) + by < lo) by += 12; while (Math.max(...all) + by > hi && Math.min(...all) + by - 12 >= lo) by -= 12; return shift(ns, by); };
// Where to play each note: the path along the neck that moves the hand least.
const spots = (ms, tn) => { let sets = [[]]; for (const m of [...ms].sort((a, b) => a - b)) { const nx = []; for (const set of sets) tn.forEach((o, s) => { if (o == null) return; const f = m - o; if (f < 0 || f > 20 || set.some(x => x.s >= s)) return; const fr = [...set.map(x => x.f), f].filter(Boolean); if (fr.length && Math.max(...fr) - Math.min(...fr) > 4) return; nx.push([...set, {s, f}]); }); sets = nx; } return sets; };
const toTab = (ns, inst, beats = 4) => {
  const tn = TUNES[inst], ev = ns.filter(n => n.ms.length); let prev = null; const cols = [];
  for (const n of ev) {
    const c = spots(n.ms, tn).map(set => { const fr = set.map(x => x.f).filter(Boolean), pos = fr.length ? Math.min(...fr) : null; return {set, pos, s: set[0].s, cost: (pos > 12 ? (pos - 12) * .6 : 0) + (set.some(x => !x.f) ? (inst === 'oud' ? -.5 : .4) : 0) + (inst === 'oud' && pos > 5 ? 2 : 0), open: pos == null, from: -1}; });
    if (!c.length) throw Error(`Cannot play ${n.ms} on ${inst}`);
    if (prev) for (const x of c) { let best = 1e9; prev.forEach((p, i) => { const P = p.hand ?? 3, X = x.pos ?? P, k = p.cost + Math.max(0, Math.abs(X - P) - 1) * 1.1 + Math.abs(x.s - p.s) * .25 + (x.open && P > 4 ? 2.5 : 0); if (k < best) { best = k; x.from = i; x.hand = x.pos == null ? P : Math.abs(X - P) <= 3 ? (X < P ? X : X - P > 3 ? X : P) : X; } }); x.cost += best; } else c.forEach(x => x.hand = x.pos ?? 2);
    cols.push(c); prev = c;
  }
  const pick = []; let i = prev ? prev.indexOf(prev.reduce((a, b) => b.cost < a.cost ? b : a)) : 0; for (let k = cols.length - 1; k >= 0; k--) { pick[k] = cols[k][i].set; i = cols[k][i].from; }
  let out = [], bar = 0, k = 0; const num = d => +d.toFixed(4);
  for (const n of ns) { const b = Math.floor(n.t / beats + 1e-6); if (b > bar) { out.push('|'); bar = b; } out.push((n.ms.length ? pick[k++].map(x => `${6 - x.s}:${x.f}${n.tech}`).join('+') : 'r') + '*' + num(n.dur)); }
  return out.join(' ');
};
/* Piano voicings. full: root in the left hand, chord in the right. shell: root, then 3rd and 7th. rootless: 3 5 7 9, for playing with a bass player. */
const near = (ps, centre) => { let best = null; for (let k = 0; k < ps.length; k++) { let last = -99; const v = [...ps.slice(k), ...ps.slice(0, k)].map((p, i) => { let m = i ? last + 1 : Math.round((centre - 6 - p) / 12) * 12 + p; while (mod(m) !== mod(p)) m++; return last = m; }); for (const o of [-12, 0, 12]) { const w = v.map(m => m + o), d = Math.abs(w.reduce((a, b) => a + b, 0) / w.length - centre); if (!best || d < best.d) best = {d, w}; } } return best.w; };
const hands = (name, style = 'full', prev) => {
  const c = M.parseChord(name), q = M.QUALITIES[c.q].i, root = 36 + mod(c.p - 36) + (mod(c.p) < 4 ? 12 : 0), centre = prev ? prev.reduce((a, b) => a + b, 0) / prev.length : 63, third = q[1], sev = q.find(x => x === 10 || x === 11 || (x === 9 && q.length > 3) || (x === 9 && /dim|6/.test(c.q)));
  let rh = q; if (style === 'shell' || style === 'guide') rh = sev == null ? [third, 7].filter((x, i, a) => a.indexOf(x) === i) : [third, sev];
  if (style === 'rootless' && sev != null) { const nine = q.includes(1) ? 1 : q.includes(3) && q.includes(4) ? 3 : 2; rh = /^m7b5|dim/.test(c.q) ? [q[1], q[2], sev] : [third, /^(7|9|13)/.test(c.q) ? (q.includes(8) ? 8 : c.q === '7' ? 9 : q.includes(9) ? 9 : 7) : q[2], sev, nine]; }
  const uniq = [...new Set(rh.map(x => mod(c.p + x)))].sort((a, b) => mod(a - c.p) - mod(b - c.p));
  const ctr = Math.max(58, Math.min(68, centre)); return {lh: style === 'guide' || style === 'rootless' && sev != null ? [] : [root], rh: near(style === 'full' && uniq.length > 4 ? uniq.filter(p => p !== c.p) : uniq, ctr), label: c.label};
};
// Guitar shells: root, 3rd and 7th, close together on the neck.
const shellGrip = name => { const c = M.parseChord(name), base = /^(7|9|13)/.test(c.q) ? '7' : /^maj/.test(c.q) ? 'maj7' : /^m(7|9)/.test(c.q) ? 'm7' : null; const all = M.voicings(base ? c.root + base : name).filter(v => base ? /^S/.test(v.form) : v.base != null); return {...all.sort((a, b) => Math.abs(a.base - 6) - Math.abs(b.base - 6))[0], label: c.label}; };

/* Grips for a whole progression, each as close as possible to the one before.
   shell: root, 3rd, 7th. guide: 3rd and 7th only. colour: a ninth or thirteenth on top. full: the usual jazz grips. */
const COLOUR = {A: {7:'9', m7:'m9', maj7:'maj9', 6:'6/9', '':'maj9', m:'m9'}, J: {7:'13'}};
const choices = (name, style) => {
  const c = M.parseChord(name), all = n => M.voicings(n).filter(v => v.base != null);
  if (style === 'full') { const v = all(name).filter(x => ['A','E','J'].includes(x.form) && x.base <= 14); return (v.length ? v : all(name)).map(x => ({...x, label: c.label})); }
  if (style === 'colour') { const v = [...all(c.root + (COLOUR.A[c.q] ?? c.q)).filter(x => x.form === 'A'), ...all(c.root + (COLOUR.J[c.q] ?? c.q)).filter(x => x.form === 'J')]; return v.length ? v : all(name); }
  const base = /^(7|9|13)/.test(c.q) ? '7' : /^maj/.test(c.q) ? 'maj7' : /^m(7|9)/.test(c.q) ? 'm7' : null, sh = all(base ? c.root + base : name).filter(v => !base || /^S/.test(v.form)).map(v => ({...v, label: c.label}));
  if (style !== 'guide') return sh;
  const q = M.QUALITIES[c.q].i, want = [q[1], q[3] ?? q[2]].map(i => mod(c.p + i));
  return sh.map(v => { const keep = want.map(p => v.frets.findIndex((f, s) => f != null && mod(M.TUNE[s] + f) === p)).sort((a, b) => a - b), [a, b] = keep.map(s => v.frets[s]), g = a === b ? ['2','3'] : a < b ? ['1', b - a > 1 ? '3' : '2'] : [a - b > 1 ? '3' : '2','1']; return {...v, frets: v.frets.map((f, s) => keep.includes(s) ? f : null), fingers: v.frets.map((f, s) => s === keep[0] ? (f ? g[0] : '0') : s === keep[1] ? (f ? g[1] : '0') : 'x').join('')}; });
};
const grips = (chords, style = 'shell') => {
  const mid = v => { const f = v.frets.filter((x, s) => x != null && s > 1); return f.reduce((a, b) => a + b, 0) / f.length; }; let prev = null; const cols = [];
  for (const c of chords) { const cs = choices(c.name || c, style).map(v => { const m = mid(v); let from = -1, cost = 0; if (prev) { let best = 1e9; prev.forEach((p, i) => { const k = p.cost + Math.abs(p.m - m); if (k < best) { best = k; from = i; } }); cost = best; } return {v, m, from, cost: cost + Math.abs(m - 6) * .08}; }); cols.push(cs); prev = cs; }
  const out = []; let i = prev.indexOf(prev.reduce((a, b) => b.cost < a.cost ? b : a)); for (let k = cols.length - 1; k >= 0; k--) { out[k] = cols[k][i].v; i = cols[k][i].from; } return out;
};

/* Solo maker: chord tones on the beat, scale steps between, a rhythm that repeats, and a half-step lead into each new chord. */
const RH = {
  swing:['.5 .5 .5 .5 .5 .5 .5 .5','r.5 .5 .5 .5 1 r1','1.5 .5 1 r1','.5 .5 .5 .5 1.5 .5','r1 .5 .5 .5 .5 1'],
  blues:['r.5 .5 .5 .5 1 r1','1 .5 .5 1.5 r.5','.5 .5 1 .5 .5 1','r1 .5 .5 2'], funk:['.25 .25 .5 r.5 .5 .5 .25 .25 r1','r.5 .25 .25 .5 .5 .75 .25 r1','.5 .25 .25 1 r.5 .5 .5 .5'],
  long:['2 1 1','1.5 .5 2','r1 1 1 1','.5 .5 1 2'], rock:['.5 .5 .5 .5 1 r1','1 .5 .5 1 1','.5 .5 1 r.5 .5 1','.25 .25 .5 1 2'], latin:['.5 1 .5 1 .5 .5','r.5 .5 1 .5 1 .5','1.5 1.5 1']
};
const GROUP = {swing:'swing', shuffle:'blues', slow:'blues', gospel:'blues', funk:'funk', house:'funk', lofi:'swing', soul:'long', folk:'long', reggae:'latin', bossa:'latin', samba:'latin', salsa:'latin', arab:'latin', flam:'rock', rock:'rock', metal:'rock', country:'rock'};
const solo = ({chords, beats, scale, root, feel, seed, inst}) => {
  let s = seed * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const [lo, hi] = {guitar:[52,77], bass:[33,57], piano:[60,84]}[inst], fixed = scale === 'chord' ? null : M.SCALES[scale].i.map(i => mod(M.pc(root) + i)), bars = beats / 4, set = RH[GROUP[feel] || 'rock'], jazz = ['swing','blues'].includes(GROUP[feel]), A = pick(set), B = pick(set.filter(x => x !== A)), out = [];
  let at = Math.round((lo + hi) / 2), dir = 1; const chordAt = t => chords.findLast(c => c.t <= t + 1e-6);
  const seek = (from, ok, d) => { for (let k = 0; k < 13; k++) for (const x of [from + d * k, from - d * k]) if (x >= lo && x <= hi && ok(x)) return x; return from; };
  for (let b = 0; b < bars; b++) {
    if (b === bars - 1) { const c = chordAt(b * 4), tones = M.QUALITIES[M.parseChord(c.name).q].i.slice(0, 3).map(i => mod(M.parseChord(c.name).p + i)); at = seek(at, x => tones.includes(mod(x)), -dir); out.push({t: b * 4, dur: 3, ms: [at], tech: 'v'}, {t: b * 4 + 3, dur: 1, ms: [], tech: ''}); break; }
    let t = b * 4; const cells = (b % 4 === 2 ? B : b % 4 === 3 ? set.at(-1) : A).split(' ');
    cells.forEach((x, i) => {
      const rest = x[0] === 'r', dur = +x.replace('r', ''); if (rest) { out.push({t, dur, ms: [], tech: ''}); t += dur; return; }
      const c = chordAt(t), pc = M.parseChord(c.name), tones = M.QUALITIES[pc.q].i.map(i => mod(pc.p + i)), nx = chordAt((t + dur) % beats), key = fixed || M.SCALES[M.chordScale(c.name, nx.name)].i.map(i => mod(pc.p + i)), free = key.filter(p => tones.includes(p) || !tones.some(q => mod(q - p) === 1 && !key.includes(q)));
      if (at > hi - 4) dir = -1; else if (at < lo + 4) dir = 1; else if (rnd() < .28) dir = -dir;
      if (t % 1 === 0 || dur >= 1) at = seek(at + dir * (1 + Math.floor(rnd() * 3)), x => tones.includes(mod(x)), dir);
      else if (jazz && nx !== c && i === cells.length - 1) { const np = M.parseChord(nx.name), goal = seek(at + dir * 2, x => mod(x - np.p) === M.QUALITIES[np.q].i[1], dir); at = goal - dir; if (at < lo || at > hi) at = goal + dir; }
      else at = seek(at + dir, x => free.includes(mod(x)) || tones.includes(mod(x)), dir);
      out.push({t, dur, ms: [at], tech: dur >= 1.5 ? 'v' : ''}); t += dur;
    });
  }
  return out;
};
globalThis.Phrase = {spread, midi, parse, total, shift, fit, toTab, hands, shellGrip, grips, solo, TUNES, RANGE};
}
