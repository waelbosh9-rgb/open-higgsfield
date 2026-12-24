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
for (const id in Jam.JAMS) for (const k of M.ROOTS) { const c = Jam.chart(id, k); c.chords.forEach(x => assert(Jam.compGrip(x.name), x.name)); Jam.build(id, k, {}, () => {}); }
console.log(`${LESSONS.length} lessons, ${names.length} chords, ${bad} problems`); process.exit(bad ? 1 : 0);
