// Languages, note names, the school building (classroom, teacher, badges) and the practice diary.
{
const LANGS = {en:'English', ar:'العربية', fr:'Français'};
globalThis.LANG = globalThis.LANG || {};
let cur = 'en';
const SOL = {en:['Do','Re','Mi','Fa','Sol','La','Si'], fr:['Do','Ré','Mi','Fa','Sol','La','Si'], ar:['دو','ري','مي','فا','صول','لا','سي']};
// Inside right-to-left text, keep Latin names, chord names and ranges such as "When the Saints", F#m7 or 5–8 in one piece.
const LAT = /(?:[A-Za-z0-9#°ø+\/.–'-]*[A-Za-z#][A-Za-z0-9#°ø+\/–'-]*|\/ \/ \/ \/|\d+[–-]\d+(?:-\d+)*)(?: (?=[^ ]*[A-Za-z])[A-Za-z0-9#°ø+\/.–'-]+)*/g;
const iso = s => cur !== 'ar' || /[\u2066&]/.test(s) ? s : String(s).replace(LAT, m => { const e = m.match(/\.*$/)[0]; return `\u2066${m.slice(0, m.length - e.length)}\u2069${e}`; });
const T = (en, v) => (LANG[cur]?.ui[en] ?? en).split(/(\{\w+\})/).map(p => { const k = p[0] === '{' && p.slice(1, -1); return k && v && k in v ? iso(String(v[k])) : iso(p); }).join('');
const deep = x => Array.isArray(x) ? x.map(deep) : typeof x === 'string' ? iso(x) : x;
const EN = {l:LESSONS.map(l => ({t:l.t, g:l.g, s:l.s, x:l.x, q:l.q})), u:COURSE.map(u => ({t:u.t, d:u.d})), g:{...GUIDE}};
const setLang = async code => {
  if (!LANGS[code]) code = 'en';
  if (code !== 'en' && !LANG[code]) await new Promise(ok => { const s = document.createElement('script'); s.src = `lang-${code}.js`; s.onload = ok; s.onerror = ok; document.head.append(s); });
  if (code !== 'en' && !LANG[code]) code = 'en';
  cur = code; const D = LANG[code];
  LESSONS.forEach((l, i) => { const e = EN.l[i], d = D?.lessons[l.id]; l.en = e; Object.assign(l, d ? {t:iso(d[0]), g:iso(d[1]), s:deep(d[2]), x:iso(d[3]), q:deep(d[4])} : e); const g = EN.g[l.id], h = D?.guide[l.id]; GUIDE[l.id] = h ? [...deep(h), g[3]] : g; });
  COURSE.forEach((u, i) => Object.assign(u, D?.units[u.id] ? {t:iso(D.units[u.id][0]), d:iso(D.units[u.id][1])} : EN.u[i]));
  document.documentElement.lang = code; document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  return code;
};
const guess = () => { const n = (navigator.language || 'en').slice(0, 2); return LANGS[n] ? n : 'en'; };
const sol = n => SOL[cur]['CDEFGAB'.indexOf(n[0])] + n.slice(1);
const both = n => `${iso(n)} (${cur === 'ar' ? sol(n[0]) + ({'#':' دييز', b:' بيمول'}[n[1]] || '') : sol(n)})`;

/* ---------- drawings ---------- */
const FACE = `<path d="M-37 2C-44-46-14-58 4-55C34-56 46-28 38 6L30 -8H-30Z" fill="#2c1a14"/><path d="M-32-12C-32-34 32-34 32-12V8C32 34 14 44 0 44S-32 34-32 8Z" fill="#dda077"/><path d="M12-29C34-28 32-8 32 8C32 34 14 44 2 44C22 30 24-4 12-29Z" fill="#c9875d" opacity=".5"/><path d="M-36-8C-34-38-8-44 8-38C26-42 36-24 35-8C24-14 18-22 8-22C-8-20-22-20-36-8Z" fill="#2c1a14"/><g fill="none" stroke="#2c1a14" stroke-width="2.6"><circle cx="-13" cy="4" r="10" fill="#ffffff40"/><circle cx="13" cy="4" r="10" fill="#ffffff40"/><path d="M-3 3Q0 0 3 3M-19-12Q-13-16-7-12M7-12Q13-16 19-12"/><path d="M-11 23Q0 34 11 23" stroke="#8a3b2a" stroke-width="3" stroke-linecap="round"/></g><circle cx="-12" cy="4" r="3.2" fill="#2c1a14"/><circle cx="14" cy="4" r="3.2" fill="#2c1a14"/>`;
const face = () => `<svg class="face" viewBox="-52 -62 104 112" aria-hidden="true"><circle cx="0" cy="-4" r="51" fill="#ffd23e"/>${FACE}</svg>`;
const ACOUSTIC = (a, b) => `<path d="M0 0C-34-4-46 20-34 44C-28 56-50 66-52 92C-54 126-26 138 0 138S54 126 52 92C50 66 28 56 34 44C46 20 34-4 0 0Z" fill="${a}" stroke="${b}" stroke-width="4"/><path d="M-30 14C-38 28-26 44-32 54C-46 66-48 88-46 100C-40 60-10 30 10 6C-10 2-24 4-30 14Z" fill="#fff" opacity=".2"/><circle cy="62" r="15" fill="#2c1710"/><rect x="-16" y="100" width="32" height="7" rx="3" fill="#3a1d10"/><rect x="-6" y="-112" width="12" height="160" fill="#54301f"/><path d="M-9-112H9L12-146H-12Z" fill="#3a1d10"/><path d="M-3-140V102M0-140V102M3-140V102" stroke="#f1e9d6" stroke-width="1"/>`;
const scene = () => {
  const d = new Date(), h = (d.getHours() % 12 + d.getMinutes() / 60) * 30, m = d.getMinutes() * 6, night = d.getHours() < 6 || d.getHours() > 18;
  return `<svg class="scene" viewBox="0 0 520 460" role="img" aria-label="${T('A music classroom with a teacher playing guitar')}">
  <g transform="translate(20 24)"><rect width="150" height="150" rx="4" fill="#fff"/><rect x="9" y="9" width="132" height="132" fill="${night ? '#1c3157' : '#bfe6fb'}"/>${night ? '<circle cx="106" cy="42" r="15" fill="#fff3c4"/><circle cx="40" cy="36" r="2" fill="#fff"/><circle cx="64" cy="62" r="2" fill="#fff"/>' : '<circle cx="108" cy="40" r="17" fill="#ffd23e"/><path d="M22 66q8-16 22-9q12-13 24 3q14 0 12 12H20q-4-3 2-6z" fill="#fff"/>'}<path d="M9 118q36-30 70-8t62-14v45H9z" fill="${night ? '#14402f' : '#58a55c'}"/><path d="M75 9V141M9 75H141" stroke="#fff" stroke-width="7"/><rect x="-8" y="148" width="166" height="12" rx="2" fill="#e9e3d6"/></g>
  <g transform="translate(232 62)"><circle r="37" fill="#d92b2b"/><circle r="30" fill="#fff"/>${[0,1,2,3].map(i => `<path d="M0-27V-21" transform="rotate(${i*90})" stroke="#10233a" stroke-width="3"/>`).join('')}<path d="M0 3V-15" transform="rotate(${h})" stroke="#10233a" stroke-width="5" stroke-linecap="round"/><path d="M0 4V-23" transform="rotate(${m})" stroke="#10233a" stroke-width="3" stroke-linecap="round"/><circle r="3.5" fill="#d92b2b"/></g>
  <g transform="translate(454 172) scale(.92)">${ACOUSTIC('#c2483a','#5b1b14')}</g><g transform="translate(350 168) scale(.92)">${ACOUSTIC('#e3a44c','#6b3a17')}</g><rect x="318" y="26" width="172" height="9" rx="3" fill="#8a5730"/>
  <g transform="translate(26 352)"><rect width="112" height="84" rx="8" fill="#26313c"/><rect x="8" y="24" width="96" height="52" rx="4" fill="#485663"/><path d="M8 34H104M8 44H104M8 54H104M8 64H104" stroke="#26313c" stroke-width="2"/>${[20,36,52,68].map(x => `<circle cx="${x}" cy="13" r="5" fill="#e9e3d6"/>`).join('')}<circle cx="94" cy="13" r="4" fill="#ff5a4a"/></g>
  <ellipse cx="262" cy="444" rx="116" ry="13" fill="#00000030"/>
  <path d="M222 372L206 442M302 372L318 442M262 372V442" stroke="#6b4326" stroke-width="9" stroke-linecap="round"/><rect x="204" y="360" width="116" height="16" rx="8" fill="#8a5730"/>
  <path d="M236 352Q190 356 184 384L178 432" fill="none" stroke="#23364f" stroke-width="32" stroke-linecap="round"/><path d="M290 352Q330 360 330 386L334 432" fill="none" stroke="#1b2b40" stroke-width="32" stroke-linecap="round"/><path d="M160 438q4-14 32-12v16h-34zM318 426q28-2 34 14v4h-34z" fill="#fff" stroke="#10233a" stroke-width="2"/>
  <path d="M214 258Q262 236 312 258L320 364H206Z" fill="#1f6fb5"/><path d="M290 250Q312 254 312 258L320 364H286Z" fill="#175a97"/><rect x="250" y="226" width="26" height="30" fill="#c9875d"/><path d="M242 246L262 262L284 246L280 240H246Z" fill="#fff"/>
  <g transform="translate(262 196)">${FACE}</g>
  <path d="M310 268Q352 296 338 318" fill="none" stroke="#175a97" stroke-width="26" stroke-linecap="round"/>
  <g transform="translate(288 322) rotate(68) scale(.94)">${ACOUSTIC('#d98a3d','#5a2d12')}</g>
  <circle cx="352" cy="298" r="12" fill="#dda077"/><path d="M216 268Q178 304 196 322L232 338" fill="none" stroke="#1f6fb5" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/><circle cx="238" cy="342" r="12" fill="#dda077"/></svg>`;
};
const COLORS = ['#1f6fb5','#d92b2b','#1f6a52','#e07a1f','#7a3f9d','#0f7f8c','#1b3f73','#b8326b','#8a5730','#3b4a5a','#c49a12'];
const badge = (i, on) => `<svg class="badge" viewBox="-40 -40 80 80" aria-hidden="true"><path d="${Array.from({length:24}, (_, k) => { const r = k % 2 ? 31 : 38, a = k * Math.PI / 12; return `${k ? 'L' : 'M'}${(r*Math.sin(a)).toFixed(1)} ${(-r*Math.cos(a)).toFixed(1)}`; }).join('')}Z" fill="${on ? '#ffd23e' : 'var(--line)'}"/><circle r="26" fill="${on ? COLORS[i % 11] : 'var(--bg)'}"/><path d="M0-17L5-5.5L17.5-4.5L8 3.5L11 16L0 9.5L-11 16L-8 3.5L-17.5-4.5L-5-5.5Z" fill="${on ? '#fff' : 'var(--line)'}"/></svg>`;
const LEVELS = [[0,'New student'],[5,'Note reader'],[14,'Strummer'],[20,'Rhythm player'],[27,'Theory student'],[36,'Lead player'],[43,'Blues player'],[52,'Jazz student'],[62,'Graduate']];
const level = n => { let i = 0; LEVELS.forEach(([k], j) => { if (n >= k) i = j; }); return {name:LEVELS[i][1], next:LEVELS[i+1]?.[1], left:(LEVELS[i+1]?.[0] ?? n) - n}; };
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
globalThis.School = {LANGS, T, iso, setLang, guess, sol, both, get lang() { return cur; }, scene, face, badge, COLORS, level, CHEER, WHY, day, week, staff, glyph};
}
