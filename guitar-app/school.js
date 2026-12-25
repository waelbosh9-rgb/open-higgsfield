// Languages, note names, the school building (classroom, teacher, badges) and the practice diary.
{
const LANGS = {en:'English', ar:'العربية', fr:'Français'};
globalThis.LANG = globalThis.LANG || {};
let cur = 'en';
const SOL = {en:['Do','Re','Mi','Fa','Sol','La','Si'], fr:['Do','Ré','Mi','Fa','Sol','La','Si'], ar:['دو','ري','مي','فا','صول','لا','سي']};
// Inside right-to-left text, keep Latin names, chord names and ranges such as "When the Saints", F#m7 or 5–8 in one piece.
const LAT = /(?:[A-Za-z0-9#°ø+\/.–'-]*[A-Za-z#][A-Za-z0-9#°ø+\/½♭♯–'-]*|\/ \/ \/ \/|\d+[–-]\d+(?:-\d+)*)(?: (?=[^ ]*[A-Za-z])[A-Za-z0-9#°ø+\/.–'-]+)*/g;
const iso = s => cur !== 'ar' || /[\u2066&]/.test(s) ? s : String(s).replace(LAT, m => { const e = m.match(/\.*$/)[0]; return `\u2066${m.slice(0, m.length - e.length)}\u2069${e}`; });
const T = (en, v) => (LANG[cur]?.ui[en] ?? en).split(/(\{\w+\})/).map(p => { const k = p[0] === '{' && p.slice(1, -1); return k && v && k in v ? iso(String(v[k])) : iso(p); }).join('');
const deep = x => Array.isArray(x) ? x.map(deep) : typeof x === 'string' ? iso(x) : x;
const LS = ALL.flatMap(u => u.l), {TXT, UI} = EXTRA_TEXT;
const EN = {l:LS.map(l => ({t:l.t, g:l.g, s:l.s, x:l.x, q:l.q})), u:ALL.map(u => ({t:u.t, d:u.d})), g:{...GUIDE}};
const setLang = async code => {
  if (!LANGS[code]) code = 'en';
  if (code !== 'en' && !LANG[code]) await new Promise(ok => { const s = document.createElement('script'); s.src = `lang-${code}.js`; s.onload = ok; s.onerror = ok; document.head.append(s); });
  if (code !== 'en' && !LANG[code]) code = 'en';
  cur = code; const D = LANG[code];
  if (D && !D.full) { D.full = 1; Object.assign(D.ui, UI[code]); for (const id in TXT[code]) { const x = TXT[code][id]; if (x.length === 2) D.units[id] = x; else { D.lessons[id] = x.slice(0, 5); D.guide[id] = x.slice(5); } } }
  LS.forEach((l, i) => { const e = EN.l[i], d = D?.lessons[l.id]; l.en = e; Object.assign(l, d ? {t:iso(d[0]), g:iso(d[1]), s:deep(d[2]), x:iso(d[3]), q:deep(d[4])} : e); const g = EN.g[l.id], h = D?.guide[l.id]; GUIDE[l.id] = h ? [...deep(h), g[3]] : g; });
  ALL.forEach((u, i) => Object.assign(u, D?.units[u.id] ? {t:iso(D.units[u.id][0]), d:iso(D.units[u.id][1])} : EN.u[i]));
  document.documentElement.lang = code; document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  return code;
};
const guess = () => { const n = (navigator.language || 'en').slice(0, 2); return LANGS[n] ? n : 'en'; };
const sol = n => SOL[cur]['CDEFGAB'.indexOf(n[0])] + n.slice(1);
const both = n => `${iso(n)} (${cur === 'ar' ? sol(n[0]) + ({'#':' دييز', b:' بيمول', '½':n[2] === '♭' ? ' نصف بيمول' : ' نصف دييز'}[n[1]] || '') : sol(n)})`;

/* ---------- drawings ---------- */
const face = () => '<img class="face" src="img/teacher.webp" alt="" width="220" height="220">';
const COLORS = ['#c98a2b','#8c1f33','#1d6470','#b4532a','#5d6b3a','#2c5f8a','#74301f','#a8432f','#7d6120','#3d7a68','#e0a63c'];
// A badge is a record: black vinyl with a coloured label, or an empty sleeve until it is earned.
const badge = (i, on) => `<svg class="badge" viewBox="-40 -40 80 80" aria-hidden="true"><circle r="38" fill="${on ? '#0a0a0c' : 'none'}" stroke="${on ? '#3a3a40' : 'var(--line)'}" stroke-width="1.5"${on ? '' : ' stroke-dasharray="4 4"'}/>${on ? [34,30.5,27,23.5].map(r => `<circle r="${r}" fill="none" stroke="#34343a"/>`).join('') + '<path d="M0 0L-13-36A38 38 0 0 1 9-37ZM0 0L13 36A38 38 0 0 1-9 37Z" fill="#fff" opacity=".13"/>' : ''}<circle r="18" fill="${on ? COLORS[i % 11] : 'var(--line)'}"/><path transform="scale(.72)" d="M0-17L5-5.5L17.5-4.5L8 3.5L11 16L0 9.5L-11 16L-8 3.5L-17.5-4.5L-5-5.5Z" fill="${on ? '#fff3d6' : 'var(--bg)'}"/></svg>`;
const LEVELS = [[0,'New student'],[5,'Note reader'],[14,'Strummer'],[20,'Rhythm player'],[27,'Theory student'],[36,'Lead player'],[43,'Blues player'],[52,'Jazz student'],[62,'Graduate']];
const level = (n, of) => { const full = LEVELS.at(-1)[0]; n = Math.floor(n * full / of); let i = 0; LEVELS.forEach(([k], j) => { if (n >= k) i = j; }); return {name:LEVELS[i][1], next:LEVELS[i+1]?.[1], left:Math.ceil(((LEVELS[i+1]?.[0] ?? n) - n) * of / full)}; };
const CHEER = ['Slow is not bad. Slow is how fast players learned.','You do not need talent today. You need five more minutes.','Every guitarist you admire once had sore fingers too.','A mistake shows you exactly what to practise.','Play it once for yourself, just because it sounds nice.','Small steps every day beat one long day.','Relax your shoulders. Breathe. Now try again.','If it sounds better than last week, it is working.','You already know more than you did an hour ago.','Nobody learns this alone. I am here for the whole way.','Stop while it is still fun, and you will want to come back.','Your ears are learning, even when your fingers are slow.'];
const WHY = ['To play songs I love','To play with friends or family','To relax after a long day','To play blues and jazz','To write my own music'];
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const week = days => { const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + (cur === 'ar' ? 1 : 6)) % 7), f = new Intl.DateTimeFormat(cur, {weekday:'short'}); return Array.from({length:7}, (_, i) => { const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); return {name:f.format(d), min:Math.floor(days[day(d)] || 0), today:day(d) === day(), future:d > now}; }); };

