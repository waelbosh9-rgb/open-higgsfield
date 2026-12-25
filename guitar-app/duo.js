// Learning together: the teacher says one small thing and plays it, then it is the student's turn. Works for tab, piano pieces and scales.
globalThis.Duo = A => {
const M = Music, P = Phrase, {T, both} = School, {S, $, $$, esc, own, halt, neck, pluck, tuning, isPiano, isOud, place, chordBox, scaleDots, teacher, Lk} = A;
const K = x => x, HAND = {l: K('left hand, the lit key'), r: K('right hand, the lit key'), rl: K('both hands, the lit keys')};
const live = {on: false, mic: false};   // once started, the next steps begin by themselves; the ear stays open too
const noteOf = (m, w, flats) => w.sp?.[M.mod(m)] || M.noteName(m, flats);

/* ---------- what there is to play: [{ms, names, at, chord, t, dur, bar, key}] ---------- */
const items = w => {
  const per = w.beats || 4;
  if (w.k === 'tab') return M.parseTab(w.src).events.filter(e => !e.bar && !e.rest).map(e => { const ms = e.notes.map(n => tuning()[n.s] + n.f), muted = e.notes.every(n => n.tech === 'x'); return {ms, muted, notes: e.notes, names: ms.map(m => noteOf(m, w, isOud() || w.flats)), chord: e.chord, up: e.dir === 'u', chop: e.chop, t: e.t, dur: e.dur, bar: Math.floor(e.t / per + 1e-6), key: (muted ? 'x' : e.chord || e.notes.map(n => n.s + ':' + n.f + n.tech).join('+'))}; });
  if (w.k === 'keys') { const at = {}, flats = w.flats ?? /[A-G]b\d/.test(`${w.r} ${w.l}`); for (const h of ['r','l']) if (w[h] && (w.hand || h) === h) for (const n of P.parse(w[h])) if (n.ms.length) { const o = at[n.t] ||= {ms: [], t: n.t, dur: 0, hands: ''}; o.ms.push(...n.ms); o.dur = Math.max(o.dur, n.dur); o.hands += h; if (h === 'l') o.left = n.ms; }
    return Object.values(at).sort((a, b) => a.t - b.t).map(o => ({...o, names: o.ms.map(m => noteOf(m, w, flats)), bar: Math.floor(o.t / per + 1e-6), key: o.hands + o.ms.join('+')})); }
  // A scale: one octave up from the first home note.
  const r = M.pc(w.root), set = M.SCALES[w.scale].i, out = []; let last = -1; const add = (m, n) => { if (m > last && set.includes(M.mod(m - r)) && (out.length || M.mod(m - r) === 0 || w.strings) && !(out.length && !w.strings && m > out[0].ms[0] + 12)) { last = m; out.push({ms: [m], notes: n && [n], names: [M.spell(w.root, M.mod(m - r))], t: out.length, dur: 1, bar: Math.floor(out.length / 4), key: 'm' + m}); } };
  if (isPiano()) for (let m = w.lo; m <= w.hi; m++) add(m); else for (const s of w.strings || [0,1,2,3,4,5]) if (tuning()[s] != null) for (let f = w.lo; f <= w.hi; f++) add(tuning()[s] + f, {s, f, tech: ''}); return out;
};
// Pieces of one or two bars, each only once. Longer pieces are learnt two bars at a time.
const parts = w => {
  if (w.k === 'scale') return w.roots ? [] : [{...w}]; if (w.k !== 'tab' && w.k !== 'keys') return [];
  const cut = s => s ? s.split('|').map(b => b.trim()) : [], tab = w.k === 'tab', R = cut(tab ? w.src : w.r), L = tab ? [] : cut(w.l), n = Math.max(R.length, L.length), per = n > 4 ? 2 : 1, seen = new Set(), out = [];
  for (let i = 0; i < n; i += per) { const r = R.slice(i, i + per).join(' | '), l = L.slice(i, i + per).join(' | '), id = r + '&' + l; if (seen.has(id)) continue; seen.add(id); const title = per > 1 && i + 1 < n ? T('Bars {a} and {b}', {a: i + 1, b: i + 2}) : T('Bar {a}', {a: i + 1}); out.push({...w, title, chs: null, ...(tab ? {src: r} : {r, l, flats: w.flats ?? /[A-G]b\d/.test(`${w.r} ${w.l}`)})}); }
  return out;
};
// One turn is one thing to play: first each new note alone, then a few notes, then the whole bar.
const plan = (list, lv) => {
  const out = [], seen = new Set(), bars = {}; for (const it of list) (bars[it.bar] ||= []).push(it);
  const all = Object.values(bars); for (const b of all) {
    if (lv < 2) for (const it of b) if (!seen.has(it.key)) { seen.add(it.key); out.push({kind: 'new', list: [it]}); }
    if (b.length > 5) for (let i = 0; i < b.length; i += 4) { const g = b.slice(i, i + 4); if (g.length > 1) out.push({kind: 'few', list: g}); }
    if (b.length > 1 || lv >= 2) out.push({kind: 'bar', list: b});
  }
  if (all.length > 1) out.push({kind: 'all', list}); return out;
};
const once = (names, nm) => { const o = []; for (const n of names) { const l = o.at(-1); if (l && l[0] === n) l[1]++; else o.push([n, 1]); } return o.map(([n, k]) => nm(n) + (k > 1 ? ' ×' + k : '')).join(', '); };

/* duo(host, w, {say, lv, next, title}): say is the sentence the teacher begins with. */
const duo = (host, w, o = {}) => {
  const list = items(w), turns = plan(list, o.lv ?? 0), slow = Math.max(42, Math.round((w.start || w.bpm || 80) * (w.start || w.mini ? 1 : .6))), per = w.beats || 4; if (!turns.length) return;
  let k = 0, me = 0, ear = null, at = -1, mine = false, slips = 0; const d = document.createElement('section'); d.className = 'w duo'; host.append(d);
  d.innerHTML = `${o.title ? `<h3>${esc(o.title)}</h3>` : ''}<div class="dtop"><b class="who"></b><ol class="dts" aria-hidden="true">${turns.map(() => '<li></li>').join('')}</ol></div><p class="dsay" role="status"></p>${w.k === 'tab' ? Lk.row(false) : ''}<div class="chipsn" dir="ltr"></div><div class="dpaper"></div><div class="dv"><div class="cb1 bx"></div><div class="nk"></div></div><div class="row dbt"><button class="go" data-a="go"></button><button data-a="hear">${T('Hear it again')}</button><button data-a="ear" aria-pressed="${live.mic}">${T('Listen to me')}</button><button class="ghost" data-a="skip">${T('Skip')}</button></div><p class="dnote"></p>`;
  const q = s => $(s, d), go = q('[data-a=go]'), sayP = q('.dsay'), note = q('.dnote'), who = q('.who'), chips = q('.chipsn');
  const fr = list.flatMap(i => (i.notes || []).map(n => n.f)), ks = list.flatMap(i => i.ms), hi = Math.max(...fr, 0), lo0 = Math.min(...fr.filter(Boolean), 99), lo = fr.length && (hi <= 7 || fr.includes(0)) ? 0 : Math.max(0, lo0 - 1);
  const nk = isPiano() ? neck(q('.nk'), {lo: Math.min(60, ...ks), hi: Math.max(71, ...ks), onTap: m => Sound.note(m, {dur: 2, vol: .6})}) : neck(q('.nk'), {lo, hi: Math.max(hi + 1, lo + 6), onTap: pluck});
  const dot = (it, cls) => it.muted ? [] : isPiano() ? it.ms.map((m, i) => ({m, label: it.names[i], cls: cls && (it.left?.includes(m) ? 'root' : cls)})) : (it.notes || []).map((n, i) => ({...n, label: it.names[i], cls}));
  // On a phone the neck is wider than the screen: bring the lit places into view.
  const show = () => Lk.bring(q('.nk'));
  const paint = i => { at = i; const t = turns[k].list, now = i >= 0 ? t[i] : null, seen = new Set(), ds = []; for (const [it, c] of [...(now ? [[now, 'hit']] : []), ...t.map(x => [x, turns[k].kind === 'new' ? 'root' : ''])]) for (const x of dot(it, c)) { const id = isPiano() ? x.m : x.s + ':' + x.f; if (!seen.has(id)) { seen.add(id); ds.push(x); } } nk.set(ds); show(); pg?.mark(i); $$('b', chips).forEach((x, j) => { x.classList.toggle('on', j === i); x.classList.toggle('was', mine && j < i); }); const c = now?.chord || t[0].chord; const view = w.k === 'tab' && Lk.can() ? Lk.kind() : 'box', it = now || t[0], solo = !c; q('.nk').hidden = view !== 'box'; q('.cb1').hidden = view !== 'chord' || it.muted; q('.cb1').innerHTML = view === 'chord' && !it.muted ? `<b dir="ltr">${esc(c || it.names.join(' + '))}</b>` + (c ? chordBox(M.voicing(c)) : chordBox(Lk.oneNote(it), 9, null, true)) : ''; };
  // The same notes as lines or as sheet music, above the neck.
  let pg = null; const page = () => { const h = q('.dpaper'), t = turns[k]?.list; pg = null; h.innerHTML = ''; h.hidden = w.k !== 'tab' || !Lk.can() || ['box','chord'].includes(Lk.kind()) || !t || go.dataset.a === 'again' || go.dataset.a === 'next'; if (h.hidden) return; const b0 = t[0].bar, bars = []; t.forEach(x => { (bars[x.bar - b0] ||= []).push({...x, t: x.t - b0 * per, dir: x.up ? 'u' : 'd'}); }); const full = [...bars].map(b => b || []), box = document.createElement('div'); h.append(box); pg = Lk.paper(box, {name: ''}, {notes: full.flat(), bars: full, per, nameOf: n => noteOf(tuning()[n.s] + n.f, w, w.flats)}); pg.mark(at); };
  const words = (t, nm) => { const it = t.list[0], names = t.list.map(x => x.muted ? T('muted') : x.chord || x.names.join('+')), f = x => /^[A-G](#|b|½♭|½♯)?$/.test(x) ? nm(x) : x.split('+').map(y => /^[A-G](#|b|½♭|½♯)?$/.test(y) ? nm(y) : y).join(' + ');
    if (t.kind === 'new') return it.muted ? T('Touch the string lightly so it only clicks.') : it.chord ? T(it.up ? 'Strum {c} upwards.' : 'Strum {c} downwards.', {c: it.chord}) : T('This is {n}: {p}.', {n: it.names.map(nm).join(' + '), p: isPiano() ? T(HAND[it.hands] || HAND.rl) : it.notes.map(n => place(n)).join(' + ')});
    const line = nm === both ? once(names, f) : names.map(f).join(', ');
    if (t.kind === 'all') return T('Now everything together, slowly.'); return (t.kind === 'few' ? T('A few notes: {n}.', {n: line}) : T('Now the whole bar: {n}.', {n: line})); };
  const label = (a, b = '') => { who.textContent = a; d.dataset.s = b; };
  const play = done => { const t = turns[k].list, t0 = t[0].t - (turns[k].kind === 'bar' ? t[0].t % 1 : 0), end = t.at(-1).t + t.at(-1).dur - t0, tok = me; Sound.start({bpm: turns[k].kind === 'new' ? 60 : slow, swing: w.swing, beats: end + .3, loop: false, need: [], events: [...t.map((it, i) => ({t: it.t - t0, show: () => tok === me && paint(i), play: (at, spb, bus) => ring(it, at, spb, bus)})), {t: end + .15, show: () => { if (tok === me) done(); }}]}); };
  const ring = (it, at, spb, bus) => { const dur = it.dur * spb; if (it.muted) return it.notes.forEach(n => Sound.note(50, {at, dur: .1, vol: .5, tech: 'x', bus})); if (it.chord) return Sound.strum(it.ms, {at, up: it.up, dur: it.chop ? .07 : dur, vol: .55, tone: w.tone, bus}); it.ms.forEach((m, i) => Sound.note(m, {at, dur: dur * 1.1, vol: .62 / Math.sqrt(it.ms.length), tech: it.notes?.[i].tech || '', from: m - 2, tone: w.tone, bus})); };
  // The teacher's half: say it, play it, then hand over.
  const teach = async (again, first) => {
    const tok = ++me, t = turns[k]; mine = false; slips = 0; note.textContent = ''; note.className = 'dnote'; $$('.dts li', d).forEach((x, i) => x.className = i < k ? 'was' : i === k ? 'is' : ''); go.hidden = false; go.textContent = T('I played it'); go.disabled = true;
    chips.innerHTML = t.list.map(x => `<b style="--d:${Math.min(4, Math.max(1, x.dur * 1.4))}">${x.muted ? '×' : esc(x.chord || x.names.join(' '))}</b>`).join(''); chips.hidden = t.list.length > 32; page();
    label(T('Listen'), 'hear'); sayP.textContent = words(t, both); paint(-1);
    if (S.coach.say && !again) { if (first && o.say) { await teacher.say(o.say); if (tok !== me) return; } await teacher.say(words(t, teacher.name)); if (tok !== me) return; }
    play(() => { mine = true; go.disabled = false; label(T('Now you'), 'you'); paint(ear ? 0 : -1); at = Math.max(at, 0); if (ear) at = skipMuted(0); });
  };
  const skipMuted = i => { const t = turns[k].list; while (i < t.length && t[i].muted) i++; if (i >= t.length) { setTimeout(pass, 900); } else paint(i); return i; };
  const pass = () => { if (!mine) return; mine = false; me++; if (k >= turns.length - 1) return end(); label(T('Good.'), 'ok'); k++; const tok = me; setTimeout(() => { if (tok === me) teach(); }, ear ? 700 : 250); };
  const end = () => { me++; Sound.stop(); $$('.dts li', d).forEach(x => x.className = 'was'); nk.set([]); q('.dpaper').hidden = true; label(T('Good.'), 'ok'); sayP.textContent = T('You can do this now. Go on, or play it once more.'); chips.innerHTML = ''; q('.cb1').hidden = true; go.disabled = false; go.textContent = o.next ? T('Next step') : T('Again'); go.dataset.a = o.next ? 'next' : 'again'; $$('[data-a=hear],[data-a=skip]', d).forEach(b => b.hidden = true); const tok = me; if (S.coach.say) teacher.say(T('Good.'), {quick: true}); if (ear && o.next) setTimeout(() => { if (tok === me && d.isConnected) o.next(); }, 1800); };
  const open = async () => { const b = q('[data-a=ear]'); if (ear) { ear(); ear = null; live.mic = false; b.setAttribute('aria-pressed', false); return; }
    const stop = await teacher.listen({target: () => { const it = mine && at >= 0 && turns[k].list[at]; return it && !it.muted ? it.ms : null; },
      right: () => { slips = 0; S.coach.total++; S.coach.right++; note.textContent = ''; const n = at + 1; if (n >= turns[k].list.length) { A.save(); pass(); } else at = skipMuted(n); },
      wrong: (h, miss, x) => { if (!mine) return; S.coach.total++; const it = turns[k].list[at], [a, b] = teacher.verdict({ms: it.ms, names: it.names, at: it.notes?.length === 1 && it.notes[0]}, h, miss, x); note.className = 'dnote no'; note.textContent = a; if (++slips % 3 === 0) { teach(true); } else teacher.tell(b); },
      fail: t => { live.mic = false; b.setAttribute('aria-pressed', false); note.className = 'dnote no'; note.textContent = t; }});
    if (!d.isConnected || !live.on || !live.mic) return stop(); ear = stop; b.setAttribute('aria-pressed', true); if (mine) at = skipMuted(0); };
  const begin = () => { own(() => { me++; mine = false; ear?.(); ear = null; teacher.hush(); label('', ''); go.disabled = false; go.hidden = false; go.dataset.a = 'go'; go.textContent = T('Start together'); $$('[data-a=hear],[data-a=skip],[data-a=ear]', d).forEach(b => b.hidden = b.dataset.a !== 'ear'); }); live.on = true; k = 0; go.dataset.a = 'did'; $$('[data-a=hear],[data-a=skip]', d).forEach(b => b.hidden = false); Sound.init(); if (live.mic) { live.mic = true; open(); } teach(false, true); };
  d.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (!a) return; if (a === 'go' || a === 'again') begin(); else if (a === 'did') pass(); else if (a === 'next') o.next(); else if (a === 'hear') teach(true); else if (a === 'skip') { me++; mine = true; Sound.stop(); teacher.hush(); pass(); } else if (a === 'ear') { live.mic = !live.mic; if (go.dataset.a === 'go') { e.target.closest('button').setAttribute('aria-pressed', live.mic); } else if (live.mic) open(); else if (ear) { ear(); ear = null; e.target.closest('button').setAttribute('aria-pressed', false); } } };
  go.textContent = T('Start together'); $$('[data-a=hear],[data-a=skip]', d).forEach(b => b.hidden = true); sayP.textContent = words(turns[0], both); Lk.on(d, () => { page(); paint(at); });
  if (o.auto && live.on) queueMicrotask(() => { if (d.isConnected) begin(); }); return {begin};
};
return {duo, parts, items, plan, get live() { return live; }};
};
