{
const M = Music, {T, both, sol} = School, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const view = $('#view'), KEY = 'fretwise-v1';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const say = t => { $('#say').textContent = t; };
const S = {lang:'', names:'abc', name:'', why:-1, days:{}, done:{}, step:{}, whole:false, lefty:false, jam:{id:'blues', key:'A', bpm:0, mix:{drums:true, bass:true, chords:true}, scale:''}, chord:{root:'C', q:''}, sc:{root:'A', id:'minpent', deg:true}, met:{bpm:80, n:4, sub:1}, best:{ear:0, neck:0}, tone:'jazz', look:'tab', log:{}, jz:{room:'shell', at:{}, st:0, key:'C', form:'ii', tab:'band', seed:1}, vol:80, inst:'guitar', chosen:false, lvl:{}, rank:{}, began:{}, at:{}, aloud:false, coach:{say:true, right:0, total:0}, chat:{m:[]}, mq:{id:'rast', root:'', step:0, iqa:'maqsum'}, lib:{mode:'style', id:'blues', key:'', step:0, seed:1, song:0, skey:'', voice:'', chords:'Am | F | C | G', feel:'rock', bpm:90}, tr:{on:false, up:5, every:2}, loop:{piece:'melody:0', chords:['Dm7','G7','Cmaj7','']}};
const OLD = {guitar:[0,2,5,8], bass:[0,1,3,4], piano:[0,1,3,4], oud:[0,1,3,4]};   // how levels were saved before there were five
const merge = o => { if (!o) return; for (const k in S) if (o[k] !== undefined) S[k] = typeof S[k] === 'object' ? {...S[k], ...o[k]} : o[k]; for (const k in S.lvl) S.rank[k] ??= Math.max(0, OLD[k]?.indexOf(S.lvl[k]) ?? 0); S.lvl = {}; for (const k in S.rank) if (!(S.rank[k] >= 0 && S.rank[k] < 5)) S.rank[k] = 0; if (!Jam.JAMS[S.jam.id]) S.jam.id = 'blues'; if (!['tab','sheet','box'].includes(S.look)) S.look = 'tab'; if (!M.SCALES[S.sc.id]) S.sc.id = 'minpent'; if (!['nylon','jazz'].includes(S.tone)) S.tone = 'jazz'; if (!COURSES[S.inst] || S.inst === 'read') S.inst = 'guitar'; if (!M.MAQAM[S.mq.id]) S.mq.id = 'rast'; if (!M.IQA[S.mq.iqa]) S.mq.iqa = 'maqsum'; if (!Array.isArray(S.chat.m)) S.chat.m = []; };
try { merge(JSON.parse(localStorage.getItem(KEY))); } catch {}
// Which course is on the page: the instrument's own, or reading music, which is the same for every instrument.
let CK = 'guitar'; const useCourse = k => { CK = k; globalThis.COURSE = COURSES[k]; globalThis.LESSONS = COURSE.flatMap(u => u.l); };
// The chosen instrument sets the course, the tuning and the sound. Strings keep the numbers of the guitar, so the bass uses 2 to 5.
const useInst = i => { S.inst = i; document.documentElement.dataset.inst = i; useCourse(i); $('#here').textContent = T(NAME[i]); $('#voice').closest('label').hidden = i !== 'guitar'; return Sound.setVoice({bass:'ebass', piano:'piano', oud:'oud'}[i] || S.tone); };
const K = x => x, NAME = {guitar:K('Guitar'), bass:K('Bass guitar'), piano:K('Piano'), oud:K('Oud'), read:K('Read music')};
const isOud = () => S.inst === 'oud', tuning = () => Phrase.TUNES[S.inst] || M.TUNE, lowHz = () => S.inst === 'bass' ? 36 : isOud() ? 55 : 65, low = () => S.inst === 'bass' ? 2 : 0, isPiano = () => S.inst === 'piano';
const range = () => isPiano() ? [48, 83] : isOud() ? [0, 9] : [0, 15], art = (i, k = CK) => `img/${k === 'read' ? ['piano3','room4','piano5','room9','piano6','room11'][i] : (k === 'guitar' ? 'room' : k) + (i + 1)}.webp`;
// The oud has no frets. Positions count in half steps from the nut, and .5 is a quarter tone. This is the finger that plays them.
const finger = f => !f ? 0 : f <= 2 ? 1 : f <= 3 ? 2 : f <= 4 ? 3 : f <= 5 ? 4 : f <= 7 ? 1 : f <= 8 ? 2 : f <= 9 ? 3 : 4;
let mine = null; // the viewer's private collection, when signed in
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const isDone = id => !!S.done[id]?.on;
const setDone = (id, on) => { S.done[id] = {on, at: Date.now()}; save(); mine?.doc(id).set(S.done[id]).catch(() => {}); };
// The name on a dot: C D E, or Do Re Mi when the student prefers it.
const nn = n => S.names === 'sol' ? sol(n) : n;
const rank = (k = CK) => S.rank[k] || 0, levelOf = (n = rank(), k = CK) => COURSES[k].filter(u => u.lv === n).flatMap(u => u.l), nextLesson = () => levelOf().find(l => !isDone(l.id));

/* ---------- drawings ---------- */
const INLAY = [3,5,7,9,12,15];
// A horizontal neck, thin string on top like tab. dots: [{s, f, label, cls}]
const neck = (host, {lo = 0, hi = 12, dots = [], onTap}) => {
  if (isPiano()) return St.keyboard(host, {lo, hi, dots, onTap}); host.classList.remove('kb'); const s0 = low(), rows = 5 - s0, oud = isOud();
  const W = 1240, open = lo <= 1, x0 = open ? 62 : 10, top = 26, gap = 38, n = hi - (open ? 0 : lo - 1), first = open ? 0 : lo - 1;
  const k = 2 ** (-1/22), sum = (1 - k**n) / (1 - k), unit = (W - x0 - 14) / sum, fx = i => x0 + unit * (1 - k**i) / (1 - k);
  const X = x => S.lefty ? W - x : x, sy = s => top + (5 - s) * gap, cx = f => f === 0 ? X(x0 - 30) : oud ? X(Math.min(W - 20, fx(f - first))) : X((fx(f - first - 1) + fx(f - first)) / 2);
  const bot = top + gap*rows + 22;
  let h = `<rect width="${W}" height="${bot}" y="0" fill="url(#rw)"/><g opacity=".22" stroke="#1c0c08" stroke-width="1.5" fill="none">${[18,63,97,141,188,214].map((y, i) => `<path d="M0 ${y}C${300+i*40} ${y-9} ${700-i*30} ${y+11} ${W} ${y-3}"/>`).join('')}</g>`;
  if (!oud) for (const f of INLAY) if (f > first && f <= hi) h += (f === 12 ? [sy(s0 ? 2 : 1)-gap/2, sy(s0 ? 4 : 3)-gap/2] : [sy(s0 ? 3 : 2)-gap/2]).map(y => `<circle cx="${cx(f)}" cy="${y}" r="10" fill="#e9e6dc" opacity=".85"/>`).join('');
  for (let i = open ? 1 : 0; i <= n; i++) { const x = X(fx(i)); h += oud ? `<path d="M${x} 0V${bot}" stroke="#fff" stroke-opacity=".16" stroke-width="2" stroke-dasharray="3 9"/>` : `<rect x="${x-3}" width="6" height="${bot}" fill="#b9bec4"/><rect x="${x-2}" width="2" height="${bot}" fill="#f4f6f8"/>`; }
  if (open) h += `<rect x="${X(x0)-6}" width="12" height="${bot}" fill="#f3efe2"/>`;
  for (let s = s0; s < 6; s++) { const w = (s0 ? [0,0,9,7.5,6,5] : [6,5,4,3,2.2,1.8])[s]; if (oud) { const g = s ? [-3.4, 3.4] : [0]; h += g.map(d => `<rect x="0" y="${sy(s)+d-w/4}" width="${W}" height="${Math.max(1.6, w*.6)}" fill="${s < 4 ? '#cfae7a' : '#f1ead6'}"/>`).join(''); } else h += `<rect x="0" y="${sy(s)-w/2+2.5}" width="${W}" height="${w}" fill="#00000059"/><rect x="0" y="${sy(s)-w/2}" width="${W}" height="${w}" fill="${s < 3 || s0 ? '#cfae7a' : '#dfe4e8'}"/><rect x="0" y="${sy(s)-w/2}" width="${W}" height="${w/3}" fill="#ffffff80"/>`; }
  if (!oud) for (let f = Math.max(1, first + 1); f <= hi; f++) if (INLAY.includes(f) || f === first + 1) h += `<text x="${cx(f)}" y="${bot+15}" fill="var(--nk,currentColor)">${f}</text>`;
  h += `<g class="dots"></g>`;
  if (onTap && oud) for (let s = 0; s < 6; s++) for (let f = 0; f <= hi; f += .5) { const a = f ? Math.max(x0, fx(f - .25)) : 0, b = f ? Math.min(W, fx(f + .25)) : x0; h += `<rect class="tap" data-s="${s}" data-f="${f}" x="${S.lefty ? W-b : a}" y="${sy(s)-gap/2}" width="${b-a}" height="${gap}"/>`; }
  else if (onTap) for (let s = s0; s < 6; s++) for (let f = open ? 0 : lo; f <= hi; f++) { const a = f ? fx(f-first-1) : 0, b = f ? fx(f-first) : x0; h += `<rect class="tap" data-s="${s}" data-f="${f}" x="${S.lefty ? W-b : a}" y="${sy(s)-gap/2}" width="${b-a}" height="${gap}"/>`; }
  host.classList.add('neck');
  host.innerHTML = `<svg viewBox="0 0 ${W} ${bot+30}" role="img" aria-label="${oud ? T('Oud neck') : T(s0 ? 'Bass neck, frets {a} to {b}' : 'Guitar neck, frets {a} to {b}', {a:lo, b:hi})}"><defs><linearGradient id="rw" x2="0" y2="1"><stop stop-color="${oud ? '#2d1a16' : '#6b3a2a'}"/><stop offset="1" stop-color="${oud ? '#180d0b' : '#46231a'}"/></linearGradient></defs>${h}</svg>`;
  const g = $('.dots', host), set = ds => { g.innerHTML = ds.filter(d => d.f >= (open ? 0 : lo) && d.f <= hi).map(d => `<circle class="dot ${d.cls || ''}" cx="${cx(d.f)}" cy="${sy(d.s)}" r="${oud ? 18.5 : 16}"/><text x="${cx(d.f)}" y="${sy(d.s)}"${String(d.label ?? '').length > 2 ? ' class="long"' : ''}>${d.label ?? ''}</text>`).join(''); };
  set(dots);
  if (S.lefty) host.scrollLeft = 9999;
  if (onTap) host.onclick = e => { const t = e.target.closest('.tap'); if (t) onTap(+t.dataset.s, +t.dataset.f); };
  return {set};
};
const pluck = (s, f) => Sound.note(f == null ? s : tuning()[s] + f, {dur: 1.8, vol: .6});
const scaleDots = (root, id, lo, hi, {tones, chord, degrees = true} = {}) => {
  const r = M.pc(root), out = [], keys = isPiano();
  for (let s = keys ? 5 : low(); s < 6; s++) for (let f = lo; f <= hi; f++) {
    const p = M.mod(keys ? f : tuning()[s] + f), d = M.mod(p - r), inS = M.SCALES[id].i.includes(d), tone = tones?.includes(p);
    if (inS || tone) out.push({s, f, m: f, label: degrees ? M.DEG[d] : nn(tone && chord ? M.spell(chord, p - M.pc(chord), false) : M.spell(root, d)), cls: tones ? (p === tones[0] ? 'root' : tone ? 'tone' : '') : d === 0 ? 'root' : ''});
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
const boxBtn = v => `<button class="box" data-fr="${v.frets.map(f => f ?? 'x')}" aria-label="${T('Play')} ${v.label}, ${T(FORM[v.form])}"><b>${v.label}</b>${Lk.chordPic(v)}<small>${T(FORM[v.form])}</small></button>`;
view.addEventListener('click', e => { const b = e.target.closest('.box'); if (b) Sound.strum(M.midis(b.dataset.fr.split(',').map(f => f === 'x' ? null : +f)), {dur: 2.4, spread: .035, vol: .6}); });

/* ---------- players ---------- */
let stopUI = null;
const halt = () => { Sound.stop(); stopUI?.(); stopUI = null; };
const own = fn => { halt(); stopUI = fn; };
let uid = 0;
const place = n => !n.f ? T('string {s} open', {s:6-n.s}) : isOud() ? T('string {s}, finger {f}', {s:6-n.s, f:finger(n.f)}) + (n.f > 5 ? ' ' + T('(higher up the neck)') : '') : T('string {s}, fret {f}', {s:6-n.s, f:n.f});
const where = (n, bare, sp) => { const m = tuning()[n.s] + n.f; return bare === true ? place(n) : `${both(sp?.[M.mod(m)] || M.noteName(m, isOud()))}${School.lang === 'ar' ? '،' : ','} ${place(n)}`; };
const tapper = fn => { let ts = []; return () => { const t = performance.now(); if (ts.length && t - ts.at(-1) > 2000) ts = []; ts.push(t); ts = ts.slice(-6); if (ts.length > 1) fn(60000 * (ts.length - 1) / (t - ts[0])); }; };
/* The practice deck: play, tempo, loop region and speed trainer. Every player in the app uses it.
   o: {bpm, goal, per, bars, events(), swing, guitar, onOff, onRegion(a, b), onBpm} */
let pad = null;
// While something plays and its deck is off the screen, a small bar keeps stop and tempo within reach.
const mini = document.createElement('div'); mini.id = 'mini'; mini.hidden = true; document.body.append(mini);
mini.onclick = e => { const x = e.target.closest('button'); if (!x || !pad) return; x.dataset.d ? pad.nudge(+x.dataset.d) : halt(); };
let seen = true; const eye = new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; float(); });
const float = () => { mini.hidden = !pad?.on || seen || !pad.host.isConnected; const o = $('output', mini); if (o) o.textContent = pad?.bpm; };
const deck = (host, o) => {
  const id = 'd' + uid++, per = o.per || 4, n = o.bars, top = Math.max(200, o.goal + 60), pre = [[.6,'Slow'],[.8,'Medium'],[1,'Full speed']]; let bpm = o.bpm, me = null, a = 0, b = n - 1, round = 0, goal = Math.min(top, bpm >= o.goal ? bpm + 20 : o.goal);
  const whole = o.chs?.length ? k => o.chs.findLast(c => c.t <= k + 1e-6) || o.chs[0] : null;
  host.className = 'deck'; host.innerHTML = `${o.title ? `<div class="what"><p>${T('Practising now')}<b>${esc(o.title)}</b></p><p${n > 1 ? '' : ' hidden'}>${T('Bar')}<b class="wb" dir="ltr"></b></p>${whole ? `<p>${T('Chord now and next')}<b class="wc" dir="ltr"></b></p>` : ''}<p>${T('Loop')}<b class="wl"></b></p></div>` : ''}<div class="main"><button class="go play" data-a="play">${T('Play')}</button>
      <div class="tempo"><button data-d="-5" aria-label="${T('Slower')}">−</button><p><output>${bpm}</output><small>BPM</small></p><button data-d="5" aria-label="${T('Faster')}">+</button></div>
      <div class="fine"><input type="range" id="${id}b" min="30" max="${top}" value="${bpm}" aria-label="${T('Tempo')}"><div class="pre">${pre.map(([p, t]) => `<button data-p="${Math.max(30, Math.round(o.goal * p))}">${T(t)}</button>`).join('')}<button data-a="tap">${T('Tap tempo')}</button></div></div></div>
    <div class="now"><span class="beats" aria-hidden="true">${'<i></i>'.repeat(per)}</span><span class="round" role="status"></span></div>
    ${o.chips !== false && n > 1 ? `<div class="reg"><h4>${T('Practice loop')}</h4><p>${T('Tap a bar to repeat only that bar. Tap another one to repeat everything between them.')}</p><div class="pick" role="group" aria-label="${T('Practice loop')}"><button data-r="all">${T('Whole piece')}</button>${Array.from({length:n}, (_, i) => `<button data-r="${i}" aria-label="${T('Bar {a}', {a:i+1})}">${i + 1}</button>`).join('')}</div></div>` : ''}
    <div class="opt"><label class="fld"><input type="checkbox" class="sw1" id="${id}t"${S.tr.on ? ' checked' : ''}> <b>${T('Speed trainer')}</b></label><label class="fld"><input type="checkbox" class="sw1" id="${id}c"${o.click ? ' checked' : ''}> ${T('Click')}</label>${o.guitar ? `<label class="fld"><input type="checkbox" class="sw1" id="${id}g" checked> ${T({guitar:'Hear the guitar', bass:'Hear the bass', piano:'Hear the piano', oud:'Hear the oud'}[S.inst])}</label>` : ''}${o.band ? `<label class="fld"><input type="checkbox" class="sw1" id="${id}h" checked> ${o.band === 'trio' ? T('Band: bass, drums and piano') : T('Hear the chords')}</label>` : ''}</div>
    <div class="tr"${S.tr.on ? '' : ' hidden'}><p>${T('It gets faster by itself while you play.')}</p><label class="fld" for="${id}u">${T('Faster by')} <select id="${id}u">${opts([[2,'+2'],[3,'+3'],[5,'+5'],[10,'+10']], S.tr.up)}</select></label><label class="fld" for="${id}e">${T('after')} <select id="${id}e">${opts([[1,T('every round')],[2,T('2 rounds')],[4,T('4 rounds')]], S.tr.every)}</select></label><label class="fld" for="${id}m">${T('up to')} <input type="number" inputmode="numeric" id="${id}m" min="30" max="${top}" value="${goal}"></label></div>`;
  const q = s => $(s, host), btn = q('.play'), out = q('output'), rng = q('input[type=range]'), msg = q('.round'), lights = $$('.beats i', host);
  const paint = () => { out.textContent = bpm; rng.value = bpm; $$('[data-p]', host).forEach(x => x.setAttribute('aria-pressed', +x.dataset.p === bpm)); const all = a === 0 && b === n - 1; $$('[data-r]', host).forEach(x => x.setAttribute('aria-pressed', x.dataset.r === 'all' ? all : !all && +x.dataset.r >= a && +x.dataset.r <= b)); };
  let heard = 0; const at = k => { const c = a * per + k, bar = Math.floor(c / per); if (o.title) { const w = q('.wb'); w.textContent = `${bar + 1} / ${n}`; if (whole) { const x = whole(c), nx = o.chs[(o.chs.indexOf(x) + 1) % o.chs.length]; q('.wc').textContent = nx.name === x.name ? x.name : `${x.name} → ${nx.name}`; } q('.wl').textContent = n === 1 || (a === 0 && b === n - 1) ? T('Whole piece') : a === b ? T('Bar {a}', {a: a + 1}) : T('Bars {a} to {b}', {a: a + 1, b: b + 1}); const m = $('.mt', mini); if (m && me) m.textContent = `${o.title} · ${bar + 1}/${n}${whole ? ' · ' + whole(c).name : ''}`; } $$('[data-r]', host).forEach(x => x.classList.toggle('here', !!me && +x.dataset.r === bar)); };
  const keep = () => { const s = heard ? (Date.now() - heard) / 1000 : 0; heard = 0; if (s < 8 || !o.title) return; const L = S.log, x = L[o.title] || {s: 0, bpm: 0}; L[o.title] = {s: Math.round(x.s + s), bpm: Math.max(x.bpm, bpm), last: bpm, t: Date.now(), h: location.hash.slice(1), i: S.inst, ...(o.back ? {z: o.back} : {})}; const ks = Object.keys(L).sort((p, r) => L[r].t - L[p].t); ks.slice(40).forEach(k => delete L[k]); save(); };
  const set = v => { bpm = Math.max(30, Math.min(top, Math.round(v))); if (me) me.bpm = bpm; paint(); o.onBpm?.(bpm); float(); };
  const off = () => { keep(); me = null; btn.textContent = T('Play'); btn.classList.remove('on'); msg.textContent = ''; lights.forEach(x => x.classList.remove('on')); at(0); o.onOff?.(); eye.disconnect(); mini.hidden = true; };
  const tell = () => { msg.textContent = T('Round {n}', {n:round}) + (S.tr.on ? ' · ' + (bpm >= goal ? T('Goal reached. Bravo!') : T('Faster in: {n}', {n:S.tr.every - (round - 1) % S.tr.every})) : ''); };
  const play = count => {
    own(off); pad = api; round = 0; heard = Date.now(); const A = a * per, B = (b + 1) * per, ev = o.events().filter(e => e.t >= A - 1e-6 && e.t < B - 1e-6).map(e => ({...e, t: e.t - A}));
    for (let k = 0; k < B - A; k++) ev.push({t: k, play: (at, s, bus) => q(`#${id}c`)?.checked && Sound.drum[k % per ? 't' : 'T'](at, .9, bus), show: () => { if (!k) { round++; tell(); } at(k); lights.forEach((x, z) => x.classList.toggle('on', z === k % per)); }});
    me = Sound.start({events: ev, beats: B - A, bpm, swing: o.swing, countIn: count ? per : 0, need: o.need, onEnd: off, onLoop: m => { if (S.tr.on && m.round % S.tr.every === 0 && bpm < goal) { set(Math.min(goal, bpm + S.tr.up)); m.bpm = bpm; } }});
    btn.textContent = T('Stop'); btn.classList.add('on'); msg.textContent = count ? T('Get ready') : '';
    mini.innerHTML = `${o.title ? '<span class="mt" dir="auto"></span>' : ''}<button data-d="-5" aria-label="${T('Slower')}">−</button><output>${bpm}</output><button data-d="5" aria-label="${T('Faster')}">+</button><button class="go">${T('Stop')}</button>`; mini.classList.toggle('up', !!$('.bar2')); seen = true; eye.observe(btn);
    if (count && innerWidth < 760 && o.look) { const y = o.look(a).getBoundingClientRect().top; if (y < 110) scrollBy({top: y - 130, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); }
  };
  const api = {host, toggle: () => me ? halt() : play(true), again: () => me && play(false), nudge: d => set(bpm + d), get on() { return !!me; }, get bpm() { return bpm; }, guitar: () => q(`#${id}g`)?.checked !== false, band: () => q(`#${id}h`)?.checked};
  const tap = tapper(set);
  host.onclick = e => { const x = e.target.closest('button'); if (!x) return; pad = api; const d = x.dataset;
    if (d.a === 'play') api.toggle(); else if (d.a === 'tap') tap(); else if (d.d) set(bpm + +d.d); else if (d.p) set(+d.p);
    else if (d.r) { const k = +d.r, all = a === 0 && b === n - 1; if (d.r === 'all' || (!all && a === b && a === k)) { a = 0; b = n - 1; } else if (!all && a === b) { [a, b] = [Math.min(a, k), Math.max(a, k)]; } else a = b = k; paint(); at(0); o.onRegion?.(a, b); api.again(); } };
  rng.oninput = () => set(+rng.value);
  q(`#${id}t`).onchange = e => { S.tr.on = e.target.checked; save(); q('.tr').hidden = !S.tr.on; if (me && round) tell(); };
  q(`#${id}u`).onchange = e => { S.tr.up = +e.target.value; save(); }; q(`#${id}e`).onchange = e => { S.tr.every = +e.target.value; save(); };
  q(`#${id}m`).onchange = e => { goal = Math.max(30, Math.min(top, Math.round(+e.target.value) || o.goal)); e.target.value = goal; };
  paint(); at(0); if (!pad?.host.isConnected) pad = api; return api;
};
// Keyboard: space plays and stops, the arrows change the tempo.
addEventListener('keydown', e => {
  if (!pad?.host.isConnected || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button,a,input,select,summary,dialog,[role=button]')) return;
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) pad.toggle(); } else if (pad.on && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); pad.nudge(e.key === 'ArrowUp' ? 1 : -1); }
});
// Soft piano chords under a melody.
const band = (chs, on) => { let last; return (chs || []).map(c => { const h = last = Phrase.hands(c.name, 'full', last?.rh); return {t: c.t, play: (at, spb, bus) => on() && Sound.strum([...h.lh, ...h.rh], {at, dur: c.len * spb * .95, vol: .3, spread: .012, as: 'piano', bus})}; }); };
// The same with a rhythm section: double bass and drums under the piano. feel: swing, ballad, bossa, funk.
const trio = (chs, on, feel, bare) => { const end = chs.at(-1).t + chs.at(-1).len, out = bare ? [] : band(chs, on), D = Jam.DRUM[feel]; chs.forEach((c, i) => { for (const [t, m] of Jam.bassLine(feel, c, chs[(i + 1) % chs.length])) out.push({t: c.t + t, play: (at, spb, bus) => on() && Sound.note(m, {at, dur: spb * .85, vol: .55, as: 'bass', bus})}); }); for (let b = 0; b < end; b += 4) for (const [k, ts] of Object.entries(D)) for (const t of ts) if (b + t < end) out.push({t: b + t, play: (at, spb, bus) => on() && Sound.drum[k](at, t % 1 ? .5 : .8, bus)}); return out; };
const chordsOf = ns => { const o = []; for (const e of ns) if (e.chord && o.at(-1)?.name !== e.chord) o.push({name: e.chord, t: e.t}); return o; };
const tabWidget = (host, w) => {
  const per = w.beats || 4;
  let pp = {els: []}, reg = [0, 1e9], d; const rd = Lk.read(w), {nameOf, notes} = rd;
  host.innerHTML = `<h3>${esc(T(w.name))}</h3>${Lk.row()}<div class="tab"></div><p class="read">${T('Tap any note to hear it and see its name.')}</p><div class="co"></div><div class="dk"></div>`;
  const box = $('.tab', host), dim = () => pp.els.forEach(x => { const k = Math.floor(notes[x.dataset.i].t / per + 1e-6); x.classList.toggle('off', k < reg[0] || k > reg[1]); });
  const draw = () => { pp = Lk.paper(box, w, rd); dim(); };
  Lk.on(host, draw); let lastW = box.clientWidth; const tabRO = new ResizeObserver(() => { if (Math.abs(box.clientWidth - lastW) > 4) { lastW = box.clientWidth; draw(); } }); tabRO.observe(box);
  const from = {}; const lastF = {}; notes.forEach((e, i) => e.notes?.forEach(n => { from[i + '-' + n.s] = lastF[n.s]; lastF[n.s] = n.f; }));
  const sound = (e, i, at, spb, bus) => {
    if (e.rest) return; const ms = e.notes.map(n => tuning()[n.s] + n.f), dur = e.dur * spb;
    if (e.chord) return Sound.strum(ms, {at, up: e.dir === 'u', dur: e.chop ? .07 : dur, vol: e.chop && e.dur < .5 ? .3 : .62, tone: w.tone, bus, spread: e.dur < .5 ? .004 : .012});
    e.notes.forEach((n, k) => { const pf = from[i + '-' + n.s]; Sound.note(ms[k], {at, dur: w.beats === 3 && e.dur < 1 ? dur * 4 : dur * 1.1, vol: .6, tech: n.tech, from: pf != null ? tuning()[n.s] + pf : ms[k] - 2, tone: w.tone, bus}); });
  };
  const read = e => { if (!e.rest) $('.read', host).textContent = e.chord ? `${e.chord}: ${e.dir === 'u' ? T('strum up') : T('strum down')}` : e.notes[0].tech === 'x' ? T('muted') : e.notes.map(n => where(n, 0, w.sp)).join(' + '); };
  box.onclick = e => { const g = e.target.closest('.ev'); if (g && !d.on) { const i = +g.dataset.i; read(notes[i]); Sound.init(); sound(notes[i], i, 0, 60 / d.bpm); } };
  d = deck($('.dk', host), {bpm: w.start || w.bpm, goal: w.bpm, per, title: T(w.name), chs: w.chs || chordsOf(notes), bars: Math.round(rd.beats / per), swing: w.swing, guitar: true, band: w.chs ? w.trio ? 'trio' : 'on' : '', back: w.back, need: w.chs ? w.trio ? ['piano','bass'] : ['piano'] : [], look: k => pp.els.find(x => Math.floor(notes[x.dataset.i].t / per + 1e-6) === k) || box, onRegion: (a, b) => { reg = [a, b]; dim(); }, onOff: () => pp.mark(-1),
    events: () => notes.map((e, i) => ({t: e.t, play: (at, spb, bus) => d.guitar() && sound(e, i, at, spb, bus), show: () => { read(e); pp.mark(i); }})).concat((w.trio ? trio : band)(w.chs, () => d.band(), w.trio))});
  teacher.coach($('.co', host), {items: () => notes.map((e, i) => ({e, i, bar: Math.floor(e.t / per + 1e-6)})).filter(({e, bar}) => !e.rest && e.notes[0].tech !== 'x' && bar >= reg[0] && bar <= reg[1]).map(({e, i, bar}) => ({i, bar: bar + 1, ms: e.notes.map(n => tuning()[n.s] + n.f), names: e.notes.map(nameOf), at: e.notes.length === 1 && e.notes[0]})), show: (it, st) => { pp.mark(it ? it.i : -1); pp.els.forEach(x => x.classList.toggle('bad', !!it && +x.dataset.i === it.i && st === 'bad')); }});
};
const opts = (list, cur) => list.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`).join('');
const thin = (show, ds) => show === 'root' ? ds.filter(d => d.cls === 'root') : show === 'tones' ? ds.filter(d => d.cls) : ds;
const jamWidget = (host, st, persist) => {
  const id = 'j' + uid++, j = Jam.JAMS[st.id]; st.bpm ||= j.bpm; st.mix ||= {drums:true, bass:true, chords:true}; const scs = [j.scale[1], ...j.also, ...(j.g === 'Jazz' || j.f ? ['chord'] : [])].filter((x, i, a) => a.indexOf(x) === i), scn = s => s === 'chord' ? T('The scale of each chord') : T(M.SCALES[s].n); if (!scs.includes(st.scale)) st.scale = scs[0]; const pics = persist && !isOud() && S.inst !== 'bass';
  let d, ch, nk, cells, gr = [], now = 0;
  host.innerHTML = `<h3>${T(j.n)}</h3><p>${st.tip || T(j.tip)}</p>${pics ? Lk.row(false) + `<div class="two2 jc ${S.inst}"></div>` : ''}<div class="chart"></div><div class="dk"></div>
    <div class="row"><label class="fld" for="${id}k">${T('Key')} <select id="${id}k">${opts(M.ROOTS.map(r => [r, r + (j.min ? ' ' + T('minor') : '')]), st.key)}</select></label>
    <label class="fld" for="${id}s">${T('Scale to show')} <select id="${id}s">${opts(scs.map(s => [s, scn(s)]), st.scale)}</select></label>
    ${persist ? `<label class="fld" for="${id}n">${T('Show me')} <select id="${id}n">${opts([['', T('the whole scale')], ['tones', T('chord notes only')], ['guide', T('thirds and sevenths only')], ['root', T('home notes only')]], st.show || '')}</select></label>` : ''}
    ${['drums','bass','chords'].map(m => `<label class="fld"><input type="checkbox" id="${id}${m}" data-m="${m}"${st.mix[m] ? ' checked' : ''}> ${T({drums:'Drums', bass:'Bass', chords:'Chords'}[m])}</label>`).join('')}</div>
    <div class="nk"></div><div class="keys"><span><i style="background:#d92b2b"></i>${T('root of the chord playing now')}</span><span><i style="background:#ffd23e"></i>${T('other notes of that chord')}</span><span><i style="background:#fff"></i>${T('rest of the scale')}</span></div>`;
  const chartEl = $('.chart', host), nkEl = $('.nk', host);
  const paint = i => {
    now = i; cells.forEach((c, k) => c.classList.toggle('on', !!d?.on && k === i)); const c = M.parseChord(ch.chords[i].name), nx = ch.chords[(i + 1) % ch.chords.length], q = M.QUALITIES[c.q].i, own2 = st.scale === 'chord', guide = st.show === 'guide';
    let ds = scaleDots(own2 ? c.root : st.key, own2 ? M.chordScale(ch.chords[i].name, nx.name) : st.scale, ...range(), {tones: q.map(x => M.mod(c.p + x)), degrees: false, chord: c.root});
    if (guide) { const g = [q[1], q[3] ?? q[2]].map(x => M.mod(c.p + x)); ds = ds.filter(x => g.includes(M.mod(isPiano() ? x.m ?? x.f : tuning()[x.s] + x.f))); }
    nk.set(thin(st.show, ds)); if (pics) $('.jc', host).innerHTML = [[T('Now'), gr[i]], [T('Next'), gr[(i + 1) % gr.length]]].map(([t, x]) => `<div><small>${t}</small><b dir="ltr">${x.name}</b>${x.pic()}</div>`).join('');
  };
  let reg = [0, 1e9]; const dim = () => cells.forEach(c => c.classList.toggle('off', +c.dataset.bar < reg[0] || +c.dataset.bar > reg[1]));
  const layout = () => {
    ch = Jam.chart(st.id, st.key); if (pics) gr = St.grips(ch.chords, st.voice || 'shell'); const bars = []; ch.chords.forEach((c, i) => (bars[c.bar] ||= []).push(`<span data-i="${i}" data-bar="${c.bar}">${c.name}</span>`));
    chartEl.innerHTML = bars.map(b => `<div>${b.join('')}</div>`).join(''); cells = $$('span', chartEl);
    nk = neck(nkEl, {lo: range()[0], hi: range()[1], onTap: pluck}); paint(0);
  };
  layout(); if (pics) Lk.on(host, () => paint(now));
  d = deck($('.dk', host), {title: T(j.n), get chs() { return ch.chords; }, back: st.back, bpm: st.bpm, goal: j.bpm, bars: ch.bars, swing: Jam.build(st.id, st.key, st.mix, () => {}).swing, need: Jam.build(st.id, st.key, st.mix, () => {}, S.inst, S.tone).need, onBpm: v => { st.bpm = v; persist?.(); }, events: () => Jam.build(st.id, st.key, st.mix, paint, S.inst, S.tone).events,
    onOff: () => cells.forEach(c => c.classList.remove('on')), onRegion: (a, b) => { reg = [a, b]; dim(); paint(ch.chords.findIndex(c => c.bar === a)); }});
  $(`#${id}n`) && ($(`#${id}n`).onchange = e => { st.show = e.target.value; paint(now); persist(); });
  $(`#${id}k`).onchange = e => { st.key = e.target.value; layout(); dim(); persist?.(); d.again(); };
  $(`#${id}s`).onchange = e => { st.scale = e.target.value; const i = Math.max(0, cells.findIndex(c => c.classList.contains('on'))); paint(i); persist?.(); };
  $$('[data-m]', host).forEach(c => c.onchange = () => { st.mix[c.dataset.m] = c.checked; persist?.(); });
};
const playScale = (root, id, lo, hi, nk, base, btn, strings = [0,1,2,3,4,5]) => {
  if (isPiano()) strings = [5]; else strings = strings.filter(s => s >= low());
  const r = M.pc(root), set = M.SCALES[id].i, seq = []; let last = -1;
  for (const s of strings) for (let f = lo; f <= hi; f++) { const m = isPiano() ? f : tuning()[s] + f; if (m > last && set.includes(M.mod(m - r))) { seq.push({s, f, m}); last = m; } }
  const a = seq.findIndex(n => M.mod(n.m - r) === 0), up = seq.slice(Math.max(0, a)), run = [...up, ...up.slice(0, -1).reverse()];
  own(() => { btn.textContent = T('Hear it'); nk.set(base()); }); btn.textContent = T('Stop');
  Sound.start({bpm: 110, beats: run.length * .5 + 1, loop: false, onEnd: () => halt(), events: run.map((n, i) => ({t: i * .5, play: (at, spb, bus) => Sound.note(n.m, {at, dur: spb * .55, vol: .6, bus}), show: () => nk.set(base().map(d => d.s === n.s && d.f === n.f ? {...d, cls: 'hit'} : d))}))});
};
const scaleWidget = (host, w) => {
  host.innerHTML = `<h3>${isPiano() ? `<bdi>${w.root}</bdi>: ${T(M.SCALES[w.scale].n)}` : T('{r}: {s}, frets {a} to {b}', {r:w.root, s:T(M.SCALES[w.scale].n), a:w.lo, b:w.hi})}</h3><div class="row"><button class="go">${T('Hear it')}</button><button data-a="lab">${T('Show note names')}</button></div><div class="nk"></div>`;
  let deg = true; const dots = () => scaleDots(w.root, w.scale, w.lo, w.hi, {degrees: deg}).filter(d => (!w.strings || w.strings.includes(d.s)) && (!w.roots || d.cls === 'root')), nk = neck($('.nk', host), {lo: isPiano() ? w.lo : Math.max(0, w.lo - 1), hi: isPiano() ? w.hi : Math.max(w.hi + 1, w.lo + 5), dots: dots(), onTap: pluck}), b = $('.go', host);
  b.onclick = () => b.textContent === T('Stop') ? halt() : playScale(w.root, w.scale, w.lo, w.hi, nk, dots, b, w.strings);
  if (w.roots) b.remove();
  $('[data-a=lab]', host).onclick = e => { deg = !deg; e.target.textContent = deg ? T('Show note names') : T('Show scale numbers'); nk.set(dots()); };
};
const boardWidget = d => {
  d.innerHTML = `<h3>${isPiano() ? T('Piano keyboard') : T('The neck')}</h3><div class="nk"></div><p class="read">${T('Tap any note to hear it and see its name.')}</p>`;
  const show = (s, f) => { pluck(s, f); const p = isPiano() ? s : tuning()[s] + f; nk.set([{s, f, m: s, label: nn(M.noteName(p, isOud())), cls: 'root'}]); $('.read', d).textContent = isPiano() ? both(M.noteName(p)) : where({s, f}); }, nk = neck($('.nk', d), {lo: isPiano() ? 48 : 0, hi: isPiano() ? 83 : isOud() ? 7 : 12, onTap: show});
};
const widget = w => {
  const d = document.createElement('section'); d.className = 'w';
  queueMicrotask(() => {
    if (w.k === 'tab') tabWidget(d, w); else if (w.k === 'keys') St.pianoWidget(d, w); else if (w.k === 'cards') St.cardsWidget(d, w); else if (w.k === 'board') boardWidget(d); else if (Sc[w.k + 'Widget']) Sc[w.k + 'Widget'](d, w); else if (w.k === 'scale') scaleWidget(d, w); else if (w.k === 'jam') jamWidget(d, {id: w.id, key: w.key, show: w.show, tip: w.tip, bpm: w.start});
    else if (w.k === 'chords') { d.innerHTML = `<h3>${w.v.length > 1 ? T('Chord shapes') : T('Chord shape')}</h3>${Lk.row(false)}<p style="margin-bottom:10px">${T('Tap a box to hear it.')}</p><div class="boxes"></div>`; Lk.on(d, () => { $('.boxes', d).innerHTML = w.v.map(v => boxBtn(M.voicing(v))).join(''); }); }
    else if (EXTRA[w.k]) EXTRA[w.k](d);
    else d.innerHTML = `<a class="btn" href="#${w.id}">${esc(T(w.label))}</a>`;
  });
  return d;
};

