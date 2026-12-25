// node test.mjs: checks the music in the course is right (chord spellings, bar lengths, quiz data).
import vm from 'node:vm'; import fs from 'node:fs'; import assert from 'node:assert';
for (const f of ['music.js','jam.js','lessons.js','guide.js']) vm.runInThisContext(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), {filename: f});
const M = Music; let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
const names = [...Object.keys(M.OPEN), ...M.ROOTS.flatMap(r => Object.keys(M.QUALITIES).map(q => r + q))];
for (const n of names) {
  const vs = M.voicings(n), c = M.parseChord(n), want = M.QUALITIES[c.q].i.map(i => M.mod(c.p + i));
  if (!vs.length) fail(n + ' has no voicing');
  for (const v of vs) {
    const got = new Set(M.midis(v.frets).filter(x => x != null).map(M.mod)), tag = `${n}@${v.form} ${v.frets}`;
    for (const g of got) if (!want.includes(g)) fail(`${tag} wrong note ${M.noteName(g)}`);
    want.forEach((w, i) => { if (!got.has(w) && !(M.QUALITIES[c.q].i[i] === 7 && c.q !== '5')) fail(`${tag} lacks ${M.noteName(w)}`); });
    const low = v.frets.findIndex(f => f != null); if (M.mod(M.TUNE[low] + v.frets[low]) !== c.p) fail(tag + ' bass is not the root');
    const fr = v.frets.filter(f => f); if (Math.max(...fr) - Math.min(...fr) > 4) fail(tag + ' stretch');
    v.frets.forEach((f, s) => { const g = v.fingers[s]; if ((f === null) !== (g === 'x')) fail(tag + ' x mismatch ' + v.fingers); if ((f === 0) !== (g === '0')) fail(tag + ' open/finger mismatch ' + v.fingers); });
    const by = {}; v.frets.forEach((f, s) => { const g = v.fingers[s]; if (f) { if (by[g] && by[g] !== f) fail(`${tag} finger ${g} on two frets`); by[g] = f; } });
    const o = Object.entries(by).sort((a, b) => a[0] - b[0]); for (let i = 1; i < o.length; i++) if (o[i][1] < o[i-1][1]) fail(`${tag} fingers out of order ${v.fingers}`);
  }
}
for (const [a, i, n] of [['A',6,'Eb'],['A',4,'C#'],['E',4,'G#'],['G',3,'Bb'],['F',5,'Bb']]) if (M.spell(a, i) !== n) fail(`${a}+${i} is ${n}`);
const ids = new Set();
for (const id in GUIDE) if (!LESSONS.some(l => l.id === id)) fail('guide without lesson ' + id);
for (const l of LESSONS) { const g = GUIDE[l.id]; if (!g) { fail('no guide for ' + l.id); continue; } if (g[3].length !== l.s.length || g[2].length < 2) fail(`${l.id} guide has ${g[3].length} steps, lesson has ${l.s.length}`); for (const c of g[3]) if (c !== '-' && !l.w[c]) fail(l.id + ' guide points to missing item ' + c); }
for (const l of LESSONS) {
  if (ids.has(l.id)) fail('duplicate id ' + l.id); ids.add(l.id);
  if (!l.x || l.q?.length !== 3 || l.q[1].length !== 3) fail(l.id + ' quiz');
  for (const w of l.w) try {
    if (w.k === 'chords') w.v.forEach(M.voicing);
    if (w.k === 'jam') { assert(Jam.JAMS[w.id], w.id); }
    if (w.k === 'tab') { const p = M.parseTab(w.src), n = w.beats || 4; let last = 0; for (const e of [...p.events, {bar:1, t:p.beats}]) if (e.bar) { if (Math.abs(e.t - last - n) > 1e-6) fail(`${l.id} "${w.name}" bar at beat ${last} has ${e.t - last} beats`); last = e.t; } }
  } catch (e) { fail(l.id + ': ' + e.message); }
}
// Every language must cover every lesson, glossary word and piece of interface text.
globalThis.LANG = {}; const src = ['app.js','school.js','index.html'].map(f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n'), used = new Set();
for (const m of src.matchAll(/(?<![A-Za-z])T\('((?:[^'\\]|\\.)*)'/g)) used.add(m[1]); for (const m of src.matchAll(/data-t="([^"]*)"/g)) used.add(m[1]);
for (const m of src.matchAll(/\bg:'([A-Z][^']*)'/g)) used.add(m[1]);
for (const re of [/const LEVELS = .*/, /const CHEER = .*/, /const WHY = .*/, /const LEN = .*/, /const SIGN = .*/, /const FORM = .*/, /const FINGER = .*/, /const MASTERS = .*/]) for (const m of src.match(re)[0].matchAll(/'([^']{3,})'/g)) used.add(m[1]);
['Slow','Medium','Full speed','Easy','Folk','Blues','Funk','Bossa','Jazz','Drums','Bass','(bend up)','(hammer on)','(pull off)','(slide)','(vibrato)'].forEach(x => used.add(x));
LESSONS.forEach(l => l.w.forEach(w => { if (w.name) used.add(w.name); if (w.label) used.add(w.label); })); Object.values(Jam.JAMS).forEach(j => [j.n, j.g, j.tip].forEach(x => used.add(x)));
Object.values(M.SCALES).forEach(s => { used.add(s.n); used.add(s.use); }); Object.values(M.QUALITIES).forEach(q => used.add(q.n));
const slots = s => (s.match(/\{\w+\}/g) || []).sort().join();
for (const code of ['ar','fr']) {
  vm.runInThisContext(fs.readFileSync(new URL(`lang-${code}.js`, import.meta.url), 'utf8')); const D = LANG[code];
  for (const k of used) if (!D.ui[k]) fail(`${code} lacks "${k}"`); else if (slots(k) !== slots(D.ui[k])) fail(`${code} placeholders in "${k}"`);
  for (const k in D.ui) if (!used.has(k)) fail(`${code} has unused "${k}"`);
  if (D.words.length !== WORDS.length || D.words.some(w => !w[0] || !w[1])) fail(code + ' glossary'); for (const u of COURSE) if (D.units[u.id]?.length !== 2) fail(`${code} unit ${u.id}`);
  for (const l of LESSONS) { const d = D.lessons[l.id], g = D.guide[l.id]; if (!d || d[2].length !== l.s.length || !d[3] || d[4][1].length !== 3 || new Set(d[4][1]).size !== 3) fail(`${code} lesson ${l.id}`); if (!g || g[2].length !== GUIDE[l.id][2].length || !g[0] || !g[1]) fail(`${code} guide ${l.id}`);
    // Chord names in each step must survive translation.
    l.s.forEach((s, i) => { const ch = x => [...new Set(x.match(/\b[A-G](?:#|b)?(?:maj7|m7b5|m7|m|dim|7b9|13b9|7)(?![a-z0-9])/g) || [])].sort().join(); if (ch(s) !== ch(d[2][i])) fail(`${code} ${l.id} step ${i + 1} chords: ${ch(s)} / ${ch(d[2][i])}`);}); }
}
for (const id in Jam.JAMS) for (const k of M.ROOTS) { const c = Jam.chart(id, k); c.chords.forEach(x => assert(Jam.compGrip(x.name), x.name)); Jam.build(id, k, {}, () => {}); }
console.log(`${LESSONS.length} lessons, ${names.length} chords, ${used.size} interface texts in 3 languages, ${bad} problems`); process.exit(bad ? 1 : 0);