/* ---------- the staff ---------- */
const LET = [0,0,1,1,2,3,3,4,4,5,5,6];
// midi is the sounding pitch; guitar music is written one octave higher.
const staff = (midi, {sharp = true, wide = 220} = {}) => {
  const natural = [1,3,6,8,10].includes(midi % 12), base = natural && !sharp ? midi + 1 : midi, w = base + 12, step = 7 * (Math.floor(w / 12) - 1) + LET[w % 12] - 30, y = 90 - step * 6, x = wide * .62;
  let led = ''; for (let k = -2; k >= step; k -= 2) led += `<path d="M${x-17} ${90 - k*6}H${x+17}"/>`; for (let k = 10; k <= step; k += 2) led += `<path d="M${x-17} ${90 - k*6}H${x+17}"/>`;
  return `<svg class="staff" viewBox="0 -12 ${wide} 158" aria-hidden="true"><g stroke="currentColor" stroke-width="1.8">${[0,1,2,3,4].map(i => `<path d="M8 ${42 + i*12}H${wide-8}"/>`).join('')}${led}</g><text class="clef" x="18" y="78">𝄞</text>${natural ? `<text class="acc" x="${x-30}" y="${y}">${sharp ? '♯' : '♭'}</text>` : ''}<ellipse cx="${x}" cy="${y}" rx="8.6" ry="6.4" transform="rotate(-20 ${x} ${y})" fill="currentColor"/><path d="${step >= 4 ? `M${x-7.6} ${y+2}V${y+40}` : `M${x+7.6} ${y-2}V${y-40}`}" stroke="currentColor" stroke-width="2"/></svg>`;
};
const glyph = beats => { // whole, half, quarter, eighth, sixteenth
  const open = beats >= 2, stem = beats < 4, flags = beats === .5 ? 1 : beats === .25 ? 2 : 0;
  return `<svg class="glyph" viewBox="0 0 50 70" aria-hidden="true"><ellipse cx="20" cy="54" rx="${stem ? 10 : 12}" ry="7.5" transform="rotate(${stem ? -20 : 0} 20 54)" fill="${open ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="3.4"/>${stem ? '<path d="M29.5 52V8" stroke="currentColor" stroke-width="2.6"/>' : ''}${Array.from({length:flags}, (_, i) => `<path d="M29.5 ${8 + i*12}q2 10 10 15t2 16q0-10-12-15z" fill="currentColor"/>`).join('')}</svg>`;
};
globalThis.School = {LANGS, T, iso, setLang, guess, sol, both, get lang() { return cur; }, face, badge, COLORS, level, CHEER, WHY, day, week, staff, glyph};
}