/* ---------- guided lessons ---------- */
const FINGER = {1:'Index finger', 2:'Middle finger', 3:'Ring finger', 4:'Little finger'};
const today = nx => {
  const old = LESSONS.filter(l => isDone(l.id)).sort((a, b) => S.done[a.id].at - S.done[b.id].at)[0], out = [isPiano() ? [2, T('Warm up'), T('Five slow notes with each hand'), 'l-p-hand'] : [2, T('Tune up'), T('Get every string right'), 'tune']];
  out.push(old ? [4, T('Review'), old.t, 'l-' + old.id] : [3, isPiano() ? T('Say hello to the keys') : T('Say hello to the neck'), T('Tap the notes and listen'), 'train']);
  if (nx) out.push([Math.min(nx.m, 10), T('Learn'), nx.t, 'l-' + nx.id]);
  if (rank()) out.push(old && LESSONS.filter(l => isDone(l.id)).length > 5 ? [4, T('Play'), isOud() ? T('Improvise in a maqam') : T('Have fun with a backing track'), isOud() ? 'lib' : 'jam'] : [2, T('Listen'), isOud() ? T('Hear a rhythm and tap your foot') : T('Hear a blues and tap your foot'), 'jam']); return out;
};
const words = (l, i) => { const src = l.en.s, tr = LANG[School.lang]?.words, before = src.slice(0, i).join(' '); return WORDS.map((w, k) => ({k, m: src[i].match(w.re), w})).filter(x => x.m && !x.w.re.test(before)).slice(0, 3).map(x => tr ? tr[x.k].map(School.iso) : [x.m[2], x.w.d]); };
const ladder = w => {
  const out = [];
  if (w.k === 'chords') {
    out.push({g:'Chords', t: w.v.length > 1 ? T('Build each chord, one finger at a time') : T('Build the chord, one finger at a time'), p:T('Press Next finger and copy it on your guitar. When all the fingers are down, pick the strings one by one.'), build:w.v});
    if (w.v.length > 1) out.push({g:'Chords', t:T('Practise the changes'), p:T('The first box is the chord to play now. The second is what comes next, so you can get ready. Start slowly.'), change:w.v});
  } else if (w.k === 'tab') {
    const slow = Math.max(40, Math.round(w.bpm * .6)), many = w.src.includes('|');   // the bars themselves are learnt together with the teacher, in stages()
    out.push({g:'Play it', t: many ? T('Put it together, slowly') : T('Play it slowly'), p:T('Keep going if you make a mistake. Get three clean passes before you move on.'), reps:1, w:[{...w, start:slow}]});
    if (!w.mini && many) out.push({g:'Play it', t:T('Bring it up to speed'), p:T('Switch on the speed trainer and let it carry you to {n}. If it falls apart, go down by 10.', {n:w.bpm}), reps:1, w:[{...w, start:Math.round(w.bpm * .8)}]});
  } else if (w.k === 'keys') {
    const slow = Math.max(40, Math.round(w.bpm * .6)), two = w.r && w.l;
    if (two) out.push({g:'Play it', t:T('Right hand alone'), p:T('Learn this hand until it feels easy. The other hand can rest.'), reps:1, w:[{...w, hand:'r', start:slow}]}, {g:'Play it', t:T('Left hand alone'), p:T('Learn this hand until it feels easy. The other hand can rest.'), reps:1, w:[{...w, hand:'l', start:slow}]});
    out.push({g:'Play it', t:T('Put it together, slowly'), p:T('Keep going if you make a mistake. Get three clean passes before you move on.'), reps:1, w:[{...w, start:slow}]}, {g:'Play it', t:T('Bring it up to speed'), p:T('Switch on the speed trainer and let it carry you to {n}. If it falls apart, go down by 10.', {n:w.bpm}), reps:1, w:[{...w, start:Math.round(w.bpm * .8)}]});
  } else if (w.k === 'cards') {
    out.push({g:'Chords', t:T('See and hear each chord'), p:T('Tap a card, listen, then find the same notes on your instrument. Say the name of each note.'), w:[w]});
    if (w.v.length > 1) out.push({g:'Chords', t:T('Practise the changes'), p:T('The first box is the chord to play now. The second is what comes next, so you can get ready. Start slowly.'), change:w.v, style:w.style});
  } else if (w.k === 'scale' && S.inst !== 'guitar') {
    out.push({g:'Scale', t:T('Find the home notes'), p:T('The dots show every {n} here. Play each one and say its name. They are where your phrases come to rest.', {n:both(w.root)}), w:[{...w, roots:true}]}, {g:'Scale', t:T('Learn it note by note'), p:T('One octave, from home to home.'), duo:w});
    out.push({g:'Scale', t:T('The whole shape'), p:T('Go up slowly, then down. Then turn the numbers off and name the notes.'), reps:1, w:[w]});
  } else if (w.k === 'scale') {
    out.push({g:'Scale', t:T('Find the home notes'), p:T('The dots show every {n} in this part of the neck. Play each one and say its name. They are where your phrases come to rest.', {n:both(w.root)}), w:[{...w, roots:true}]});
    out.push({g:'Scale', t:T('The three thick strings'), p:T('This is half of the shape. Play it up and down five times, slowly.'), duo:{...w, strings:[0,1,2]}});
    out.push({g:'Scale', t:T('The three thin strings'), p:T('Now the other half, the same way.'), duo:{...w, strings:[3,4,5]}});
    out.push({g:'Scale', t:T('The whole shape'), p:T('Join the two halves. Then turn the numbers off and name the notes.'), reps:1, w:[w]});
  } else if (w.k === 'score') {
    out.push({g:'Read it', t:T('Read it with your eyes'), p:T('Look at the clef, the key and the fastest notes. Press Play and follow with your finger.'), w:[w]});
    if (!w.nocoach) out.push({g:'Read it', t:T('Now play it from the page'), p:T('Press Play it to me. It waits for every note and tells you when one is wrong.'), reps:1, w:[{...w, names:false, start:Math.max(40, Math.round(w.bpm * .6))}]});
  } else if (w.k === 'sight') out.push({g:'Read it', t:T('Reading game'), p:T('Ten seconds of thinking is fine at first. Play a few rounds every day.'), w:[w]});
  else if (w.k === 'clap') out.push({g:'Rhythm', t:T('Tap the rhythm'), p:T('Listen once, say the count aloud, then tap. Green notes were in time.'), w:[w]});
  else if (w.k === 'maqam') {
    if (!w.part) out.push({g:'Scale', t:T('The lower family'), p:T('Start on red. Play up to yellow and back, slowly, and hum along.'), w:[{...w, part:'low'}]}, {g:'Scale', t:T('The upper family'), p:T('Begin on yellow this time. It is a second home.'), w:[{...w, part:'high'}]});
    out.push({g:'Scale', t:T('The whole maqam'), p:T('Join the two families. Hold the home note and listen how each note leans on it.'), reps:1, w:[w]});
  } else if (w.k === 'iqa') out.push({g:'Rhythm', t:T('Say it and tap it'), p:T('Say dum and tak aloud with the drum. Tap dum with your foot and tak with your hand.'), w:[w]}, {g:'Rhythm', t:T('Play it on one string'), p:T('Dum on a low open string, tak on a higher one. Leave the silences empty.'), reps:1, w:[w]});
  else if (w.k === 'taqsim') out.push({g:'Play along', t:T('Listen to an example'), p:T('Do not play yet. Watch how the notes climb and come home.'), w:[{...w, ex:true}]}, {g:'Play along', t:T('Now speak yourself'), p:T('The example is off. Use the same path with your own notes.'), w:[{...w, ex:false}]});
  else if (w.k === 'jam') {
    const slow = Math.max(50, Math.round(Jam.JAMS[w.id].bpm * .8));
    out.push({g:'Play along', t:T('Follow the chords'), p:T('Play one note for each chord: the red one. It is the root, and it moves when the chord does.'), w:[{...w, show:'root', start:slow, tip:T('Watch the chart and say each chord as it arrives.')}]});
    out.push({g:'Play along', t:T('Use the notes of the chord'), p:T('Red and yellow notes always sound right. Stay in one small area and move to the nearest one when the chord changes.'), w:[{...w, show:'tones', start:slow, tip:T('Two or three notes in a bar is plenty.')}]});
    out.push({g:'Play along', t:T('Now make some music'), p:T('All the scale notes are here. White notes are for passing through. Come to rest on red or yellow.'), w:[w]});
  }
  return out;
};
// A lesson is one line of steps. In each step the teacher explains one thing and the student plays it at once, on the same screen.
const stages = l => {
  const G = GUIDE[l.id], a = [{g:'Learn and play', t:T('What you will do'), why:true}], big = l.w.filter(w => !w.mini), queue = big.flatMap(w => ['tab','keys'].includes(w.k) ? Dn.parts(w).map(p => ({w, p})) : []), take = w => { const i = queue.findIndex(x => !w || x.w === w); return i < 0 ? null : queue.splice(i, 1)[0].p; }, shown = new Set();
  const body = COURSE.indexOf(l.unit) === 0 && CK !== 'read' && !l.w.some(w => w.mini);   // the very first lessons are about sitting and holding: no notes before their time
  l.s.forEach((s, i) => { const k = G[3][i], w = k !== '-' && l.w[k], st = {g:'Learn and play', big:s, i, words:words(l, i)};
    if (w?.mini || (w && l.w.some(x => x.mini))) { if (w.k === 'chords') st[w.v.length > 1 ? 'change' : 'build'] = w.v; else if (w.k === 'tab' || w.k === 'keys') { st.duo = w; queue.splice(0, queue.length, ...queue.filter(x => x.w !== w)); } else st.w = [w]; }
    else if (w && (w.k === 'tab' || w.k === 'keys')) { st.duo = take(w); if (!st.duo) st.w = [w]; }
    else if (w && w.k === 'chords' && !shown.has(w)) { shown.add(w); st.w = [w]; }
    else if (w) st.w = [w.k === 'jam' ? {...w} : w];
    else { st.duo = body ? null : take(); if (!st.duo) st.now = true; }
    a.push(st); });
  queue.forEach(({w, p}) => a.push({g:'Learn and play', t:`${T(w.name)}: ${p.title}`, duo:p}));
  for (const w of big) for (const x of ladder(w)) a.push(x);
  a.push({g:'Check', t:T('Avoid this common mistake'), big2:l.x}, {g:'Check', t:T('Quick check'), quiz:true});
  const ch = l.w.find(w => w.k === 'chords'), names = ch && [...new Set(ch.v.map(v => M.parseChord(v).label))]; if (names?.length > 2) a.push({g:'Check', t:T('Which chord is this?'), name:ch.v});
  a.push({g:'Check', t:T('Are you ready to move on?'), end:true}); return a;
};
const EXTRA = {
  parts(d) {
    const P = [[T('Tuning pegs'),62,38,T('Turn these to tighten or loosen a string.')],[T('Headstock'),96,214,T('Holds the tuning pegs.')],[T('Nut'),208,84,T('The strings rest in its slots. Open strings start here.')],[T('Frets'),350,72,T('Metal strips. Press a string just behind one to choose a note.')],[T('Neck'),300,176,T('Your thumb rests behind it.')],[T('Sound hole'),520,52,T('Lets the sound out. You pick near here.')],[T('Bridge'),672,72,T('Holds the strings to the body.')],[T('Body'),612,196,T('Makes the strings louder.')]];
    const fl = S.lefty, X = x => fl ? 800 - x : x, m = fl ? 'transform="translate(800 0) scale(-1 1)"' : '';
    d.innerHTML = `<h3>${T('Tap a part to see what it does')}</h3><div class="parts scroll"><svg viewBox="0 10 800 236" role="group" aria-label="${T('The parts of the guitar')}"><g ${m}>
      <path d="M455 124C455 74 478 38 520 38C560 38 566 56 598 50C650 14 772 18 772 124S650 234 598 198C566 192 560 210 520 210C478 210 455 174 455 124Z" fill="#d98a3d" stroke="#5a2d12" stroke-width="7"/><path d="M462 110C466 74 484 46 520 45C558 45 568 64 600 57C640 32 740 30 762 100C700 60 560 80 462 110Z" fill="#fff" opacity=".18"/>
      <circle cx="528" cy="124" r="40" fill="#3a1d10"/><circle cx="528" cy="124" r="46" fill="none" stroke="#fbe6c0" stroke-width="5"/><rect x="664" y="92" width="20" height="64" rx="5" fill="#3a1d10"/>
      <path d="M146 104H494V144H146Z" fill="#5a3022"/>${Array.from({length:14}, (_, i) => `<rect x="${150 + 344 * (1 - 2 ** (-(i+1)/12)) * 1.72}" y="104" width="3" height="40" fill="#dfe4e8"/>`).join('')}
      <path d="M150 102L50 88Q36 124 50 160L150 146Z" fill="#7a4327" stroke="#5a2d12" stroke-width="3"/><rect x="146" y="102" width="7" height="44" fill="#fbf6e6"/>
      ${[0,1,2].map(i => `<g fill="#c3c8cd" stroke="#5f666d"><rect x="${66+i*26}" y="70" width="6" height="22"/><ellipse cx="${69+i*26}" cy="66" rx="9" ry="7"/><rect x="${66+i*26}" y="156" width="6" height="22"/><ellipse cx="${69+i*26}" cy="182" rx="9" ry="7"/></g>`).join('')}
      ${[0,1,2,3,4,5].map(i => `<path d="M${70 + (i % 3) * 26} ${i < 3 ? 98 : 150}L150 ${109+i*6}H674" fill="none" stroke="#f4f1e6" stroke-width="${1 + i*.3}"/>`).join('')}</g>
      ${P.map(([n, x, y], i) => `<g class="lab" data-i="${i}" tabindex="0" role="button"><rect x="${X(x)-52}" y="${y-17}" width="104" height="32" rx="6"/><text x="${X(x)}" y="${y}">${n}</text></g>`).join('')}</svg></div><p class="msg" role="status">${T('Start with the nut.')}</p>`;
    const pick = e => { const g = e.target.closest('.lab'); if (!g || e.type === 'keydown' && !/Enter| /.test(e.key)) return; e.preventDefault(); $$('.lab', d).forEach(x => x.classList.toggle('on', x === g)); const p = P[g.dataset.i]; $('.msg', d).textContent = `${p[0]}: ${p[3]}`; };
    d.onclick = pick; d.onkeydown = pick;
  },
  hand(d) {
    const hand = (x, flip, labs, name, sub) => `<g transform="translate(${x} 0)"><g transform="${flip ? 'translate(200 0) scale(-1 1)' : ''}"><g fill="#e8b58f" stroke="#9b6240" stroke-width="3">${[[40,64,1],[74,40,2],[108,50,3],[142,84,4]].map(([a, y]) => `<rect x="${a}" y="${y}" width="30" height="${190-y}" rx="15"/>`).join('')}<rect x="-2" y="140" width="32" height="96" rx="16" transform="rotate(-32 14 188)"/><path d="M38 160H174V222Q174 262 134 262H88Q56 262 38 222Z"/></g><path d="M41 156H171V175H41Z" fill="#e8b58f"/></g>
      ${[[55,88],[89,64],[123,74],[157,108],[2,158]].map(([a, y], i) => `<circle cx="${flip ? 200-a : a}" cy="${y}" r="14" fill="#10233a"/><text x="${flip ? 200-a : a}" y="${y}" fill="#fff">${labs[i]}</text>`).join('')}<text class="nm" x="100" y="292">${name}</text><text class="sm" x="100" y="314">${sub}</text></g>`;
    d.innerHTML = `<h3>${T('Finger names')}</h3><div class="hands"><svg viewBox="-40 20 560 306" role="img" aria-label="${T('Finger names')}">${hand(0, false, S.lefty ? ['i','m','a','','p'] : ['1','2','3','4','T'], S.lefty ? T('Picking hand') : T('Fretting hand'), S.lefty ? T('letters, for fingerstyle') : T('numbers, for chords')).replace(/<circle[^>]*\/><text[^>]*><\/text>/, '')}${hand(270, true, S.lefty ? ['1','2','3','4','T'] : ['i','m','a','','p'], S.lefty ? T('Fretting hand') : T('Picking hand'), S.lefty ? T('numbers, for chords') : T('letters, for fingerstyle')).replace(/<circle[^>]*\/><text[^>]*><\/text>/, '')}</svg></div>`;
  },
  circle(d) {
    const R = ['C','G','D','A','E','B','F#','Db','Ab','Eb','Bb','F']; let cur = 0;
    const draw = () => { d.innerHTML = `<h3>${T('Tap a key')}</h3><div class="circ"><svg viewBox="0 0 320 320" role="group" aria-label="${T('Tap a key')}">${R.map((r, i) => { const a = i * Math.PI / 6, n = (i - cur + 12) % 12, c = n === 0 ? 'me' : n === 1 || n === 11 ? 'nb' : ''; return `<g class="${c}" data-i="${i}" role="button" tabindex="0" aria-label="${r}"><circle cx="${160 + 124*Math.sin(a)}" cy="${160 - 124*Math.cos(a)}" r="29"/><text x="${160 + 124*Math.sin(a)}" y="${160 - 124*Math.cos(a)}">${r}</text></g>`; }).join('')}<text class="mid" x="160" y="146">${R[cur]}</text><text x="160" y="176">I ${R[cur]}, IV ${R[(cur+11)%12]}, V ${R[(cur+1)%12]}</text></svg></div>`; };
    const pick = e => { const g = e.target.closest('g[data-i]'); if (!g || e.type === 'keydown' && !/Enter| /.test(e.key)) return; e.preventDefault(); cur = +g.dataset.i; draw(); $(`g[data-i="${cur}"]`, d).focus(); const t = Sound.init().currentTime + .05; [0, 11, 1, 0].forEach((k, i) => Sound.strum(M.midis(Jam.compGrip(R[(cur + k) % 12]).frets), {at: t + i * .7, dur: .7, vol: .5})); };
    d.onclick = pick; d.onkeydown = pick; draw();
  },
  capo(d) {
    const id = 'c' + uid++; d.innerHTML = `<h3>${T('Capo calculator')}</h3><div class="row"><label class="fld" for="${id}">${T('Capo at fret')} <select id="${id}">${opts([0,1,2,3,4,5,6,7].map(x => [x, x || T('none')]), 2)}</select></label></div><div class="capo"></div>`;
    const sel = $('select', d), go = () => { $('.capo', d).innerHTML = ['G','C','D','Em','Am'].map(c => { const p = M.parseChord(c), n = M.ROOTS[M.mod(p.p + +sel.value)] + p.q; return `<button data-c="${c}"><span>${T('You play {c}', {c})}</span><b>${T('You hear {c}', {c:n})}</b></button>`; }).join(''); };
    sel.onchange = go; go(); d.onclick = e => { const b = e.target.closest('[data-c]'); if (b) Sound.strum(M.midis(M.voicing(b.dataset.c).frets).map(m => m === null ? null : m + +sel.value), {dur: 2.2, spread: .03, vol: .6}); };
  }
};
const buildChord = (host, list) => {
  let c = 0, n = 0; const draw = () => {
    const v = M.voicing(list[c]), fs = [...new Set(v.fingers.replace(/[x0]/g, ''))].sort(), done = n >= fs.length, now = fs[n], on = now && v.frets.map((f, s) => v.fingers[s] === now ? s : -1).filter(s => s >= 0);
    const line = done ? T('All fingers down. Pick each string from string {s} to string 1, then strum.', {s:6 - v.frets.findIndex(f => f !== null)}) : `${T(FINGER[now])} (${now}): ` + (on.length > 1 ? T('lay it flat across strings {a} to {b}, fret {f}.', {a:6 - on[0], b:6 - on.at(-1), f:v.frets[on[0]]}) : `${where({s:on[0], f:v.frets[on[0]]})}.`);
    host.innerHTML = `<div class="pick">${list.length > 1 ? list.map((x, i) => `<button data-c="${i}" aria-pressed="${i === c}">${M.voicing(x).label}${list.filter(y => M.voicing(y).label === M.voicing(x).label).length > 1 ? ' ' + (list.slice(0, i + 1).filter(y => M.voicing(y).label === M.voicing(x).label).length) : ''}</button>`).join('') : ''}</div>
      <div class="build"><div class="bx">${chordBox(v, done ? 9 : now, done ? null : now)}</div><div class="stack"><h3>${v.label}, ${T(FORM[v.form])}</h3><p class="say2" role="status">${line}</p><div class="row">${done ? `<button class="go" data-a="pick">${T('Hear it string by string')}</button><button data-a="strum">${T('Strum')}</button>` : `<button class="go" data-a="next">${n === fs.length - 1 ? T('Finger is down') : T('Next finger')}</button>`}<button data-a="again">${T('Start over')}</button></div></div></div><div class="nk"></div>`;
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
const changer = (host, list, style) => {
  if (S.inst !== 'guitar') return St.progress(host, {chords: list.map((name, i) => ({name, t: i * 4, len: 4})), beats: list.length * 4, bpm: 80, style});
  const vs = list.map(M.voicing);
  host.innerHTML = `${Lk.row(false)}<div class="two2"></div><div class="dk"></div>`; let at = 0;
  const show = k => { at = k; $('.two2', host).innerHTML = [[T('Now'), vs[k]], [T('Next'), vs[(k + 1) % vs.length]]].map(([t, v]) => `<div><small>${t}</small><b>${v.label}</b>${Lk.chordPic(v)}</div>`).join(''); }; Lk.on(host, () => show(at));
  const d = deck($('.dk', host), {title: vs.map(v => v.label).join(' '), bpm: 50, goal: 80, bars: vs.length, chs: vs.map((v, k) => ({name: v.label, t: k * 4})), chips: false, click: true, guitar: true, events: () => vs.map((v, k) => ({t: k * 4, show: () => show(k), play: (at, spb, bus) => d.guitar() && Sound.strum(M.midis(v.frets), {at, dur: spb * 3.8, vol: .55, spread: .035, bus})}))});
};
const quizInto = (host, l) => {
  const [q, as, why] = l.q, turn = l.id.length % 3;
  host.classList.add('quiz'); host.innerHTML = `<p class="big">${esc(q)}</p>${[0,1,2].map(k => (k + turn) % 3).map(k => `<button data-k="${k}">${esc(as[k])}</button>`).join('')}<p class="msg" role="status"></p>`;
  $$('button', host).forEach(b => b.onclick = () => { const ok = b.dataset.k === '0'; b.className = ok ? 'yes' : 'no'; $('.msg', host).textContent = ok ? T('Right.') + ' ' + why : T('Not that one. Try again.'); if (ok) $$('button', host).forEach(x => x.disabled = true); });
};
let CTX = null; const HOME = () => CK === 'read' ? 'read' : 'learn';
const guided = l => {
  const st = stages(l), G = GUIDE[l.id], groups = [...new Set(st.map(s => s.g))], nx = LESSONS.slice(LESSONS.indexOf(l) + 1).find(x => x.unit.lv === l.unit.lv); let n = Math.min(S.step[l.id] || 0, st.length - 1);
  view.innerHTML = `<section class="band sky ghead" style="--art:url(${art(COURSE.indexOf(l.unit))})"><div class="row" style="justify-content:space-between"><p><a href="#${HOME()}">${T(NAME[CK])}</a> / ${l.unit.t}</p><button class="ghost" id="mode">${T('Whole lesson')}</button></div><h1>${esc(l.t)}</h1><nav class="groups" aria-label="${T('Parts of this lesson')}">${groups.map(g => { const k = st.filter(s => s.g === g).length; return `<button data-g="${g}" style="flex:${k}"><span>${T(g)}</span><i>${'<u></u>'.repeat(k)}</i></button>`; }).join('')}</nav></section>
    <section class="band stage" id="stage" tabindex="-1"></section><div class="bar2"><button id="back">${T('Back')}</button><span id="count"></span><button id="hard">${T('This is hard')}</button><button class="go" id="next">${T('Next')}</button></div>`;
  $('#mode').onclick = () => { S.whole = true; save(); route(true); scrollTo(0, 0); };
  const dots = $$('.groups u', view), host = $('#stage');
  const show = (k, focus) => {
    halt(); teacher.hush(); n = k; S.step[l.id] = n; S.began[CK] ||= Date.now(); S.at[CK] = {id: l.id, n: n + 1, of: st.length, t: Date.now()}; save(); sendPlace(); const s = st[n];
    dots.forEach((d, i) => d.className = i < n ? 'was' : i === n ? 'is' : ''); $$('[data-g]', view).forEach(b => b.toggleAttribute('aria-current', b.dataset.g === s.g));
    $('#count').textContent = T('Step {a} of {b}', {a:n+1, b:st.length}); $('#back').disabled = !n; $('#next').hidden = !!s.end; $('#next').classList.toggle('go', !s.duo); host.classList.toggle('dstep', !!s.duo);
    let h = s.t ? `<h2>${esc(s.t)}</h2>` : '';
    if (s.why) h += `<div class="chalk"><p>${esc(l.g)}</p></div><p class="lead">${esc(G[0])}</p><h3>${T('By the end you can say')}</h3><ul class="can">${G[2].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p>${T('About {n} minutes. You can stop at any step, and it will remember your place.', {n:l.m})}</p>`;
    if (s.big) h += `<div class="chalk"><p>${esc(s.big)}</p></div>${s.words.length ? `<dl class="words">${s.words.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}`;
    if (s.big2) h += `<p class="big">${esc(s.big2)}</p>`; if (s.p) h += `<p class="lead">${esc(s.p)}</p>`;
    const talk = s.why || s.big2 || n === Math.floor(st.length / 2) || (n && st[n-1].g !== s.g), easy = !s.duo;
    host.innerHTML = `<p class="help" hidden></p>${talk && easy ? `<div class="talk">${School.face()}<p>${esc(cheer(l, n))}</p></div>` : ''}${easy ? '<div class="row helpers"></div>' : ''}${h}<div class="slot"></div>${easy ? '' : '<div class="row helpers"></div>'}`; const slot = $('.slot', host);
    const text = () => [s.t, s.why && l.g, s.why && G[0], s.big, s.big2, s.p, s.quiz && l.q[0]].filter(Boolean).join('. ').replace(/([.!?؟:])\. /g, '$1 '); CTX = {l, text}; const hp = $('.helpers', host), read = teacher.reader(hp, text);
    hp.insertAdjacentHTML('beforeend', `<button class="askb">${T('Ask the teacher')}</button><label class="fld"><input type="checkbox" class="sw1"${S.aloud ? ' checked' : ''}> ${T('Read every step aloud')}</label>`); $('.askb', hp).onclick = teacher.open; $('input', hp).onchange = e => { S.aloud = e.target.checked; save(); if (S.aloud) read(); else teacher.hush(); }; if (S.aloud && focus && !(s.duo && Dn.live.on)) read();
    if (s.now) slot.innerHTML = `<p class="lead">${T('Do it now, with your instrument. When it feels right, go on.')}</p>`;
    if (s.duo) Dn.duo(slot, s.duo, {say: text(), lv: l.unit.lv, auto: focus, title: s.t ? '' : T(s.duo.name) === T('Your turn') ? '' : `${T(s.duo.name)}${s.duo.title ? ': ' + s.duo.title : ''}`, next: st[n + 1] && (() => show(n + 1, true))});
    if (s.w) slot.append(...s.w.map(widget));
    if (s.build) buildChord(slot, s.build); if (s.change) changer(slot, s.change, s.style); if (s.quiz) quizInto(slot, l);
    if (s.name) { let v; const ask = () => { v = s.name[Math.floor(Math.random() * s.name.length)]; const labs = [...new Set(s.name.map(x => M.voicing(x).label))]; slot.innerHTML = `<div class="build"><div class="bx">${chordBox(M.voicing(v))}</div><div class="stack"><div class="ans">${labs.map(x => `<button data-n="${x}">${x}</button>`).join('')}</div><p class="msg" role="status"></p></div></div>`; }; ask();
      slot.onclick = e => { const b = e.target.closest('[data-n]'); if (e.target.closest('.more')) return ask(); if (!b) return; const V = M.voicing(v), ok = b.dataset.n === V.label; $('.msg', slot).innerHTML = ok ? `${T('Right.')} ${V.label}. <button class="more">${T('Another one')}</button>` : T('Look at where the root is, and try again.'); if (ok) Sound.strum(M.midis(V.frets), {dur: 2, spread: .03, vol: .6}); }; }
    if (s.reps) { const d = document.createElement('div'); d.className = 'reps'; let r = 0; const dr = () => { d.innerHTML = `<button>${T('I played it cleanly')}</button><span aria-hidden="true">${[0,1,2].map(i => `<i class="tick ${i < r ? 'on' : ''}"></i>`).join('')}</span><span role="status">${r >= 3 ? T('Three clean passes. Go to the next step.') : T('{n} of 3 clean passes', {n:r})}</span>`; $('button', d).onclick = () => { r = Math.min(3, r + 1); dr(); $('button', d).focus(); }; }; dr(); host.append(d); }
    if (s.end) {
      slot.innerHTML = `<p class="lead">${T('Tick what is true. If something is not true yet, that is fine. Repeat the part you need tomorrow.')}</p><ul class="ready">${G[2].map((x, i) => `<li><label class="fld"><input type="checkbox" id="rd${i}"> ${esc(x)}</label></li>`).join('')}</ul><div class="row"><button class="go" id="done"></button><button id="again">${T('Practise it again')}</button>${nx ? `<a class="btn" id="nxl" href="#l-${nx.id}">${T('Next')}: ${esc(nx.t)}</a>` : `<a class="btn" id="nxl" href="#${HOME()}">${T('Back to the course')}</a>`}</div>`;
      const d = $('#done'), lab = () => { d.textContent = isDone(l.id) ? T('Done. Undo?') : T('Mark lesson as done'); d.classList.toggle('go', !isDone(l.id)); $('#nxl').classList.toggle('go', isDone(l.id)); }; lab();
      d.onclick = () => { const on = !isDone(l.id); setDone(l.id, on); if (on) { S.step[l.id] = 0; save(); party(host, l); } lab(); say(on ? T('Lesson marked done') : T('Lesson marked not done')); }; $('#again').onclick = () => show(Math.max(0, st.findIndex(x => x.duo || x.w || x.build)), true);
    }
    if (focus) { host.focus({preventScroll: true}); scrollTo(0, s.duo && innerWidth < 761 ? host.getBoundingClientRect().top + scrollY - $('.top').offsetHeight : 0); }
  };
  $('#next').onclick = () => show(n + 1, true); $('#back').onclick = () => show(n - 1, true);
  $('#hard').onclick = () => { const h = $('.help', host); h.hidden = !h.hidden; h.innerHTML = `<b>${T('Make it easier.')}</b> ${esc(G[1])}`; if (!h.hidden) h.scrollIntoView({block: 'center'}); };
  $$('[data-g]', view).forEach(b => b.onclick = () => show(st.findIndex(s => s.g === b.dataset.g), true)); show(n);
};
/* ---------- motivation ---------- */
const cheer = (l, k) => { if (S.why >= 0 && k % 3 === 0) return `${T('Remember why you started')}: ${T(School.WHY[S.why])}.`; return T(School.CHEER[(k * 5 + (l ? LESSONS.indexOf(l) : 0)) % School.CHEER.length]); };
const party = (host, l) => {
  const u = l.unit, left = u.l.filter(x => !isDone(x.id)).length, d = document.createElement('div'); $('.party', host)?.remove(); d.className = 'party'; d.setAttribute('role', 'status');
  d.innerHTML = `<div class="conf" aria-hidden="true">${Array.from({length:26}, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${School.COLORS[i % 11]};animation-delay:${(i % 9) * .09}s"></i>`).join('')}</div>${School.badge(COURSE.indexOf(u), !left)}<div><h3>${left ? T('Lesson done. Well played!') : T('You earned a badge: {n}', {n:u.t})}</h3><p>${left ? T('{n} more to earn the badge for this room.', {n:left}) : T('Your certificate is waiting on your page.')}</p></div>`;
  host.append(d); d.scrollIntoView({block:'nearest'}); const t = Sound.init().currentTime + .05; [48,52,55,60,64,67].forEach((m, i) => Sound.note(m, {at:t + i * .09, dur:2, vol:.45}));
};
const certificate = i => {
  const u = COURSE[i], when = new Date(Math.max(...u.l.map(l => S.done[l.id].at))), d = document.createElement('dialog'); d.className = 'cert';
  d.innerHTML = `<p>${T('Certificate')}</p>${School.badge(i, true)}<h2 dir="auto">${esc(S.name || T('Music student'))}</h2><p>${T('has finished every lesson in')}</p><h3>${u.t}</h3><p>${new Intl.DateTimeFormat(School.lang, {dateStyle:'long'}).format(when)}</p><label class="fld" for="cname">${T('Name on the certificate')} <input id="cname" dir="auto" maxlength="40" value="${esc(S.name)}"></label><button class="go">${T('Close')}</button>`;
  document.body.append(d); d.showModal(); $('input', d).oninput = e => { S.name = e.target.value.trim(); save(); $('h2', d).textContent = S.name || T('Music student'); }; $('.go', d).onclick = () => d.close(); d.onclose = () => { d.remove(); route(true); };
};
let lastMove = Date.now(), logged = 0; for (const e of ['pointerdown','keydown','scroll']) addEventListener(e, () => { lastMove = Date.now(); }, {passive:true, capture:true});
setInterval(() => { if (document.hidden || (!Sound.playing && Date.now() - lastMove > 90000)) return; const k = School.day(); S.days[k] = (S.days[k] || 0) + 1/3; save(); if (++logged % 6 === 0) mine?.doc('diary').set({days:S.days, log:S.log, at:Date.now()}).catch(() => {}); }, 20000);

/* ---------- pages ---------- */
const context = () => ({level: LV[rank(S.inst)][0], done: COURSES[S.inst].flatMap(u => u.l).filter(l => isDone(l.id)).length, of: COURSES[S.inst].flatMap(u => u.l).length, page: view.dataset.page, ...(CTX ? {lesson: CTX.l.en.t, goal: CTX.l.en.g, step: CTX.text().slice(0, 700)} : {})});
const teacher = Teacher({S, $, $$, esc, save, halt, own, where, low, context});
const Lk = Look({S, $, $$, esc, save, nn, neck, pluck, tuning, low, isOud, finger, chordBox, sheet: (...a) => Sc.draw(...a)});
const Dn = Duo({Lk, S, $, $$, esc, save, own, halt, neck, pluck, tuning, isPiano, isOud, place, chordBox, scaleDots, teacher});
const Sc = Score({S, $, $$, esc, opts, deck, halt, own, save, nn, neck, pluck, where, tuning, teacher});
const St = Studio({Lk, trio, teacher, S, $, $$, view, esc, opts, deck, halt, own, save, nn, chordBox, jamWidget, tabWidget, neck, scaleDots, playScale, isDone, setDone, pluck});
const Jz = Jazz({S, $, $$, view, esc, opts, halt, own, save, deck, neck, scaleDots, pluck, jamWidget, isDone, setDone, isPiano, range, St, Dn, Lk, setCtx: c => { CTX = c; }, awake: () => { lastMove = Date.now(); }, sayName: () => T(NAME[S.inst])});
const STR = () => ({bass:['','','E','A','D','G'], oud:['C','F','A','D','G','C']}[S.inst] || ['E','A','D','G','B','E']);
const DEMOS = [
  ['Folk','4:0','5:3 4:2 3:0 1:0 2:1 3:0 5:0 4:2 3:2 1:0 2:1 3:2',{bpm:100,ring:1}],
  ['Blues','','3:5 3:7 3:8 3:7 3:5 4:7*1 5:5 5:7 5:0 4:7 3:5 4:7v*2',{bpm:92,swing:true}],
  ['Funk','','5:7+4:6+3:7*.25 5:0x*.25 5:0x*.25 5:7+4:6+3:7*.25 5:0x*.25 5:0x*.25 5:7+4:6+3:7*.25 5:0x*.25 5:7+4:6+3:7+2:7*.5 6:0*.25 6:3*.25 5:0*.25 5:2*.25 6:0*.5',{bpm:92}],
  ['Bossa','','5:3 4:5+3:4+2:5 r 4:5+3:4+2:5 5:3 4:5+3:4+2:5 r 4:5+3:4+2:5 5:5 4:7+3:5+2:6 r 4:7+3:5+2:6 5:5 4:7+3:5+2:6*1.5',{bpm:120}],
  ['Jazz','','5:5 5:7 5:8 4:7 3:5 2:5 3:7 3:5 3:4 3:7 2:6 1:4 2:8 2:6 3:7 3:4 5:3+4:2+3:4+2:3*4',{bpm:120,swing:true}]
];
const MASTERS = [["Wes Montgomery","1923–1968",'He plucked with his bare thumb instead of a pick. That is why his sound is so soft and round. He is famous for melodies in octaves.',"Four on Six","two-five"],["Lester Young","1909–1959",'He played tenor saxophone with a light, gentle tone. Guitarists learn from him how to tell a story with few notes.',"Lester Leaps In","phrase"],["Charlie Christian","1916–1942",'He showed that an electric guitar could play solos like a horn.',"Solo Flight","arps"],["Sister Rosetta Tharpe","1915–1973",'She brought the loud electric guitar into gospel and opened the road to rock and roll.',"Strange Things Happening Every Day","licks"],["B.B. King","1925–2015",'One note with his vibrato was enough to know it was him.',"The Thrill Is Gone","bend"],
  ["James Jamerson","1936–1983",'He played bass on many Motown hits with only one finger of his right hand, and every line sang.',"What’s Going On","b-approach","bass"],["Paul Chambers","1935–1969",'His walking lines carried the Miles Davis quintet. Listen to how long each note is.',"So What","b-walk1","bass"],["Jaco Pastorius","1951–1987",'He took the frets off his bass and made it sing like a voice.',"Portrait of Tracy","b-melody","bass"],
  ["Bill Evans","1929–1980",'He left the root to the bass player and filled the chords with soft colour.',"Waltz for Debby","p-rootless","piano"],["Mary Lou Williams","1910–1981",'She played every style of jazz as it was born, and taught many of its great players.',"Zodiac Suite","p-blues","piano"],["Oscar Peterson","1925–2007",'He joined the blues to dazzling technique, and always kept the swing.',"Night Train","p-solo","piano"],
  ["Mohamed El Qasabgi","1892–1966",'He played the oud behind Umm Kulthum for decades and brought new ideas into Arabic song.',"Zikrayati","o-longa","oud"],["Munir Bashir","1930–1997",'He brought the solo oud to the concert hall. One quiet note from him could fill a room.',"Taqasim","o-sayr","oud"],["Hamza El Din","1929–2006",'He joined the oud with the songs of Nubia. Listen to how patiently he repeats.',"Escalay: The Water Wheel","o-rash","oud"]];
const LOOPS = [['Easy',['G','C','D','Em']],['Blues',['A7','D7','A7','E7']],['Jazz',['Dm7','G7','Cmaj7','']],['Bossa',['Am7','D7','Gmaj7','Cmaj7']]];
const tally = k => { const ls = COURSES[k].flatMap(u => u.l); return [ls.filter(l => isDone(l.id)).length, ls.length]; };
// Where to go on in a course: the lesson that was left open, or the next one.
const goOn = k => { const was = CK; useCourse(k); const a = S.at[k], l = a && levelOf().find(x => x.id === a.id), nx = nextLesson() || levelOf(Math.min(4, rank() + 1)).find(l => !isDone(l.id)) || LESSONS.at(-1), n = tally(k)[0]; useCourse(was); return l && !isDone(l.id) ? {l, at: a, label: T('You stopped here')} : {l: nx, label: n ? T('Your next lesson') : T('Your first lesson')}; };
const LV = [[K('Beginner'),K('I have never played, or only a little.')],[K('I know the basics'),K('I can play simple things and want to go on.')],[K('Intermediate'),K('I play songs and want style, speed and theory.')],[K('Advanced'),K('I want to improvise and play difficult music.')],[K('Professional'),K('I want to perform, arrange and work with other musicians.')]];
const setRank = n => { S.rank[CK] = n; S.began[CK] ||= Date.now(); save(); sendPlace(); };
// The five levels as a row of steps. Only the lessons of the chosen one are shown.
const strip = () => `<ol class="lvs" aria-label="${T('My level')}">${LV.map(([n], i) => { const ls = levelOf(i), k = ls.filter(l => isDone(l.id)).length; return `<li><button data-rank="${i}" aria-pressed="${i === rank()}"><small>${i + 1}</small><b>${T(n)}</b><span>${k}/${ls.length}</span></button></li>`; }).join('')}</ol>`;
const onStrip = () => $$('[data-rank]', view).forEach(b => b.onclick = () => { setRank(+b.dataset.rank); route(true); if (b.classList.contains('go')) scrollTo(0, 0); });
const levelDone = () => { const n = rank(), up = LV[n + 1]; return nextLesson() ? '' : `<div class="up"><h2>${T('Level finished: {n}. Bravo!', {n:T(LV[n][0])})}</h2>${up ? `<button class="go" data-rank="${n + 1}">${T('Go up to: {n}', {n:T(up[0])})}</button>` : `<p>${T('You finished the whole course. Now play for people.')}</p>`}</div>`; };
const TOOLS = {jazz:1, lib:1, notes:1, chords:1, scales:1, loop:1, jam:1, tune:1, train:1};
const OPENS = {lib:2, jam:1, chords:1, scales:1}, toolsFor = () => allTools().filter(x => (isOud() && x[0] === 'lib' ? 1 : OPENS[x[0]] || 0) <= rank(S.inst));
const allTools = () => isOud() ? [['lib',K('Maqam library'),K('Thirteen maqamat: notes, phrases, rhythm, taqsim.')],['jam',K('Arabic rhythms'),K('Eleven rhythms with drum, to play along.')],['loop',K('Practice loops'),K('Repeat any piece and make it faster little by little.')],['tune',K('Tuner and metronome'),K('Tune your strings and keep time.')],['notes',K('Notes'),K('Every note, its names and where to find it.')],['train',K('Ear and notes'),K('Two small games for your ear and your eyes.')]]
  : [['jazz',K('Jazz studio'),K('Shell voicings, comping, licks, solos and backing tracks, step by step. For levels 4 and 5, but you may look at any time.')],['lib',K('Style library'),K('41 styles, 20 songs, and your own song with a band.')],['jam',K('Backing tracks'),K('Play over a band in any key.')],['loop',K('Practice loops'),K('Repeat any piece and make it faster little by little.')],['chords',K('Chords'),K('Every chord, with its sound and shape.')],['scales',K('Scales'),K('Every scale on your instrument.')],isPiano() ? ['tune',K('Metronome'),K('Keep steady time.')] : ['tune',K('Tuner and metronome'),K('Tune your strings and keep time.')],['notes',K('Notes'),K('Every note, its names and where to find it.')],['train',K('Ear and notes'),K('Two small games for your ear and your eyes.')]];
const pathOf = nx => { const us = COURSE.filter(u => u.lv === rank()), ls = levelOf(), n = ls.filter(l => isDone(l.id)).length; return `<section class="band"><div class="row" style="justify-content:space-between"><h2>${T('Level {n}: {t}', {n:rank() + 1, t:T(LV[rank()][0])})}</h2><p>${T('{a} of {b} lessons done', {a:n, b:ls.length})}</p></div><div class="meter" style="margin-top:12px"><i style="width:${n / ls.length * 100}%"></i></div>
      <p style="margin-top:14px">${T('Go down the list, one lesson after the other. Each one uses only what you have already learnt.')}</p>${levelDone()}
      <div class="units">${us.map((u, i) => { const k = u.l.filter(l => isDone(l.id)).length; return `<div class="unit"><div class="plate"><img src="${art(COURSE.indexOf(u))}" alt="" loading="lazy" width="640" height="480"><span>${T('Room {n}', {n:i+1})}${shut() && u.lv ? ` · ${T('Full school')}` : ''}</span><span>${k}/${u.l.length}</span></div><h3>${u.t}</h3><p>${u.d}</p><ul>${u.l.map(l => `<li class="${l === nx ? 'next' : ''}"><a href="#l-${l.id}"><i class="tick ${isDone(l.id) ? 'on' : ''}"></i><span>${esc(l.t)}${isDone(l.id) ? `<b class="sr"> (${T('done')})</b>` : ''}</span><small>${l === nx ? T('Next up') : T('{n} min', {n:l.m})}</small></a></li>`).join('')}</ul></div>`; }).join('')}</div></section>`; };
let placeTimer; const sendPlace = () => { clearTimeout(placeTimer); placeTimer = setTimeout(() => mine?.doc('place').set({at: S.at, began: S.began, rank: S.rank, t: Date.now()}).catch(() => {}), 2500); };
// The oud's library: every maqam as a small course.
const MSTEPS = [K('Listen'),K('The notes'),K('Phrases'),K('Rhythm'),K('Your taqsim')];
const maqamLib = () => {
  const B = S.mq, Q = M.MAQAM, ids = Object.keys(Q), key = i => 'g-oud-' + i, roots = r => /½/.test(Q[B.id].root) ? [Q[B.id].root] : [...new Set([Q[B.id].root,'C','D','G','A'])]; if (!roots().includes(B.root)) B.root = Q[B.id].root; let step = B.step = Math.min(4, Math.max(0, B.step | 0)); const count = () => T('{a} of {b} maqamat done', {a:ids.filter(i => isDone(key(i))).length, b:ids.length});
  view.innerHTML = `<section class="band sky"><h1>${T('Maqam library')}</h1><p class="lead">${T('Choose a maqam. Each one is a small course: listen, notes, phrases, rhythm, taqsim.')}</p></section><section class="band" id="lb"><div class="row picks"><label class="fld wide" for="ls"><b>${T('Maqam')}</b><select id="ls">${opts(ids.map(i => [i, (isDone(key(i)) ? '✓ ' : '') + T(Q[i].n)]), B.id)}</select></label><label class="fld wide" for="lk"><b>${T('Home note')}</b><select id="lk">${opts(roots().map(r => [r, both(r)]), B.root)}</select></label><p class="cnt">${count()}</p></div>
    <ol class="steps">${MSTEPS.map((s, i) => `<li><button data-s="${i}"><i>${i + 1}</i>${T(s)}</button></li>`).join('')}</ol><div id="lc" tabindex="-1"></div><div class="row nextrow"><button id="lp">${T('Back')}</button><button class="go" id="ln"></button></div></section>`;
  const c = $('#lc'), sec = () => { const d = document.createElement('div'); d.className = 'w'; c.append(d); return d; }, w = {id: B.id, root: B.root};
  const show = focus => { halt(); B.step = step; save(); $$('[data-s]', view).forEach((b, i) => { b.toggleAttribute('aria-current', i === step); b.classList.toggle('was', i < step || isDone(key(B.id))); }); $('#lp').disabled = !step; $('#ln').textContent = step < 4 ? `${T('Next')}: ${T(MSTEPS[step + 1])}` : isDone(key(B.id)) ? T('Done. Undo?') : T('Mark this maqam as done'); c.innerHTML = '';
    if (step === 0) Sc.taqsimWidget(sec(), {...w, ex: true}); if (step === 1) for (const part of ['low','high',null]) Sc.maqamWidget(sec(), {...w, part}); if (step === 2) [0,1,2].forEach(k => tabWidget(sec(), Sc.phraseTab(B.id, B.root, k, T('Phrase {n}', {n:k + 1}))));
    if (step === 3) { const d = sec(); d.innerHTML = `<label class="fld" for="iq2">${T('Rhythm')} <select id="iq2">${opts(Object.entries(M.IQA).map(([k, r]) => [k, T(r.n)]), B.iqa)}</select></label><div class="in2"></div>`; const go = () => Sc.iqaWidget($('.in2', d), {id: B.iqa, root: B.root}); go(); $('#iq2').onchange = e => { halt(); B.iqa = e.target.value; save(); go(); }; } if (step === 4) Sc.taqsimWidget(sec(), {...w, ex: false});
    if (focus) { c.focus({preventScroll: true}); $('.steps', view).scrollIntoView({block: 'start'}); } };
  $('#ls').onchange = e => { B.id = e.target.value; B.root = ''; B.step = 0; save(); halt(); maqamLib(); $('#ls').focus(); }; $('#lk').onchange = e => { B.root = w.root = e.target.value; show(); };
  $('.steps', view).onclick = e => { const b = e.target.closest('button'); if (b) { step = +b.dataset.s; show(); } }; $('#lp').onclick = () => { step--; show(true); }; $('#ln').onclick = () => { if (step < 4) { step++; return show(true); } setDone(key(B.id), !isDone(key(B.id))); show(); $('.cnt', view).textContent = count(); }; show();
};
const rhythms = () => {
  view.innerHTML = `<section class="band sky"><h1>${T('Arabic rhythms')}</h1><p class="lead">${T('Dum is the deep sound, tak is the bright one. Say it, tap it, then play over it.')}</p><div class="w" id="player"></div></section><section class="band pale"><h2 style="margin-bottom:18px">${T('Choose a rhythm')}</h2><div class="pick">${Object.entries(M.IQA).map(([k, r]) => `<button data-j="${k}" aria-pressed="${k === S.mq.iqa}">${T(r.n)}</button>`).join('')}</div></section>`;
  const go = () => Sc.iqaWidget($('#player'), {id: S.mq.iqa, root:'D'}); go(); $$('[data-j]', view).forEach(b => b.onclick = () => { halt(); S.mq.iqa = b.dataset.j; save(); $$('[data-j]', view).forEach(x => x.setAttribute('aria-pressed', x === b)); go(); $('#player').scrollIntoView({block:'start'}); $('#player .play').click(); });
};
// The last things played, with time and best tempo. Tap one to go back to it.
const logList = () => { const L = Object.entries(S.log).filter(x => x[1]?.t).sort((a, b) => b[1].t - a[1].t).slice(0, 12), fmt = t => new Intl.DateTimeFormat(School.lang, {day: 'numeric', month: 'short'}).format(new Date(t)); return L.length ? `<ul class="plog">${L.map(([n, x]) => `<li><button data-log="${esc(n)}"><b dir="auto">${esc(n)}</b><span>${T(NAME[x.i] || NAME.guitar)} · ${fmt(x.t)} · ${x.s < 60 ? T('{n} seconds', {n: x.s}) : T('{n} min', {n: Math.round(x.s / 60)})}${x.bpm ? ' · ' + T('best tempo {n}', {n: x.bpm}) : ''}</span></button></li>`).join('')}</ul>` : `<p>${T('Play any piece for a few seconds and it appears here, with your time and your best tempo.')}</p>`; };
// In the store version the first level of every course is free and the rest is bought once. `Shop` exists only there (store/native.js).
const PAID = {lib:1, jazz:1, jam:1}, shut = () => !!window.Shop && !Shop.full, paidLesson = l => shut() && l.unit.lv > 0;
let shopNote = '';
const SHOPSAY = {offline:K('The store does not answer. Check your internet and try again.'), failed:K('The purchase did not work. Nothing was opened. Try again.'), waiting:K('Your payment is waiting. The school opens when it is confirmed.'), none:K('No purchase was found on your store account.'), bought:K('Thank you! The whole school is open.')};
const shopPage = () => {
  view.dataset.page = 'full'; const open = !shut();
  view.innerHTML = `<section class="band sky"><h1>${open ? T('The whole school is open') : T('Open the whole school')}</h1><p class="lead">${open ? T('Every level and every room is yours.') : T('The first level of every course is free for as long as you like. This opens all the rest.')}</p></section>
    <section class="band"><ul class="gets">${[K('All five levels of guitar, bass, piano and oud'), K('The whole course for reading sheet music'), K('The jazz studio: shell voicings, comping, licks, solos'), K('Backing tracks, styles, songs and maqamat'), K('One price for all four instruments')].map(x => `<li>${T(x)}</li>`).join('')}</ul>
    ${open ? `<a class="btn go" href="#learn">${T('Back to the course')}</a>` : `<div class="offers">${(Shop.offers || []).map(o => `<button class="${o.year ? '' : 'go'}" data-buy="${esc(o.id)}"><b>${o.year ? T('One year') : T('For life')}</b><span dir="ltr">${esc(o.price)}</span><small>${o.year ? T('Each year, until you stop it') : T('Pay once')}</small></button>`).join('')}</div>
      ${Shop.offers?.length ? `<p>${T('The yearly plan renews by itself at the same price. You can stop it at any time in your store account, under Subscriptions.')}</p>` : `<p>${T('The prices come from the store. You need internet to see them.')}</p>`}
      <div class="row" style="margin-top:16px"><button id="again">${Shop.offers?.length ? T('I already bought it') : T('Try again')}</button><a class="btn" href="#learn">${T('Back to the course')}</a></div>`}<p style="margin-top:14px"><a href="privacy.html">${T('Privacy')}</a>${Shop.terms ? ` · <a href="${Shop.terms}">${T('Terms of use')}</a>` : ''}</p><p id="sn" role="status" style="margin-top:14px">${shopNote && !open ? T(SHOPSAY[shopNote]) : ''}</p></section>`;
  shopNote = ''; $$('[data-buy]', view).forEach(b => b.onclick = () => Shop.buy(b.dataset.buy)); if ($('#again')) $('#again').onclick = () => { $('#sn').textContent = ''; Shop.restore(); };
};
addEventListener('shop', e => { shopNote = SHOPSAY[e.detail] ? e.detail : ''; if (view.dataset.page === 'full') { if (shut()) shopPage(); else { route(true); say(T(SHOPSAY.bought)); } } });
addEventListener('apppause', () => { halt(); teacher.hush(); cleanup?.(); });
const pages = {
  full() { if (!window.Shop) return location.replace('#learn'); shopPage(); },
  lib() { isOud() ? maqamLib() : St.lib(); },
  jazz() { if (isOud()) return location.replace('#lib'); Jz.page(); },
  loop() {
    const L = S.loop, all = LESSONS.flatMap(l => l.w.map((w, i) => [l, w, l.id + ':' + i])).filter(x => (x[1].k === 'tab' || x[1].k === 'keys') && !x[1].mini && x[0].unit.lv <= (shut() ? 0 : rank())); if (!all.some(x => x[2] === L.piece)) L.piece = all.find(x => x[2] === 'melody:0' || x[2] === 'p-ode:0')?.[2] || all[0][2];
    const list = ['','C','D','Dm','E','Em','F','G','A','Am','Bm','C7','D7','E7','F7','G7','A7','B7','Am7','Bm7','Cm7','Dm7','Em7','F#m7','Gm7','Cmaj7','Dmaj7','Fmaj7','Gmaj7','Bbmaj7','Bm7b5','C#dim7'];
    view.innerHTML = `<section class="band sky"><h1>${T('Practice loops')}</h1><p class="lead">${T('Pick a piece, choose the bars you want, and repeat them until they feel easy.')}</p><p class="kbh">${T('Keyboard: space to play or stop, up and down arrows for the tempo.')}</p></section>
      <section class="band"><label class="fld wide" for="piece"><b>${T('Choose a piece')}</b> <select id="piece">${COURSE.map(u => { const xs = all.filter(x => x[0].unit === u); return xs.length ? `<optgroup label="${esc(u.t)}">${opts(xs.map(x => [x[2], esc(T(x[1].name))]), L.piece)}</optgroup>` : ''; }).join('')}</select></label><div class="w" id="pl"></div></section>
      <section class="band pale"${isOud() || !rank() ? ' hidden' : ''}><h2>${T('My chord loop')}</h2><p style="margin:8px 0 14px">${T('Choose up to four chords, or start from a ready-made set. Change chord every four beats.')}</p><div class="pick" id="ready">${LOOPS.map(([n], i) => `<button data-l="${i}">${T(n)}</button>`).join('')}</div><div class="four">${[0,1,2,3].map(i => `<label for="c${i}">${T('Chord {n}', {n:i+1})}<select id="c${i}" dir="ltr">${opts(list.map(c => [c, c || '–']), L.chords[i])}</select></label>`).join('')}</div><div id="cl"></div></section>`;
    const pick = () => St.player($('#pl'), all.find(x => x[2] === L.piece)[1]), chords = () => { const cs = L.chords.filter(Boolean); changer($('#cl'), cs.length ? cs : ['C'], isPiano() ? 'full' : undefined); };
    $('#piece').onchange = e => { halt(); L.piece = e.target.value; save(); pick(); }; pick(); if (isOud() || !rank()) return; chords();
    [0,1,2,3].forEach(i => $('#c' + i).onchange = e => { halt(); L.chords[i] = e.target.value; save(); chords(); });
    $('#ready').onclick = e => { const b = e.target.closest('button'); if (!b) return; halt(); L.chords = [...LOOPS[b.dataset.l][1]]; save(); L.chords.forEach((c, i) => $('#c' + i).value = c); chords(); };
  },
  // The front door: one instrument at a time.
  start() {
    const pic = {guitar:'hero-m', bass:'hero-bass-m', piano:'hero-piano-m', oud:'hero-oud-m'};
    view.innerHTML = `<section class="band door"><h1>${S.name ? T('Welcome back, {n}', {n:esc(S.name)}) : T('What do you want to play?')}</h1><p class="lead">${T('Choose one instrument. You get its lessons in order, from the first sound to the professional level.')}</p>
      <div class="insts4">${['guitar','bass','piano','oud'].map(k => { const [n, of] = tally(k); return `<button data-inst="${k}" style="--pic:url(${`img/${pic[k]}.webp`})"><b>${T(NAME[k])}</b><span>${n ? T('{a} of {b} lessons done', {a:n, b:of}) : T('{n} lessons', {n:of})}</span></button>`; }).join('')}</div>
      <div class="two doors"><a class="dcard" href="#read"><b>${T('Read music')}</b><span>${T('Learn sheet music step by step, for any instrument.')}</span></a><a class="dcard" href="#me"><b>${T('My page')}</b><span>${T('Where you started, where you stopped, and what comes next.')}</span></a></div></section>`;
  },
  level() {
    view.innerHTML = `<section class="band sky"><p><a href="#start">${T('All instruments')}</a></p><h1>${T(NAME[S.inst])}</h1><p class="lead">${T('Which level are you? You will see only the lessons of that level, in order. When you finish it, the next one opens.')}</p></section>
      <section class="band"><ol class="levels">${LV.map(([n, d], i) => `<li><button data-l="${i}" aria-pressed="${S.rank[S.inst] === i}"><b>${i + 1}. ${T(n)}</b><span>${T(d)}</span><small>${T('First lesson: {n}', {n:levelOf(i)[0].t})}</small></button></li>`).join('')}</ol></section>`;
    $('.levels').onclick = e => { const b = e.target.closest('button'); if (!b) return; setRank(+b.dataset.l); location.hash = 'learn'; };
  },
  learn() {
    const n = LESSONS.filter(l => isDone(l.id)).length, nx = nextLesson(), plan = today(nx), hero = S.inst === 'guitar' ? 'hero' : 'hero-' + S.inst, go = goOn(CK), ids = isOud() ? Object.keys(M.MAQAM) : Object.keys(Jam.JAMS), SET = isOud() ? M.MAQAM : Jam.JAMS;
    view.innerHTML = `<section class="club"><picture><source media="(max-width:760px)" srcset="img/${hero}-m.webp"><img src="img/${hero}.webp" alt="" width="1920" height="1080" fetchpriority="high"></picture><div class="in"><div class="hi"><p><a href="#start">${T('All instruments')}</a></p><h1>${T(NAME[S.inst])}</h1><p>${T('{n} lessons in order, from the first sound to the professional level.', {n:LESSONS.length})}</p>
      <p class="lesson-of">${go.label}: <b>${esc(go.l.t)}</b>${go.at ? ` <span>${T('Step {a} of {b}', {a:go.at.n, b:go.at.of})}</span>` : ''}</p><a class="btn go" href="#l-${go.l.id}">${n || go.at ? T('Continue') : T('Start')}</a></div></div></section>
      <section class="band lvband"><h2>${T('My level')}</h2>${strip()}</section>
      <section class="band pale"><h2>${T('Today, about {n} minutes', {n:plan.reduce((a, x) => a + x[0], 0)})}</h2><ol class="plan">${plan.map(([m, t, d, h]) => `<li><a href="#${h}"><b>${esc(t)}</b><span>${esc(d)}</span><small>${T('{n} min', {n:m})}</small></a></li>`).join('')}</ol></section>
      ${isOud() ? '' : `<section class="band sky jzdoor"><h2>${T('Jazz studio')}</h2><p>${T('For professionals: shell voicings, comping, licks, solos and backing tracks, step by step, in every key.')}</p><a class="btn go" href="#jazz">${T('Open the jazz studio')}</a></section>`}
      ${pathOf(nx)}
      <section class="band styles pale"${rank() < (isOud() ? 1 : 2) ? ' hidden' : ''}><div class="row" style="justify-content:space-between"><h2>${isOud() ? T('Every maqam, step by step') : T('Every style, step by step')}</h2><a class="btn" href="#lib">${isOud() ? T('Maqam library') : T('Style library')}</a></div><p style="margin:10px 0 18px">${isOud() ? T('Notes, phrases, rhythm and a taqsim in {n} maqamat.', {n:ids.length}) : T('Backing tracks, chords, licks and solos in {n} styles, in any key.', {n:ids.length})}</p><div class="chips">${ids.map(i => `<button data-style="${i}"${isDone(`g-${S.inst}-${i}`) ? ' class="was"' : ''}>${T(SET[i].n)}</button>`).join('')}</div></section>
      <section class="band sky hero"${S.inst === 'guitar' && rank() > 1 ? '' : ' hidden'}><h2>${T('Listening corner')}</h2><p>${T('Press a style to hear where you are heading, or tap a note to play it. Its name appears.')}</p>
      <div class="row demos">${DEMOS.map((d, i) => `<button data-d="${i}" aria-pressed="false">${T(d[0])}</button>`).join('')}</div><p class="read big" role="status">${both('C')} · ${both('E')} · ${both('G')}</p><div class="nk" style="--nk:#fff"></div></section>
      <section class="band sky masters"${rank() ? '' : ' hidden'}><h2>${T('Listen to the masters')}</h2><p>${T('The best teacher is a great record. Close your eyes and listen to how softly they play.')}</p><ul>${MASTERS.filter(m => (m[5] || 'guitar') === S.inst).map(([n, y, d, s, l]) => `<li><h3 dir="ltr">${n}<small>${y}</small></h3><p>${T(d)}</p><p>${T('Listen to')}: <bdi><i>${s}</i></bdi>${LESSONS.find(x => x.id === l).unit.lv <= rank() ? `<br><a href="#l-${l}">${T('Learn')}: ${esc(LESSONS.find(x => x.id === l).t)}</a>` : ''}</p></li>`).join('')}</ul></section>`;
    onStrip(); $('.chips', view).onclick = e => { const b = e.target.closest('button'); if (!b) return; if (isOud()) Object.assign(S.mq, {id: b.dataset.style, root:'', step:0}); else Object.assign(S.lib, {mode:'style', id:b.dataset.style, key:'', step:0}); save(); location.hash = 'lib'; };
    if (S.inst !== 'guitar') return;
    const rest = [[5,3],[4,2],[2,1]].map(([a, f]) => ({s: 6 - a, f, label: nn(M.noteName(M.TUNE[6-a] + f)), cls: a === 5 ? 'root' : ''}));
    const flash = ns => ns.map(n => ({s: n.s, f: n.f, label: nn(M.noteName(M.TUNE[n.s] + n.f)), cls: 'hit'})), tell = ns => { $('.read', view).textContent = ns.map(n => both(M.noteName(M.TUNE[n.s] + n.f))).join(' · '); };
    const nk = neck($('.nk', view), {lo: 0, hi: 12, dots: rest, onTap: (s, f) => { halt(); pluck(s, f); nk.set(flash([{s, f}])); $('.read', view).textContent = where({s, f}); }});
    $$('[data-d]', view).forEach(b => b.onclick = () => {
      if (b.getAttribute('aria-pressed') === 'true') return halt();
      const d = DEMOS[b.dataset.d], p = M.parseTab(d[2]), o = d[3];
      own(() => { $$('[data-d]', view).forEach(x => x.setAttribute('aria-pressed', false)); nk.set(rest); }); b.setAttribute('aria-pressed', true);
      Sound.start({bpm: o.bpm, swing: o.swing, beats: p.beats, onEnd: () => {}, events: p.events.map(e => ({t: e.t, show: () => e.notes && e.notes[0].tech !== 'x' && (nk.set(flash(e.notes)), tell(e.notes)), play: (at, spb, bus) => e.notes?.forEach(n => Sound.note(M.TUNE[n.s] + n.f, {at, dur: e.dur * spb * (o.ring ? 4 : 1), vol: .55, tech: n.tech, bus}))}))});
    });
  },
  read() {
    const n = LESSONS.filter(l => isDone(l.id)).length, nx = nextLesson(), go = goOn('read');
    view.innerHTML = `<section class="band sky"><h1>${T('Read music')}</h1><p class="lead">${T('From the five lines to a full page, step by step. It works with every instrument, and the sound is yours: {n}.', {n:T(NAME[S.inst])})}</p><p class="lesson-of" style="margin:16px 0">${go.label}: <b>${esc(go.l.t)}</b></p><a class="btn go" href="#l-${go.l.id}">${n || go.at ? T('Continue') : T('Start')}</a></section>
      <section class="band pale"><h2>${T('Quick reading game')}</h2><div class="w" id="rg"></div></section><section class="band lvband"><h2>${T('My level')}</h2>${strip()}</section>${pathOf(nx)}`; onStrip();
    Sc.sightWidget($('#rg'), {notes:'C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5', n:10});
  },
  // The student's own page.
  me() {
    const keys = ['guitar','bass','piano','oud','read'], used = keys.filter(k => S.at[k] || S.began[k] || tally(k)[0]), last = [...keys].filter(k => S.at[k]).sort((a, b) => S.at[b].t - S.at[a].t)[0], date = t => new Intl.DateTimeFormat(School.lang, {dateStyle:'long'}).format(new Date(t)), first = Math.min(...Object.values(S.began).filter(Boolean), ...Object.values(S.done).map(d => d.at)), total = Object.values(S.days).reduce((a, b) => a + b, 0);
    const wk = School.week(S.days), mins = Math.floor(S.days[School.day()] || 0), practised = wk.filter(d => d.min).length, g = last && goOn(last), acc = S.coach.total ? Math.round(S.coach.right / S.coach.total * 100) : 0;
    view.innerHTML = `<section class="band sky"><h1>${S.name ? esc(S.name) : T('My page')}</h1><label class="fld" for="me1">${T('Your name')} <input id="me1" dir="auto" maxlength="40" autocomplete="off" value="${esc(S.name)}"></label>
      ${g ? `<div class="stop"><p>${T('You stopped here')}, ${date(S.at[last].t)}</p><h2>${T(NAME[last])}: ${esc(g.l.t)}</h2><p>${g.at ? T('Step {a} of {b}', {a:g.at.n, b:g.at.of}) : T('You finished the lesson before this one.')}</p><a class="btn go" href="#l-${g.l.id}">${T('Go on from here')}</a></div>` : `<div class="stop"><h2>${Object.keys(S.log).length ? T('Good practice! Now take your first lesson.') : T('Your story starts with one lesson.')}</h2><a class="btn go" href="#start">${T('Choose an instrument')}</a></div>`}
      ${isFinite(first) ? `<p>${T('You started on {d}.', {d:date(first)})} ${T('Practised in all: {n} minutes.', {n:Math.floor(total)})}</p>` : ''}</section>
${window.Shop ? `
      <section class="band"><h2>${shut() ? T('Open the whole school') : T('The whole school is open')}</h2><p style="margin:8px 0 14px">${shut() ? T('The first level of every course is free for as long as you like. This opens all the rest.') : T('Every level and every room is yours.')}</p>${shut() ? `<a class="btn go" href="#full">${T('See the prices')}</a>` : ''}</section>` : ''}
      <section class="band"><h2>${T('My instruments')}</h2><div class="mine">${keys.map(k => { const [n, of] = tally(k), a = S.at[k], x = goOn(k); return `<article><h3>${T(NAME[k])}</h3><div class="meter"><i style="width:${n / of * 100}%"></i></div><p>${T('{a} of {b} lessons done', {a:n, b:of})}${S.rank[k] != null || a ? ` · ${T(LV[rank(k)][0])}` : ''}</p>${S.began[k] ? `<p>${T('Started: {d}', {d:date(S.began[k])})}</p>` : ''}${a ? `<p>${T('Stopped at: {n}', {n:x.l.t})}</p>` : ''}${k === 'read' ? `<a class="btn" href="#${a ? 'l-' + x.l.id : 'read'}">${a ? T('Continue') : T('Start')}</a>` : `<button data-inst="${k}"${a ? ` data-to="l-${x.l.id}"` : ''}>${a ? T('Continue') : T('Start')}</button>`}</article>`; }).join('')}</div></section>
      <section class="band pale"><div class="two"><div class="diary"><h2>${T('My practice diary')}</h2><ol class="week">${wk.map(d => `<li class="${d.min ? 'on' : ''} ${d.today ? 'now' : ''}"><i>${d.min ? '★' : ''}</i><span>${d.name}</span><small>${d.min ? T('{n} min', {n:d.min}) : '–'}</small></li>`).join('')}</ol><p>${mins >= 10 ? T('You reached 10 minutes today. Well done!') : T('Today: {a} of 10 minutes.', {a:mins})} ${practised ? T('Days practised this week: {n}.', {n:practised}) : T('Missed some days? No problem. Today counts.')}</p>
        <label class="fld" for="why">${T('I want to play')} <select id="why">${opts([[-1, T('choose your reason')], ...School.WHY.map((w, i) => [i, T(w)])], S.why)}</select></label></div>
        <div class="stack"><h2>${T('My results')}</h2><p>${S.coach.total ? T('Played to the teacher: {a} notes, {p}% right the first time.', {a:S.coach.total, p:acc}) : T('In any piece, press Play it to me. Your results appear here.')}</p><p>${T('Ear training, best row: {n}.', {n:S.best.ear})} ${T('Finding notes, best row: {n}.', {n:S.best.neck})}</p><div class="talk">${School.face()}<p>${esc(cheer(null, new Date().getDate()))}</p></div></div></div></section>
      <section class="band"><h2>${T('What I practised')}</h2>${logList()}</section>
      <section class="band"><h2>${T('My badges')}</h2><p style="margin:8px 0 18px">${T('Finish every lesson in a room to earn its badge. Then tap it to open your certificate.')}</p>${(used.length ? used : [S.inst]).map(k => `<h3 style="margin:18px 0 10px">${T(NAME[k])}</h3><div class="badges">${COURSES[k].map((u, i) => { const ok = u.l.every(l => isDone(l.id)); return `<button data-b="${i}" data-k="${k}"${ok ? '' : ' disabled'}>${School.badge(i, ok)}<span>${u.t}</span></button>`; }).join('')}</div>`).join('')}</section>${window.claude ? '' : `
      <section class="band pale"><h2>${T('Take my progress with me')}</h2><p style="margin:8px 0 14px">${T('Your progress is kept on this device. To move it to a new phone, copy this code there.')}</p><div class="row"><button class="go" id="cp">${T('Copy my code')}</button><button id="cr">${T('Bring back my progress')}</button></div><textarea id="cb" rows="3" dir="ltr" spellcheck="false" aria-label="${T('Progress code')}" placeholder="${T('Paste your code here')}"></textarea><p id="cm" role="status"></p></section>`}`;
    $$('[data-log]', view).forEach(b => b.onclick = () => { const x = S.log[b.dataset.log]; if (!x) return; if (x.i !== S.inst && COURSES[x.i]) useInst(x.i); if (x.z) { const {room, i, st, key, tab, form} = x.z; Object.assign(S.jz, {room, ...(st != null ? {st} : {}), ...(key ? {key} : {}), ...(tab ? {tab} : room === 'track' ? {tab: 'band'} : {}), ...(form ? {form} : {})}); if (i != null) S.jz.at[room] = i; } S.chosen = true; save(); location.hash = x.h || 'learn'; });
    if ($('#cp')) {
      const m = $('#cm'), box = $('#cb');
      $('#cp').onclick = async () => { box.value = code(); try { await navigator.clipboard.writeText(box.value); m.textContent = T('Copied. Send it to yourself and paste it on the other phone.'); } catch { box.select(); m.textContent = T('Copy the text in the box.'); } };
      $('#cr').onclick = () => { if (uncode(box.value)) { route(true); $('#cm').textContent = T('Your progress is back.'); $('#cm').scrollIntoView({block: 'center'}); } else m.textContent = T('This code does not work. Copy all of it and try again.'); };
    }
    $('#why').onchange = e => { S.why = +e.target.value; save(); route(true); }; $('#me1').onchange = e => { S.name = e.target.value.trim(); $('#who').value = S.name; save(); route(true); };
    $$('[data-b]', view).forEach(b => b.onclick = () => { useCourse(b.dataset.k); certificate(+b.dataset.b); });
  },
  tools() {
    view.innerHTML = `<section class="band sky"><h1>${T('Practice room')}</h1><p class="lead">${T('Everything here is for: {n}.', {n:T(NAME[S.inst])})}</p></section><section class="band"><div class="tools">${toolsFor().map(([h, n, d]) => `<a class="dcard" href="#${h}"><b>${T(n)}</b><span>${T(d)}</span></a>`).join('')}</div>${toolsFor().length < allTools().length ? `<p style="margin-top:18px">${T('This is what you need at your level. More opens when you go up.')}</p>` : ''}</section>`;
  },
  lesson(l) {
    if (l.unit.lv === rank() + 1 && !nextLesson()) setRank(l.unit.lv);   // the level is finished and the student goes on
    if (!S.whole) return guided(l); S.began[CK] ||= Date.now(); S.at[CK] = {id: l.id, n: 1, of: 1, t: Date.now()}; save(); sendPlace(); CTX = {l, text: () => l.s.join(' ')};
    const i = LESSONS.indexOf(l), [pv, nx] = [LESSONS[i - 1], LESSONS[i + 1]].map(x => x?.unit.lv === l.unit.lv ? x : null), [q, as, why] = l.q, turn = l.id.length % 3, order = [0,1,2].map(k => (k + turn) % 3);
    view.innerHTML = `<section class="band sky"><p><a href="#${HOME()}">${T(NAME[CK])}</a> / ${l.unit.t}</p><h1 style="margin:8px 0 10px">${esc(l.t)}</h1><p style="font-size:18px">${esc(l.g)} ${T('{n} min', {n:l.m})}</p><button class="ghost" id="mode">${T('Go step by step')}</button></section>
      <div class="band lesson"><div class="stack"><ol>${l.s.map(s => `<li>${esc(s)}</li>`).join('')}</ol><div class="watch"><h3>${T('Common mistake')}</h3><p style="margin-top:6px">${esc(l.x)}</p></div></div><div class="ws"></div></div>
      <section class="band pale"><div class="two"><div class="quiz"><h2>${T('Quick check')}</h2><p style="margin-top:10px">${esc(q)}</p>${order.map(k => `<button data-k="${k}">${esc(as[k])}</button>`).join('')}<p class="msg" role="status" style="margin-top:12px"></p></div>
      <div class="stack"><h2>${T('Finished?')}</h2><p>${T('Mark it done when you can play it slowly without stopping. You can come back to it at any time.')}</p><div class="row"><button class="go" id="done"></button>${nx ? `<a class="btn" href="#l-${nx.id}">${T('Next')}: ${esc(nx.t)}</a>` : `<a class="btn" href="#${HOME()}">${T('Back to the course')}</a>`}</div>${pv ? `<p><a href="#l-${pv.id}">${T('Previous')}: ${esc(pv.t)}</a></p>` : ''}</div></div></section>`;
    $('#mode').onclick = () => { S.whole = false; save(); route(true); scrollTo(0, 0); };
    $('.ws', view).append(...l.w.filter(w => !w.mini).map(widget));
    $$('.quiz button', view).forEach(b => b.onclick = () => { const ok = b.dataset.k === '0'; b.className = ok ? 'yes' : 'no'; $('.quiz .msg', view).textContent = ok ? T('Right.') + ' ' + why : T('Not that one. Try again.'); if (ok) $$('.quiz button', view).forEach(x => x.disabled = true); });
    const d = $('#done'), lab = () => { d.textContent = isDone(l.id) ? T('Done. Undo?') : T('Mark as done'); d.classList.toggle('go', !isDone(l.id)); }; lab();
    d.onclick = () => { setDone(l.id, !isDone(l.id)); lab(); say(isDone(l.id) ? T('Lesson marked done') : T('Lesson marked not done')); };
  },
  jam() {
    if (isOud()) return rhythms();
    const groups = [...new Set(Object.values({...Jam.JAMS, ...Jam.FORMS}).map(j => j.g))];
    view.innerHTML = `<section class="band sky"><h1>${T('Backing tracks')}</h1><p style="margin:10px 0 22px">${T('Pick a style and solo over it. The coloured notes belong to the chord you are hearing.')}</p><div class="w" id="player"></div></section>
      <section class="band pale"><h2 style="margin-bottom:18px">${T('Choose a style')}</h2><div class="jams">${groups.map(g => `<div><h3>${T(g)}</h3>${Object.entries({...Jam.JAMS, ...Jam.FORMS}).filter(([, j]) => j.g === g).map(([id, j]) => `<button data-j="${id}" aria-pressed="${id === S.jam.id}"><span>${T(j.n)}</span><span>${j.bpm}</span></button>`).join('')}</div>`).join('')}</div><p style="margin-top:22px"><button id="own1">${T('Open a track of your own')}</button></p></section>`;
    $('#own1').onclick = () => { Object.assign(S.jz, {room: 'track', tab: 'own'}); save(); location.hash = 'jazz'; };
    jamWidget($('#player'), S.jam, save);
    $$('[data-j]', view).forEach(b => b.onclick = () => { halt(); const j = Jam.JAMS[b.dataset.j]; Object.assign(S.jam, {id: b.dataset.j, key: j.key, bpm: j.bpm, scale: ''}); save(); $$('[data-j]', view).forEach(x => x.setAttribute('aria-pressed', x === b)); jamWidget($('#player'), S.jam, save); $('#player').scrollIntoView({block: 'start'}); $('#player .play').click(); });
  },
  notes() {
    const LEN = [[4,'Whole note','Let it ring for four beats.'],[2,'Half note','Two beats. Two of them fill a bar.'],[1,'Quarter note','One beat. This is what your foot taps.'],[.5,'Eighth note','Half a beat. Count: 1 and 2 and.'],[.25,'Sixteenth note','A quarter of a beat. Count: 1 e and a.']];
    const SIGN = [['♯','Sharp','Play the note one fret higher.'],['♭','Flat','Play the note one fret lower.'],['♮','Natural','Cancels a sharp or a flat.'],['♩.','Dot','Makes a note half as long again. A dotted half note lasts three beats.'],['𝄽','Rest','Silence. Count it, but do not play.'],['8','Octave','The same note name, twelve frets higher or lower.']];
    let p = 0, q;
    view.innerHTML = `<section class="band sky"><h1>${T('The notes, explained')}</h1><p style="margin-top:10px;font-size:18px">${T('Music uses only twelve notes. Seven have simple names: C D E F G A B, also called Do Re Mi Fa Sol La Si. Then they start again, higher.')}</p></section>
      <section class="band"><h2>${T('Meet each note')}</h2><p style="margin:8px 0 14px">${T('Tap a note. See its names, how it is written, and every place you can play it.')}</p><div class="stairs" role="group" aria-label="${T('Notes')}"></div><div class="meet"><div class="chalk"><div class="st"></div></div><div class="stack"><p class="nm2"></p><p class="lead tx"></p><button class="go" id="hearn">${T('Hear it')}</button></div></div><div class="nk"></div></section>
      <section class="band pale"><h2>${T('How long is a note?')}</h2><p style="margin:8px 0 18px">${T('The shape of a note tells you how long it lasts. The bar shows its length. Press to hear it against a steady beat.')}</p><div class="lens">${LEN.map(([b, n, d], i) => `<button data-l="${i}">${School.glyph(b)}<span><b>${T(n)}</b><small>${T(d)}</small><i style="width:${b * 25}%"></i></span></button>`).join('')}</div></section>
      <section class="band"><h2>${T('Signs you will meet')}</h2><div class="signs">${SIGN.map(([s, n, d]) => `<div><b>${s}</b><span><strong>${T(n)}</strong><br>${T(d)}</span></div>`).join('')}</div></section>
      <section class="band pale"${isPiano() ? ' hidden' : ''}><h2>${T('The open strings')}</h2><p style="margin:8px 0 14px">${low() || isOud() ? T('From thick to thin.') : T('From thick to thin. Memory trick: Eddie Ate Dynamite, Good Bye Eddie.')}</p><div class="pick" id="six">${STR().map((n, s) => s < low() ? '' : `<button data-s="${s}"><b>${both(n)}</b><br><small>${T('String {s}', {s:6-s})}</small></button>`).join('')}</div></section>
      <section class="band"><h2>${T('Can you read this note?')}</h2><div class="meet"><div class="chalk"><div class="qs"></div></div><div class="stack"><div class="ans qa"></div><p class="msg qm" role="status"></p></div></div></section>`;
    const nk = neck($('.nk', view), {lo: range()[0], hi: isPiano() ? 83 : isOud() ? 9 : 12, onTap:(s, f) => { pluck(s, f); p = Math.floor(M.mod(isPiano() ? s : tuning()[s] + f)); go(); }}), black = [1,3,6,8,10];
    const go = () => {
      $('.stairs', view).innerHTML = M.SHARP.map((n, i) => `<button data-p="${i}" class="${black.includes(i) ? 'blk' : ''}" aria-pressed="${i === p}" style="--h:${i}"><b>${n}</b><small>${sol(n)}</small></button>`).join('');
      const n = M.SHARP[p], under = M.SHARP[M.mod(p - 1)], hi = M.SHARP[M.mod(p + 1)]; $('.st', view).innerHTML = School.staff(48 + p);
      $('.nm2', view).textContent = both(n);
      $('.tx', view).textContent = isPiano() ? (black.includes(p) ? T('{a} is the black key just right of {b}. It has a second name, {c}, because it is also just left of {d}.', {a:both(n), b:both(under), c:both(M.FLAT[p]), d:both(hi)}) : T('{a} is a white key. The next key to the right is {c}, and the next to the left is {b}.', {a:both(n), b:both(under), c:both(hi)})) : black.includes(p) ? T(isOud() ? '{a} is a half step above {b}. It has a second name, {c}, because it is also a half step below {d}. Same sound, two names.' : '{a} is one fret above {b}. It has a second name, {c}, because it is also one fret below {d}. Same sound, two names.', {a:both(n), b:both(under), c:both(M.FLAT[p]), d:both(hi)}) : T(isOud() ? '{a} is a natural note: it needs no sharp or flat. A half step higher is {c}. A half step lower is {b}.' : '{a} is a natural note: it needs no sharp or flat. One fret higher is {c}. One fret lower is {b}.', {a:both(n), b:both(under), c:both(hi)}) + (p === 4 || p === 11 ? ' ' + T('Notice: there is no black step between {a} and {b}. They are neighbours.', {a:both(n), b:both(hi)}) : '');
      const ds = []; if (isPiano()) for (let m = 48; m < 84; m++) { if (M.mod(m) === p) ds.push({m, label:nn(n), cls:'root'}); } else for (let s = low(); s < 6; s++) for (let f = 0; f <= 12; f++) if (M.mod(tuning()[s] + f) === p) ds.push({s, f, label:nn(n), cls:'root'}); nk.set(ds);
    };
    const hear = () => Sound.note(48 + p, {dur:1.6, vol:.6}); go();
    $('.stairs', view).onclick = e => { const b = e.target.closest('button'); if (b) { p = +b.dataset.p; go(); hear(); $(`[data-p="${p}"]`, view).focus(); } }; $('#hearn').onclick = hear;
    $('.lens', view).onclick = e => { const b = e.target.closest('button'); if (!b) return; const L = LEN[b.dataset.l][0], ev = []; own(() => b.removeAttribute('aria-pressed')); b.setAttribute('aria-pressed', true); for (let t = 0; t < 4; t++) ev.push({t, play:(at, x, bus) => Sound.drum[t ? 't' : 'T'](at, .6, bus)}); for (let t = 0; t < 4; t += L) ev.push({t, play:(at, spb, bus) => Sound.note(55, {at, dur:L * spb * .92, vol:.6, bus})}); Sound.start({events:ev, beats:4, bpm:76, loop:false, onEnd:() => halt()}); };
    $('#six').onclick = e => { const b = e.target.closest('button'); if (b) pluck(+b.dataset.s, 0); };
    const nat = [40,41,43,45,47,48,50,52,53,55,57,59,60,62,64,65,67], ask = () => { let k; do k = nat[Math.floor(Math.random() * nat.length)]; while (k === q); q = k; $('.qs', view).innerHTML = School.staff(q); }; ask();
    $('.qa', view).innerHTML = [...'CDEFGAB'].map(n => `<button data-n="${n}">${both(n)}</button>`).join('');
    $('.qa', view).onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = M.noteName(q); if (b.dataset.n === n) { Sound.note(q, {dur:1.4, vol:.6}); $('.qm', view).textContent = `${T('Right.')} ${both(n)}. ${T('Here is another one.')}`; ask(); } else $('.qm', view).textContent = T('Not that one. The lines, from the bottom, are E G B D F. The spaces are F A C E.'); };
  },
  chords() {
    if (isOud()) return location.replace('#lib');
    view.innerHTML = `<section class="band sky"><h1>${T('Chord library')}</h1><p style="margin:10px 0 20px">${T('Choose a root and a type. Tap a box to hear it.')}</p><div class="stack"><div class="pick" id="roots" role="group" aria-label="${T('Root')}"></div><div class="pick" id="quals" role="group" aria-label="${T('Chord type')}"></div></div></section><section class="band pale big" id="res" aria-live="polite"></section>`;
    const go = () => {
      const c = S.chord, q = M.QUALITIES[c.q];
      $('#roots').innerHTML = M.ROOTS.map(r => `<button data-r="${r}" aria-pressed="${r === c.root}">${r}</button>`).join('');
      $('#quals').innerHTML = Object.keys(M.QUALITIES).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(k => `<button data-q="${k}" aria-pressed="${k === c.q}">${k || T('major')}</button>`).join('');
      $('#res').innerHTML = `<h2>${c.root}${c.q}</h2><p style="margin:8px 0 18px">${T(q.n)}. ${T('Notes')}: ${q.i.map(i => both(M.spell(c.root, i, /#|aug/.test(c.q)))).join(' · ')}</p>${S.inst === 'guitar' ? `${Lk.row(false)}<div class="boxes"></div>` : '<div class="kinds"></div>'}`; if (S.inst === 'guitar') Lk.on($('#res'), () => { $('#res .boxes').innerHTML = M.voicings(c.root + c.q).map(boxBtn).join(''); });
      if (S.inst !== 'guitar') for (const [st, t] of S.inst === 'bass' ? [['full','Chord notes']] : [['full','Full chords'],['shell','Shell voicings'],['rootless','Rootless voicings']].slice(0, c.q === '5' || /sus|add|aug/.test(c.q) && !/7/.test(c.q) || !c.q || c.q === 'm' ? 1 : 3)) { const d = document.createElement('div'); d.className = 'w'; $('.kinds').append(d); St.cardsWidget(d, {v: [c.root + c.q], style: st}); $('h3', d).textContent = T(t); }
    };
    const ORDER = ['','m','5','7','maj7','m7','m7b5','dim7','6','m6','6/9','9','m9','maj9','13','7b9','7#9','7#5#9','sus2','sus4','add9','aug'];
    go(); $('#roots').parentElement.onclick = e => { const b = e.target.closest('button'); if (!b) return; const at = b.dataset.r ? `[data-r="${b.dataset.r}"]` : `[data-q="${b.dataset.q}"]`; if (b.dataset.r) S.chord.root = b.dataset.r; else S.chord.q = b.dataset.q; save(); go(); $(at, view).focus(); };
  },
  scales() {
    if (isOud()) return location.replace('#lib');
    const s = S.sc;
    view.innerHTML = `<section class="band sky"><h1>${T('Scale explorer')}</h1><div class="row" style="margin:18px 0"><label class="fld" for="sr">${T('Root')} <select id="sr">${opts(M.ROOTS.map(r => [r, r]), s.root)}</select></label><label class="fld" for="ss">${T('Scale')} <select id="ss">${opts(Object.entries(M.SCALES).map(([k, v]) => [k, T(v.n)]), s.id)}</select></label><button class="go">${T('Hear it')}</button><button id="lab"></button></div><p id="use" style="margin-bottom:18px"></p><div class="nk"></div></section>
      <section class="band pale"${isPiano() ? ' hidden' : ''}><h2>${T('One position at a time')}</h2><p style="margin:8px 0 14px">${T('Limit the neck to a few frets while you learn. Then move up.')}</p><div class="pick" id="pos"></div></section>`;
    let [lo, hi] = range(), nk; const b = $('.go', view), dots = () => scaleDots(s.root, s.id, lo, hi, {degrees: s.deg});
    const go = () => { halt(); nk = neck($('.nk', view), {lo: range()[0], hi: range()[1], dots: dots(), onTap: pluck}); $('#lab').textContent = s.deg ? T('Show note names') : T('Show scale numbers'); $('#use').textContent = `${T(M.SCALES[s.id].use)} ${T('Notes')}: ${M.SCALES[s.id].i.map(i => both(M.spell(s.root, i))).join(' · ')}`; $('#pos').innerHTML = [[0,15],[0,3],[2,5],[5,8],[7,10],[9,12],[12,15]].map(([a, z]) => `<button data-p="${a}-${z}" aria-pressed="${a === lo && z === hi}">${z - a > 9 ? T('Whole neck') : T('Frets {a}–{b}', {a, b:z})}</button>`).join(''); save(); };
    go(); $('#sr').onchange = e => { s.root = e.target.value; go(); }; $('#ss').onchange = e => { s.id = e.target.value; go(); }; $('#lab').onclick = () => { s.deg = !s.deg; go(); };
    $('#pos').onclick = e => { const p = e.target.dataset.p; if (p) { [lo, hi] = p.split('-').map(Number); go(); $(`[data-p="${p}"]`).focus(); } };
    b.onclick = () => b.textContent === T('Stop') ? halt() : isPiano() ? playScale(s.root, s.id, 60 + M.pc(s.root), 72 + M.pc(s.root), nk, dots, b) : lo === 0 && hi === 15 ? playScale(s.root, s.id, 5, 9, nk, dots, b) : playScale(s.root, s.id, lo, hi, nk, dots, b);
  },
  tune() {
    const m = S.met, N = STR();
    view.innerHTML = `${isPiano() ? `<section class="band sky"><h1>${T('Metronome')}</h1></section>` : ''}<section class="band sky"${isPiano() ? ' hidden' : ''}><h1>${T('Tuner')}</h1><div class="two" style="margin-top:18px"><div class="dial"><div class="nt" id="nt">E</div><div class="scale" aria-hidden="true"><i></i></div><p id="hint" role="status" style="margin:10px auto 14px">${T('Use the microphone, or tune by ear with the string buttons.')}</p><button class="go" id="mic">${T('Use microphone')}</button></div>
      <div class="stack"><h3>${T('Tune by ear')}</h3><p>${T('Tap a string, then match it. Tap again to stop.')}</p><div class="pick" id="ref">${N.map((n, i) => i < low() ? '' : `<button data-s="${i}" aria-pressed="false">${6-i}: ${n}</button>`).join('')}</div></div></div></section>
      <section class="band">${isPiano() ? '' : `<h2>${T('Metronome')}</h2>`}<div class="stack" style="margin-top:16px"><div class="beats" aria-hidden="true"></div><div class="row"><button class="go" id="mp">${T('Start')}</button><button id="tap">${T('Tap tempo')}</button><label class="fld" for="mb">${T('Tempo')} <input type="range" id="mb" min="30" max="240" value="${m.bpm}"><output id="mo">${m.bpm}</output></label></div>
      <div class="row"><label class="fld" for="mn">${T('Beats in a bar')} <select id="mn">${opts([2,3,4,5,6,7].map(x => [x, x]), m.n)}</select></label><label class="fld" for="ms">${T('Click on')} <select id="ms">${opts([[1,T('the beat')],[2,T('eighths')],[3,T('triplets')],[4,T('sixteenths')],[0,T('2 and 4 only (jazz)')]], m.sub)}</select></label></div></div></section>`;
    // tuner
    let stream, raf, node, live = false; const micOff = () => { live = false; stream?.getTracks().forEach(t => t.stop()); stream = null; node?.disconnect(); node = null; cancelAnimationFrame(raf); if ($('#mic')) $('#mic').textContent = T('Use microphone'); };
    cleanup = micOff;
    $('#mic').onclick = async () => {
      if (live) { micOff(); $('#hint').textContent = T('Microphone off.'); return; }
      halt(); const hint = $('#hint');
      try {
        const ctx = Sound.init(); const got = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
        if (!hint.isConnected) return got.getTracks().forEach(t => t.stop());
        stream = got; live = true; node = ctx.createMediaStreamSource(stream); const an = ctx.createAnalyser(); an.fftSize = 4096; node.connect(an); const buf = new Float32Array(4096); let last = 0; const hist = [];
        $('#mic').textContent = T('Stop listening'); hint.textContent = T('Listening. Play one string.');
        const loop = t => {
          if (!live) return; raf = requestAnimationFrame(loop); if (t - last < 90) return; last = t;
          an.getFloatTimeDomainData(buf); const f = Sound.detect(buf, ctx.sampleRate, lowHz()); if (!f) return;
          hist.push(f); if (hist.length > 5) hist.shift(); const mid = [...hist].sort((a, b) => a - b)[hist.length >> 1], semi = 69 + 12 * Math.log2(mid / 440);
          const tn = tuning(); let s = low(); tn.forEach((x, i) => { if (x != null && Math.abs(x - semi) < Math.abs(tn[s] - semi)) s = i; });
          const cents = (semi - tn[s]) * 100; $('#nt').textContent = N[s]; $('.scale i').style.left = 50 + Math.max(-50, Math.min(50, cents)) + '%';
          const msg = T('String {s}', {s:6-s}) + ': ' + (Math.abs(cents) <= 5 ? T('in tune') : cents < 0 ? T('too low, tighten it') : T('too high, loosen it')); if (hint.textContent !== msg) hint.textContent = msg;
        }; raf = requestAnimationFrame(loop);
      } catch (e) { micOff(); hint.textContent = e.name === 'NotFoundError' ? T('No microphone was found. Tune by ear with the string buttons.') : T('The microphone is not available here. Tune by ear with the string buttons.'); }
    };
    $('#ref').onclick = e => { const b = e.target.closest('button'); if (!b) return; const on = b.getAttribute('aria-pressed') === 'true'; micOff(); halt(); if (on) return; const s = +b.dataset.s; own(() => b.setAttribute('aria-pressed', false)); b.setAttribute('aria-pressed', true); $('#nt').textContent = N[s]; $('.scale i').style.left = '50%'; $('#hint').textContent = T('Match string {s} to this note.', {s:6-s}) + ' ' + both(N[s]); Sound.start({bpm: 60, beats: 2.5, events: [{t: 0, play: (at, spb, bus) => Sound.note(tuning()[s], {at, dur: 2.4, vol: .8, bus})}], onEnd: () => {}}); };
    // metronome
    let on = null; const lights = () => { $('.beats').innerHTML = '<i></i>'.repeat(m.n); }; lights();
    const off = () => { on = null; if ($('#mp')) { $('#mp').textContent = T('Start'); $$('.beats i').forEach(x => x.classList.remove('on')); } };
    const go = () => { micOff(); own(off); const ev = []; for (let b = 0; b < m.n; b++) { ev.push({t: b, show: () => $$('.beats i').forEach((x, k) => x.classList.toggle('on', k === b)), play: (at, s, bus) => { if (m.sub || b % 2) Sound.drum[b ? 't' : 'T'](at, 1.3, bus); }}); for (let k = 1; k < m.sub; k++) ev.push({t: b + k / m.sub, play: (at, s, bus) => Sound.drum.h(at, 1.6, bus)}); } on = Sound.start({events: ev, beats: m.n, bpm: m.bpm, onEnd: off}); $('#mp').textContent = T('Stop'); };
    const tempo = v => { m.bpm = Math.max(30, Math.min(240, Math.round(v))); $('#mb').value = m.bpm; $('#mo').textContent = m.bpm; if (on) on.bpm = m.bpm; save(); };
    $('#mp').onclick = () => on ? halt() : go(); $('#mb').oninput = e => tempo(+e.target.value);
    $('#mn').onchange = e => { m.n = +e.target.value; save(); lights(); if (on) go(); }; $('#ms').onchange = e => { m.sub = +e.target.value; save(); if (on) go(); };
    $('#tap').onclick = tapper(tempo);
  },
  train() {
    view.innerHTML = `<section class="band sky"><h1>${T('Ear and notes')}</h1><p style="margin-top:10px">${T('Five minutes a day on these two games will help everything else you play.')}</p><div class="two" style="margin-top:26px">
      <div class="stack" id="ear"><h2>${T('Name what you hear')}</h2><label class="fld" for="em">${T('Listen for')} <select id="em">${opts([['i1',T('easy intervals')],['i2',T('all intervals')],['c1',T('major or minor')],['c2',T('seventh chords')]], 'c1')}</select></label><div class="row"><button class="go" id="ep">${T('Play sound')}</button></div><div class="ans"></div><p class="msg" role="status"></p><p class="sc"></p></div>
      <div class="stack" id="find"><h2>${T('Find the note')}</h2><label class="fld" for="fm">${T('Use')} <select id="fm">${isPiano() ? opts([['5',T('the whole keyboard')]], '5') : low() ? opts([['2',T('String {s}', {s:4})],['3',T('String {s}', {s:3})],['2345',T('the whole neck')]], '2') : opts([['0',T('String {s}', {s:6})],['1',T('String {s}', {s:5})],['01',T('strings 6 and 5')],['012345',T('the whole neck')]], '01')}</select></label><p id="want" style="font-size:22px;font-weight:650" role="status"></p><p class="msg" role="status"></p><p class="sc"></p></div></div></section><div class="band pale"><div class="nk"></div></div>`;
    const IV = {1:T('Minor 2nd'),2:T('Major 2nd'),3:T('Minor 3rd'),4:T('Major 3rd'),5:T('Perfect 4th'),6:T('Tritone'),7:T('Perfect 5th'),8:T('Minor 6th'),9:T('Major 6th'),10:T('Minor 7th'),11:T('Major 7th'),12:T('Octave')};
    const SET = {i1:[3,4,5,7,12], i2:Object.keys(IV).map(Number), c1:['','m'], c2:['maj7','7','m7','m7b5','dim7']}, any = a => a[Math.floor(Math.random() * a.length)];
    const ear = $('#ear'), em = $('#em'); let cur, run = 0, tried = false;
    const nameOf = k => typeof k === 'number' ? IV[k] : T(M.QUALITIES[k].n), best = () => { $('.sc', ear).textContent = T('In a row: {a}. Best: {b}.', {a:run, b:S.best.ear}); };
    const sound = () => { const t = Sound.init().currentTime + .05; if (typeof cur.k === 'number') { [0, cur.k].forEach((x, i) => Sound.note(cur.r + x, {at: t + i * .7, dur: .8})); Sound.strum([cur.r, cur.r + cur.k], {at: t + 1.5, dur: 1.4}); } else Sound.strum(cur.g, {at: t, dur: 2, spread: .05, vol: .6}); };
    const fresh = () => { const k = any(SET[em.value]); cur = {k, r: 48 + Math.floor(Math.random() * 12)}; if (typeof k === 'string') cur.g = M.midis(any(M.voicings(any(M.ROOTS) + k).filter(v => v.form === 'A' || v.form === 'E' || v.form === 'J')).frets); tried = false; };
    const setup = () => { cur = null; $('.ans', ear).innerHTML = SET[em.value].map(k => `<button data-k="${k}">${nameOf(k)}</button>`).join(''); $('.msg', ear).textContent = ''; $('#ep').textContent = T('Play sound'); best(); };
    setup(); em.onchange = setup; $('#ep').onclick = () => { if (!cur) { fresh(); $('.msg', ear).textContent = T('What was that?'); $('#ep').textContent = T('Hear it again'); } sound(); };
    $('.ans', ear).onclick = e => { const k = e.target.dataset.k; if (k === undefined) return; const m = $('.msg', ear); if (!cur) { m.textContent = T('Press Play sound first.'); return; }
      if (k === String(cur.k)) { if (!tried) { run++; if (run > S.best.ear) { S.best.ear = run; save(); } } m.textContent = `${T('Right.')} ${nameOf(cur.k)}. ${T('Press Play sound for the next one.')}`; cur = null; $('#ep').textContent = T('Play sound'); } else { run = 0; tried = true; m.textContent = T('Not that one. Listen again.'); } best(); };
    const F = $('#find'); let want, fr = 0; const score = () => { $('.sc', F).textContent = T('In a row: {a}. Best: {b}.', {a:fr, b:S.best.neck}); };
    const ask = () => { const s = +any([...$('#fm').value]), nat = [0,2,4,5,7,9,11]; let p; do p = any(nat); while (want && want.p === p && want.s === s); want = {s, p}; $('#want').textContent = isPiano() ? T('Tap {n}', {n:both(M.noteName(p))}) : T('Tap {n} on string {s}', {n:both(M.noteName(p)), s:6 - s}); };
    const nk = neck($('.nk', view), {lo: isPiano() ? 48 : 0, hi: isPiano() ? 83 : isOud() ? 9 : 12, onTap: (s, f) => {
      pluck(s, f); const m0 = s; if (isPiano()) { f = s; s = 5; } const p = M.mod(isPiano() ? f : tuning()[s] + f), ok = s === want.s && p === want.p, m = $('.msg', F);
      nk.set([{s, f, m: m0, label: nn(M.noteName(p)), cls: ok ? 'tone' : 'hit'}]);
      if (ok) { fr++; if (fr > S.best.neck) { S.best.neck = fr; save(); } m.textContent = `${T('Right.')} ${both(M.noteName(p))}`; ask(); } else { fr = 0; m.textContent = s !== want.s ? T('That is string {a}. Look for string {b}.', {a:6 - s, b:6 - want.s}) : T('That is {n}. Try again.', {n:both(M.noteName(p))}); } score();
    }}); ask(); score(); $('#fm').onchange = () => { want = null; ask(); };
  }
};

/* ---------- routing and start ---------- */
let cleanup = null, here = null;
const route = (keep) => {
  const h = location.hash.slice(1), hit = h.startsWith('l-') && ALL.flatMap(u => u.l.map(l => [l, u])).find(x => 'l-' + x[0].id === h), l = hit && hit[0], pg = l ? 'lesson' : pages[h] && h !== 'lesson' ? h : S.chosen ? 'learn' : 'start';
  halt(); teacher.hush(); CTX = null; if (l) { const i = Object.keys(COURSES).find(k => COURSES[k].includes(hit[1])); if (i !== 'read' && i !== S.inst) { useInst(i); S.chosen = true; save(); } useCourse(i); } else useCourse(pg === 'read' ? 'read' : S.inst); view.onclick = null; cleanup?.(); cleanup = null; if (keep !== true) $('.set').open = false; view.dataset.page = pg; if (shut() && (l ? paidLesson(l) : PAID[pg])) shopPage(); else pages[pg](l);
  $$('.top nav a').forEach(a => { if (a.hash.slice(1) === (l ? HOME() : TOOLS[pg] ? 'tools' : pg === 'level' ? 'learn' : pg)) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({block: 'nearest', inline: 'nearest'}); } else a.removeAttribute('aria-current'); });
  if (keep !== true) { scrollTo(0, 0); if (here !== null) view.focus({preventScroll: true}); } here = h;
};
const language = async code => { code = await School.setLang(code); $('#lang').innerHTML = opts(Object.entries(School.LANGS), code); $$('[data-t]').forEach(x => { x.textContent = T(x.dataset.t); }); };
const start = async data => {
  merge(data); await language(S.lang || School.guess()); $('#lefty').checked = S.lefty; $('#names').checked = S.names === 'sol'; $('#who').value = S.name; useInst(S.inst); route(true); $('#askt').onclick = () => teacher.shown ? teacher.close() : teacher.open();
  document.addEventListener('click', e => { const b = e.target.closest('[data-inst]'); if (!b || b.tagName !== 'BUTTON') return; useInst(b.dataset.inst); S.chosen = true; save(); sendPlace(); location.hash = b.dataset.to || (S.rank[S.inst] == null && !S.at[S.inst] ? 'level' : 'learn'); });
  $('#lang').onchange = async e => { S.lang = e.target.value; save(); await language(S.lang); $('#here').textContent = T(NAME[S.inst]); if (teacher.shown) teacher.open(); route(true); };
  $('#names').onchange = e => { S.names = e.target.checked ? 'sol' : 'abc'; save(); route(true); };
  $('#who').onchange = e => { S.name = e.target.value.trim(); save(); if (/^#?(learn|me|start)?$/.test(location.hash)) route(true); };
  useInst(S.inst); Sound.setLevel(S.vol / 100); $('#voice').value = S.tone; $('#vol').value = S.vol;
  const taste = () => { if (!Sound.playing) { const t = Sound.init().currentTime + .05; [50,57,60,65].forEach((m, i) => Sound.note(m, {at: t + i * .16, dur: 1.8, vol: .5})); } };
  $('#voice').onchange = async e => { S.tone = e.target.value; save(); Sound.init(); await useInst(S.inst); taste(); }; $('#vol').oninput = e => { S.vol = +e.target.value; save(); Sound.setLevel(S.vol / 100); }; $('#vol').onchange = taste;
  $('#lefty').onchange = e => { S.lefty = e.target.checked; save(); route(true); };
  addEventListener('hashchange', route); addEventListener('click', e => { if (!e.target.closest('.set')) $('.set').open = false; });
  sync();
};
// Takes in saved progress, only what has the right shape. The newer mark wins.
const take = seen => {
  let changed = false;
  for (const [id, v] of Object.entries(seen)) if (v && (/^g-(guitar|bass|piano|oud)-\w+$/.test(id) || ALL.some(u => u.l.some(l => l.id === id))) && typeof v.at === 'number' && v.at > (S.done[id]?.at || 0)) { S.done[id] = {on: !!v.on, at: v.at}; changed = true; }
    const pl = seen.place || {}; for (const k in COURSES) { const a = pl.at?.[k]; if (a && ALL.some(u => u.l.some(l => l.id === a.id)) && a.n > 0 && a.t > (S.at[k]?.t || 0)) { S.at[k] = {id: a.id, n: +a.n, of: +a.of || 1, t: +a.t}; S.step[a.id] = a.n - 1; changed = true; } if (typeof pl.began?.[k] === 'number' && !(S.began[k] <= pl.began[k])) { S.began[k] = pl.began[k]; changed = true; } const rk = pl.rank?.[k] ?? OLD[k]?.indexOf(pl.lvl?.[k]); if (rk >= 0 && rk < 5 && S.rank[k] == null) { S.rank[k] = rk; changed = true; } }
    for (const [k, v] of Object.entries(seen.diary?.days || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && typeof v === 'number' && v > (S.days[k] || 0)) { S.days[k] = v; changed = true; }
    for (const [k, v] of Object.entries(seen.diary?.log || {})) if (v && typeof v.t === 'number' && typeof v.s === 'number' && v.t > (S.log[k]?.t || 0)) { S.log[k] = v; changed = true; }
  return changed;
};
// Outside claude.ai nothing is kept online, so the student can carry a code to another phone.
const code = () => btoa(JSON.stringify({...S.done, place: {at: S.at, began: S.began, rank: S.rank}, diary: {days: S.days}}));
const uncode = t => { try { const o = JSON.parse(atob(t.replace(/\s/g, ''))); if (!o?.place) return false; take({...o, diary: {days: o.diary?.days}}); save(); return true; } catch { return false; } };
// Signed-in viewers of the published page keep their progress on every device. The newer mark wins.
const sync = async () => {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return; const col = db.collection('data/users/' + id), snap = await col.get(); mine = col; let changed = false;
    const seen = {}; for (const d of snap.docs) seen[d.id] = d.data();
    changed = take(seen);
    if (!snap.metadata?.fromCache) for (const k in S.done) if (S.done[k].at > (seen[k]?.at || 0)) await col.doc(k).set(S.done[k]);
    if (changed) { save(); if (!Sound.playing && /^#?(learn|me|start|read)?$/.test(location.hash)) route(true); }
  } catch {}
};
document.documentElement.classList.toggle('solo', !window.claude);
window.claude?.hot?.snapshot?.(() => JSON.parse(JSON.stringify(S)));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
