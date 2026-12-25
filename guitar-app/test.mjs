// node test.mjs: checks the music in the course is right (chord spellings, bar lengths, quiz data).
import vm from 'node:vm'; import fs from 'node:fs'; import assert from 'node:assert';
for (const f of ['music.js','phrase.js','jam.js','library.js','lessons.js','guide.js','courses.js','oud.js','reading.js','first.js','texts.js','easy.js','jazz.js']) vm.runInThisContext(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), {filename: f});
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
const LS = ALL.flatMap(u => u.l), ids = new Set();
for (const id in GUIDE) if (!LS.some(l => l.id === id)) fail('guide without lesson ' + id);
for (const l of LS) { const g = GUIDE[l.id]; if (!g) { fail('no guide for ' + l.id); continue; } if (g[3].length !== l.s.length || g[2].length < 2) fail(`${l.id} guide has ${g[3].length} steps, lesson has ${l.s.length}`); for (const c of g[3]) if (c !== '-' && !l.w[c]) fail(l.id + ' guide points to missing item ' + c); }
for (const l of LS) {
  if (ids.has(l.id)) fail('duplicate id ' + l.id); ids.add(l.id);
  if (!l.x || l.q?.length !== 3 || l.q[1].length !== 3) fail(l.id + ' quiz');
  for (const w of l.w) try {
    if (w.k === 'chords') w.v.forEach(M.voicing);
    if (w.k === 'jam') { assert(Jam.JAMS[w.id], w.id); }
    if (w.k === 'tab') { const p = M.parseTab(w.src), n = w.beats || 4; let last = 0; for (const e of [...p.events, {bar:1, t:p.beats}]) if (e.bar) { if (Math.abs(e.t - last - n) > 1e-6) fail(`${l.id} "${w.name}" bar at beat ${last} has ${e.t - last} beats`); last = e.t; } }
  } catch (e) { fail(l.id + ': ' + e.message); }
}
// Every language must cover every lesson, glossary word and piece of interface text.
globalThis.LANG = {}; const src = ['app.js','easy.js','duo.js','look.js','jazz.js','school.js','studio.js','score.js','teacher.js','index.html'].map(f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n'), used = new Set();
for (const m of src.matchAll(/(?<![A-Za-z])T\('((?:[^'\\]|\\.)*)'/g)) used.add(m[1]); for (const m of src.matchAll(/data-t="([^"]*)"/g)) used.add(m[1]);
for (const m of src.matchAll(/\bg:'([A-Z][^']*)'/g)) used.add(m[1]);
for (const re of [/const CHEER = .*/, /const WHY = .*/, /const LEN = .*/, /const SIGN = .*/, /const FORM = .*/, /const FINGER = .*/, /const MASTERS = [^;]*;/]) for (const m of src.match(re)[0].matchAll(/'([^']{3,})'/g)) used.add(m[1]);
['Slow','Medium','Full speed','Easy','Folk','Blues','Funk','Bossa','Jazz','Drums','Bass','(bend up)','(hammer on)','(pull off)','(slide)','(vibrato)','Bass neck, frets {a} to {b}','Guitar neck, frets {a} to {b}','Hear the guitar','Hear the bass','Hear the piano'].forEach(x => used.add(x));
LS.forEach(l => l.w.forEach(w => { if (w.name) used.add(w.name); if (w.label) used.add(w.label); })); Object.values(Jam.JAMS).forEach(j => [j.n, j.g, j.tip].forEach(x => used.add(x)));
Object.values(Jam.FORMS).forEach(j => [j.n, j.g, j.tip].forEach(x => used.add(x)));
Object.values(M.SCALES).forEach(s => { used.add(s.n); used.add(s.use); }); Object.values(M.QUALITIES).forEach(q => used.add(q.n));
const ST = fs.readFileSync(new URL('studio.js', import.meta.url), 'utf8');
for (const re of [/const INST = .*/, /const STEPS = .*/, /const styles = .*/, /const WHY = .*/, /\[\['style'.*/, /\[\['both'.*/]) for (const m of ST.match(re)[0].matchAll(/'([A-Z][^']{3,})'/g)) used.add(m[1]);
for (const m of ST.matchAll(/head\('([^']+)', (?:inst\(\) === 'bass' \? '([^']+)' : )?'([^']+)'/g)) m.slice(1).filter(Boolean).forEach(x => used.add(x));
used.add(Jam.JAMS.mine.n); used.add(Jam.JAMS.mine.tip);
// K('…') marks text that is translated later through a variable, and T(a ? 'x' : 'y') holds two.
for (const m of src.matchAll(/(?<![A-Za-z])K\('((?:[^'\\]|\\.)*)'\)/g)) used.add(m[1]); for (const m of src.matchAll(/(?<![A-Za-z])T\([^'()]*(?:\([^()]*\)[^'()]*)?(?:'\w+' )?\? '([^']+)' : '([^']+)'/g)) { used.add(m[1]); used.add(m[2]); }
for (const m of src.match(/const IDEAS = .*/)[0].matchAll(/'([^']{3,})'/g)) used.add(m[1]); for (const q of Object.values(M.MAQAM)) { used.add(q.n); used.add(q.use); } for (const q of Object.values(M.IQA)) { used.add(q.n); used.add(q.use); } ['(tremolo)','Hear the oud','Oud neck','You are rushing. Wait for the click.','You are a little behind. Get ready before the click.','Say the count aloud and go again.'].forEach(x => used.add(x)); for (const j of new Set(Object.values(M.MAQAM).flatMap(q => (q.jins || []).flat().filter(x => typeof x === 'string')))) used.add(j);
// The oud and reading courses: known maqamat and rhythms, and bars that add up.
globalThis.School = {T: x => x}; vm.runInThisContext(fs.readFileSync(new URL('score.js', import.meta.url), 'utf8')); const { parse } = Score({});
for (const l of LS) for (const w of l.w) { if ((w.k === 'maqam' || w.k === 'taqsim') && !M.MAQAM[w.id]) fail(l.id + ' maqam'); if (w.k === 'iqa' && !M.IQA[w.id]) fail(l.id + ' iqa'); if (w.k === 'score' || w.k === 'clap') { const p = parse(w.src.replace(/(^|\s)x/g, '$1B4')), n = w.ts[0] * 4 / w.ts[1]; p.bars.forEach((b, i) => { if (Math.abs(b.len - n) > 1e-3) fail(`${l.id} "${w.name}" bar ${i + 1} has ${b.len} beats`); }); if (w.order && Math.max(...w.order) >= p.bars.length) fail(l.id + ' order'); } }
// The library: every lick fills its bars and can be played on guitar and bass in every key; every song has a chord for each bar.
const bars = (src, n, tag) => src.split(' | ').map(b => { const t = Phrase.total(Phrase.parse(b)); if (Math.abs(t - n) > 1e-6) fail(`${tag}: a bar has ${t} beats`); }).length;
for (const id in Jam.JAMS) if (!Library.STYLES[id]) fail('no licks for ' + id);
for (const [id, [rec, ...licks]] of Object.entries(Library.STYLES)) { if (!Jam.JAMS[id] || rec.length !== 2 || licks.length !== 3) fail('style ' + id); for (const l of licks) { bars(l, 4, id); for (let k = 0; k < 12; k++) for (const i of ['guitar','bass']) try { M.parseTab(Phrase.toTab(Phrase.fit(Phrase.shift(Phrase.parse(l), k), i), i)); } catch (e) { fail(`${id}: ${e.message}`); } } }
for (const s of Library.SONGS) { const n = bars(s.mel, s.beats, s.n); if (n !== s.ch.split(' ').length || (s.l && bars(s.l, s.beats, s.n) !== n)) fail(s.n + ' bars'); }
// The jazz studio: bars add up, the first note of most beats belongs to the chord, every shape and line can be played in every key.
{ const J = JazzData, at = (cs, t) => cs.findLast(c => c.t <= t + 1e-6), up = (n, k) => { const c = M.parseChord(n); return M.move(c.root, 'C', k) + c.q; };
  for (const [n, ch, m, need] of [...J.LICK.map(x => [x[1], x[2], x[3], .5]), ...J.SOLO.map(x => [x.n, x.ch, x.m, .7])]) {
    if (bars(m, 4, n) !== ch.split(' ').length) fail(n + ': chords and bars differ'); const cs = J.chordsAt(ch), ns = Phrase.parse(m); let ok = 0, all = 0;
    for (const x of ns) if (x.ms.length && x.t % 1 === 0) { const c = M.parseChord(at(cs, x.t).name), i = M.mod(x.ms[0] - c.p); all++; if (M.QUALITIES[c.q].i.includes(i) || i === 2 && !/b9|#9/.test(c.q)) ok++; }
    if (ok / all < need) console.log('note:', n, `only ${ok} of ${all} beats on chord notes`);
    for (const k of M.ROOTS) for (const i of ['guitar','bass']) { const by = M.pc(k); M.parseTab(Phrase.toTab(Phrase.fit(Phrase.shift(ns, by > 6 ? by - 12 : by), i), i)); cs.forEach(c => M.parseChord(up(c.name, k))); }
  }
  for (const x of [...J.SHELL, ...J.SOLO]) { if (!Jam.JAMS[x.jam]) fail('no track ' + x.jam); for (const k of M.ROOTS) for (const st of ['shell','guide','colour','full']) { const cs = J.chordsAt(x.ch).map(c => ({...c, name: up(c.name, k)})), g = Phrase.grips(cs, st); g.forEach((v, i) => { const c = M.parseChord(cs[i].name), pcs = M.midis(v.frets).filter(m => m != null).map(M.mod), third = M.mod(c.p + M.QUALITIES[c.q].i[1]); if (!pcs.includes(third)) fail(`${cs[i].name} ${st} lacks its third`); if (st === 'guide' && pcs.length !== 2) fail(`${cs[i].name} guide has ${pcs.length} notes`); const fr = v.frets.filter(Boolean); if (Math.max(...fr) - Math.min(...fr) > 4 || Math.max(...fr) > 16) fail(`${cs[i].name} ${st} ${v.frets}`); v.frets.forEach((f, s) => { if ((f == null) !== (v.fingers[s] === 'x')) fail(`${cs[i].name} ${st} fingers`); }); }); } }
  for (const k of J.TRACKS) if (!Jam.JAMS[k]) fail('track ' + k); for (const x of Object.values(J.GROUP)) if (!Jam.JAMS[x[1]]) fail('group track');
  for (const id in Jam.FORMS) for (const key of M.ROOTS) { const j = Jam.JAMS[id], c = Jam.chart(id, key); c.chords.forEach(x => assert(Jam.compGrip(x.name), x.name)); Jam.build(id, key, {}, () => {}); for (const inst of ['guitar','bass','piano']) { const s = Phrase.solo({chords: c.chords, beats: c.beats, scale: j.scale[1], root: key, feel: j.feel, seed: 1, inst}); if (Math.abs(Phrase.total(s) - c.beats) > 1e-6) fail('solo length ' + id); if (inst !== 'piano') Phrase.toTab(s, inst); } }
  for (const [n, f, t, w] of [['F#','C','G','C#'],['Eb','C','G','Bb'],['Dbm7'.slice(0, 2),'C','D','Eb'],['Bb','C','F','Eb'],['C#','C','A','A#']]) if (M.move(n, f, t) !== w) fail(`move ${n} ${f} ${t} gives ${M.move(n, f, t)}`); }
for (const l of LS) for (const w of l.w) { if (w.k === 'keys') { const a = w.r && bars(w.r, w.beats || 4, l.id), b = w.l && bars(w.l, w.beats || 4, l.id); if (a && b && a !== b) fail(l.id + ' hands differ'); } if (w.k === 'cards') w.v.forEach(v => Phrase.hands(v, w.style)); }
for (const id in Jam.JAMS) for (const key of M.ROOTS) for (const inst of ['guitar','bass','piano']) { const c = Jam.chart(id, key), j = Jam.JAMS[id], s = Phrase.solo({chords: c.chords, beats: c.beats, scale: j.scale[1], root: key, feel: j.feel, seed: 1, inst}); if (Math.abs(Phrase.total(s) - c.beats) > 1e-6) fail('solo length ' + id); if (inst !== 'piano') Phrase.toTab(s, inst); }
for (const [inst, l] of [['guitar', EasyMusic.TUNES], ['piano', EasyMusic.TUNES], ['bass', EasyMusic.BASS], ['oud', EasyMusic.OUD]]) for (const x of l) { const ns = Phrase.parse(x.s), n = x.s.split('|').length; if (Math.abs(Phrase.total(ns) - n * 4) > 1e-6 || x.ch && x.ch.split(' ').length !== n) fail(`loop ${x.id} length`); x.s.split('|').forEach((b, i) => { if (Math.abs(Phrase.total(Phrase.parse(b)) - 4) > 1e-6) fail(`loop ${x.id} bar ${i + 1}`); }); if (x.iqa && !M.IQA[x.iqa] || x.feel && !Jam.DRUM[x.feel]) fail(`loop ${x.id} rhythm`); if (inst !== 'piano') { const t = inst !== 'guitar' || x.lv < 2 ? EasyMusic.easyTab(ns, inst) : Phrase.toTab(Phrase.fit(ns, inst), inst, 4); const f = Math.max(...M.parseTab(t).events.flatMap(e => e.notes?.map(k => k.f) || [0])); if (x.lv < 2 && f > 5) fail(`loop ${x.id} too high on ${inst}: ${f}`); } }
for (const r of EasyMusic.ROUNDS) { if (!Jam.DRUM[r[2]]) fail('round ' + r[1]); r[4].forEach(M.voicing); }
const slots = s => (s.match(/\{\w+\}/g) || []).sort().join();
for (const code of ['ar','fr']) {
  vm.runInThisContext(fs.readFileSync(new URL(`lang-${code}.js`, import.meta.url), 'utf8')); const D = LANG[code];
  Object.assign(D.ui, EXTRA_TEXT.UI[code]);
  for (const k of used) if (!D.ui[k]) fail(`${code} lacks "${k}"`); else if (slots(k) !== slots(D.ui[k])) fail(`${code} placeholders in "${k}"`);
  for (const k in D.ui) if (!used.has(k)) fail(`${code} has unused "${k}"`);
  for (const [id, x] of Object.entries(EXTRA_TEXT.TXT[code])) if (x.length === 2) D.units[id] = x; else { D.lessons[id] = x.slice(0, 5); D.guide[id] = x.slice(5); }
  if (D.words.length !== WORDS.length || D.words.some(w => !w[0] || !w[1])) fail(code + ' glossary'); for (const u of ALL) if (D.units[u.id]?.length !== 2) fail(`${code} unit ${u.id}`);
  for (const l of LS) { const d = D.lessons[l.id], g = D.guide[l.id]; if (!d || d[2].length !== l.s.length || !d[3] || d[4][1].length !== 3 || new Set(d[4][1]).size !== 3) fail(`${code} lesson ${l.id}`); if (!g || g[2].length !== GUIDE[l.id][2].length || !g[0] || !g[1]) fail(`${code} guide ${l.id}`);
    // Chord names in each step must survive translation.
    l.s.forEach((s, i) => { const ch = x => [...new Set(x.match(/\b[A-G](?:#|b)?(?:maj7|m7b5|m7|m|dim|7b9|13b9|7)(?![a-z0-9])/g) || [])].sort().join(); if (ch(s) !== ch(d[2][i])) fail(`${code} ${l.id} step ${i + 1} chords: ${ch(s)} / ${ch(d[2][i])}`);}); }
}
for (const id in Jam.JAMS) for (const k of M.ROOTS) { const c = Jam.chart(id, k); c.chords.forEach(x => assert(Jam.compGrip(x.name), x.name)); Jam.build(id, k, {}, () => {}); }
for (const [k, us] of Object.entries(COURSES)) { const lv = us.map(u => u.lv); if ([0,1,2,3,4].some(n => !lv.includes(n)) || lv.some((x, j) => j && x < lv[j - 1])) { bad++; console.log('FAIL levels of', k, lv.join()); } }   // five levels, never mixed
console.log(`${LS.length} lessons, ${Object.keys(Library.STYLES).length} styles, ${Library.SONGS.length} songs, ${names.length} chords, ${used.size} interface texts in 3 languages, ${bad} problems`); process.exit(bad ? 1 : 0);
