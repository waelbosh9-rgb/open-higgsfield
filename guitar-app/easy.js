// For people who have never played: chords in four separate pictures, music in plain words, and ready loops to play along with.
{
const K = x => x;
/* Ready loops, written for this school. lv: from which level. A tune for guitar and piano, one for bass, one for oud.
   ch: one chord for each bar, or two with a comma. feel: the rhythm section (jam.js). iqa: the drum rhythm (music.js). */
const TUNES = [
  {id:'t1', lv:0, g:K('First steps'), n:K('Two notes'), d:K('Only E and G, slowly, with a band.'), feel:'rock', bpm:66, ch:'Em Em C Em', s:'E4*1 E4*1 G4*2 | E4*1 E4*1 G4*2 | G4*1 G4*1 E4*2 | G4*1 E4*1 E4*2'},
  {id:'t2', lv:0, g:K('First steps'), n:K('Three-note walk'), d:K('Three neighbours, up and down.'), feel:'folk', bpm:70, ch:'C C G7 C', s:'E4*1 F4*1 G4*2 | G4*1 F4*1 E4*2 | D4*1 F4*1 E4*1 D4*1 | E4*4'},
  {id:'t3', lv:0, g:K('First steps'), n:K('Sunny morning'), d:K('A small song you can hum.'), feel:'folk', bpm:76, ch:'C Am Dm C', s:'C4*1 E4*1 G4*2 | A4*1 G4*1 E4*2 | D4*1 E4*1 F4*1 D4*1 | C4*4'},
  {id:'t4', lv:0, g:K('First steps'), n:K('Quiet evening'), d:K('Long notes. Let every one sing.'), feel:'ballad', bpm:60, ch:'C Am Dm G', s:'E4*2 D4*2 | C4*3 r*1 | F4*2 E4*2 | D4*4'},
  {id:'t5', lv:1, g:K('Feel the groove'), n:K('Easy rock riff'), d:K('Play, then leave a hole. The hole is the groove.'), feel:'rock', bpm:84, ch:'Am Am G Am', s:'A3*1 C4 D4 r*1 D4 C4 | A3*1 C4 D4 E4*2 | G3*1 B3 D4 r*1 D4 B3 | A3*1 C4 D4 A3*2'},
  {id:'t6', lv:1, g:K('Feel the groove'), n:K('Sing-along'), d:K('Short, short, long. Everybody knows this feeling.'), feel:'rock', bpm:90, ch:'C G Am G', s:'G4 G4 E4*1 G4*1 A4*1 | G4*1 E4*1 D4*2 | C4 C4 E4*1 G4*1 A4*1 | G4*4'},
  {id:'t7', lv:1, g:K('Feel the groove'), n:K('Reggae sun'), d:K('Rest on one, play after it.'), feel:'reggae', bpm:74, ch:'Am Dm Am Em', s:'r*1 A4 A4 r*1 G4 E4 | r*1 D4 D4 F4*2 | r*1 A4 A4 r*1 G4 A4 | G4*1 E4*1 B3*2'},
  {id:'t8', lv:1, g:K('Blues and jazz'), n:K('Blues answer'), d:K('One bar asks, the next one answers.'), feel:'shuffle', bpm:84, sw:1, ch:'A7 D7 A7 E7', s:'A3 C4 D4 Eb4 E4*2 | r*2 F#4 E4 D4 C4 | A3*1 C4 A3 r*2 | E4*1 D4*1 B3*2'},
  {id:'t9', lv:2, g:K('Blues and jazz'), n:K('First swing'), d:K('Long, short, long, short. Lazy and light.'), feel:'swing', bpm:96, sw:1, ch:'Cmaj7 Am7 Dm7 G7', s:'E4*1 G4*1 r*1 A4 G4 | E4*1 D4*1 C4*2 | D4 F4 A4*1 r*1 G4 F4 | E4*1 D4*1 r*2'},
  {id:'t10', lv:2, g:K('Blues and jazz'), n:K('Bossa beach'), d:K('Soft and even, like small waves.'), feel:'bossa', bpm:104, ch:'Am7 Am7 Dm7 G7', s:'E4*1.5 D4 E4*1 G4*1 | E4*3 r*1 | D4*1.5 C4 D4*1 F4*1 | D4*3 r*1'},
  {id:'t11', lv:2, g:K('Blues and jazz'), n:K('Going home (ii–V–I)'), d:K('The most famous road in jazz.'), feel:'swing', bpm:100, sw:1, ch:'Dm7,G7 Cmaj7 Dm7,G7 Cmaj7', s:'D4 F4 A4 C5 B4*1 G4*1 | E4*2 r*2 | F4 A4 C5 A4 B4 G4 F4 D4 | E4*3 r*1'},
  {id:'t12', lv:2, g:K('Feel the groove'), n:K('Funky steps'), d:K('Short notes. Keep them dry.'), feel:'funk', bpm:88, ch:'Em7 Em7 Em7 A7', s:'E4 E4 r*1 G4 A4 r*1 | E4 E4 r*1 D4 E4 r*1 | E4 E4 r*1 G4 A4 r*1 | B4 A4 G4 E4 r*2'}
], BASS = [
  {id:'b1', lv:0, g:K('First steps'), n:K('One note, steady'), d:K('Four even notes in a bar. You are the heart of the band.'), feel:'rock', bpm:68, ch:'Em Em Am Am', s:'E1*1 E1*1 E1*1 E1*1 | E1*1 E1*1 E1*1 E1*1 | A1*1 A1*1 A1*1 A1*1 | A1*1 A1*1 A1*1 A1*1'},
  {id:'b2', lv:0, g:K('First steps'), n:K('Three open strings'), d:K('Only open strings. Listen how the chord changes with you.'), feel:'folk', bpm:72, ch:'Em Am Dm Em', s:'E1*2 E1*2 | A1*2 A1*2 | D2*2 D2*2 | E1*4'},
  {id:'b3', lv:0, g:K('First steps'), n:K('A note and its friend'), d:K('The first note of the chord, then the fifth.'), feel:'folk', bpm:76, ch:'Am Dm Am Em', s:'A1*2 E2*2 | D2*2 A2*2 | A1*2 E2*2 | E1*2 B1*2'},
  {id:'b4', lv:0, g:K('First steps'), n:K('Slow and warm'), d:K('One long note, one short step.'), feel:'ballad', bpm:60, ch:'C Am Dm G7', s:'C2*3 E2*1 | A1*3 C2*1 | D2*3 F2*1 | G1*3 B1*1'},
  {id:'b5', lv:1, g:K('Feel the groove'), n:K('Rock engine'), d:K('Eight even notes. Do not hurry.'), feel:'rock', bpm:84, ch:'Am Em Am Em', s:'A1 A1 A1 A1 A1 A1 C2 D2 | E2 E2 E2 E2 E2 E2 D2 B1 | A1 A1 A1 A1 A1 A1 C2 D2 | E2 E2 D2 B1 E1*2'},
  {id:'b6', lv:1, g:K('Feel the groove'), n:K('Reggae sun'), d:K('Rest on one, play after it.'), feel:'reggae', bpm:74, ch:'Am Dm Am Dm', s:'r A1 A1*1 r*1 C2 E2 | r D2 D2*1 r*1 F2 D2 | r A1 A1*1 r*1 C2 E2 | r D2 D2*1 r*1 F2 D2'},
  {id:'b7', lv:1, g:K('Blues and jazz'), n:K('Blues walk'), d:K('One note on every beat, up and down the chord.'), feel:'swing', bpm:92, sw:1, ch:'C7 F7 C7 G7', s:'C2*1 E2*1 G2*1 A2*1 | F2*1 A2*1 C3*1 A2*1 | C2*1 E2*1 G2*1 A2*1 | G2*1 F2*1 D2*1 B1*1'},
  {id:'b8', lv:2, g:K('Feel the groove'), n:K('Funky steps'), d:K('Short notes. Keep them dry.'), feel:'funk', bpm:86, ch:'Em7 Em7', s:'E1 r E1 r D2 E2 r*1 | E1 r E1 G1 A1 G1 E1*1'},
  {id:'b9', lv:2, g:K('Blues and jazz'), n:K('Bossa beach'), d:K('Soft and even, like small waves.'), feel:'bossa', bpm:104, ch:'Am7 D7 Am7 D7', s:'A1*1.5 E2 E2*1.5 A1 | D2*1.5 A2 A2*1.5 D2 | A1*1.5 E2 E2*1.5 A1 | D2*1.5 A2 A2*1.5 D2'}
], OUD = [
  {id:'o1', lv:0, g:K('First steps'), n:K('Two strings talk'), d:K('Only open strings, with the drum.'), iqa:'wahda', bpm:66, s:'D3*1 D3*1 G3*2 | G3*1 G3*1 D3*2 | D3*1 G3*1 D3*1 G3*1 | D3*4'},
  {id:'o2', lv:0, g:K('First steps'), n:K('Nahawand, first walk'), d:K('Soft and a little sad.'), iqa:'wahda', bpm:70, s:'C3*1 D3*1 Eb3*2 | F3*1 Eb3*1 D3*2 | Eb3*1 D3*1 C3*1 D3*1 | C3*4'},
  {id:'o3', lv:0, g:K('First steps'), n:K('Long risha'), d:K('Fast, tiny strokes make one long note.'), iqa:'maqsum', bpm:60, s:'D3*2= G3*2= | A3*4= | G3*2= F3*2= | D3*4='},
  {id:'o4', lv:1, g:K('Feel the groove'), n:K('The door of Hijaz'), d:K('The step between E flat and F sharp gives it its colour.'), iqa:'maqsum', bpm:78, s:'D3*1 Eb3*1 F#3*2 | G3*1 F#3*1 Eb3*2 | F#3*1 Eb3*1 D3*1 Eb3*1 | D3*4'},
  {id:'o5', lv:1, g:K('Feel the groove'), n:K('Proud Rast'), d:K('Bright and calm. E half flat gives it its colour.'), iqa:'baladi', bpm:80, s:'C3*1 D3 Eh3 F3*1 G3*1 | F3 Eh3 D3 Eh3 C3*2 | G3*1 F3 Eh3 D3*1 Eh3*1 | C3*4'},
  {id:'o6', lv:1, g:K('Feel the groove'), n:K('Evening Bayati'), d:K('Warm, like a song at a wedding.'), iqa:'baladi', bpm:80, s:'D3*1 Eh3 F3 G3*2 | F3 Eh3 F3 G3 Eh3*1 D3*1 | G3*1 F3*1 Eh3*2 | D3*4'},
  {id:'o7', lv:2, g:K('Feel the groove'), n:K('Saidi dance'), d:K('From Upper Egypt. Two strong dums in the middle.'), iqa:'saidi', bpm:98, s:'G3 G3 F3 G3 A3*1 G3*1 | F3 G3 F3 Eh3 D3*2 | G3 G3 F3 G3 A3*1 G3*1 | F3 Eh3 D3 Eh3 D3*2'},
  {id:'o8', lv:2, g:K('Feel the groove'), n:K('Soft Kurd'), d:K('Simple and deep. Sing it first.'), iqa:'wahda', bpm:66, s:'D3*1.5 Eb3 F3*1 G3*1 | A3*2 G3*1 F3*1 | Eb3*1 F3*1 Eb3*1 D3*1 | D3*4'}
];
// Chords that go round. Change every four beats.
const ROUNDS = [
  [0, K('Two easy chords'), 'folk', 60, ['Em','Am']], [0, K('Campfire'), 'folk', 66, ['G','C','G','D']], [0, K('Happy walk'), 'rock', 70, ['D','A','G','D']],
  [1, K('Song for everyone'), 'rock', 78, ['C','G','Am','F']], [1, K('Rainy day'), 'ballad', 62, ['Am','F','C','G']], [1, K('Blues'), 'shuffle', 84, ['A7','D7','A7','E7']], [1, K('Reggae'), 'reggae', 74, ['Am','Dm','Am','E']],
  [2, K('Spanish night'), 'flam', 90, ['Am','G','F','E']], [2, K('Latin party'), 'salsa', 96, ['Am','Dm','E7','Am']], [2, K('Soul'), 'soul', 80, ['Cmaj7','Am7','Dm7','G7']], [2, K('Bossa'), 'bossa', 108, ['Am7','D7','Gmaj7','Cmaj7']], [2, K('Jazz'), 'swing', 100, ['Dm7','G7','Cmaj7','Cmaj7']], [3, K('Church'), 'gospel', 72, ['C','E7','Am','F']], [3, K('Funk'), 'funk', 92, ['Em7','A7','Em7','A7']]
];
const SWING = ['shuffle','swing','gospel','ballad'];
const chart = (src, per = 4) => { const out = []; src.split(' ').forEach((b, i) => { const c = b.split(','); c.forEach((name, k) => out.push({name, t: i * per + k * per / c.length, len: per / c.length})); }); return out; };
const listFor = inst => inst === 'oud' ? OUD : inst === 'bass' ? BASS : TUNES;

/* ---------- music in plain words ---------- */
const WORDS = [
  {t:K('A note is one sound'), p:K('Every sound has a name: C, D, E, F, G, A, B. After B it starts again with C. Only seven names. You can learn them today.'), a:'C D E F G A B C5'},
  {t:K('High and low'), p:K('A small bird sings high. A lion speaks low. On your instrument it is the same: thin strings and right keys are high, thick strings and left keys are low.'), a:'low'},
  {t:K('The beat'), p:K('Tap your foot slowly: one, two, three, four. This steady step is the beat. All music walks on it.'), a:'beat'},
  {t:K('Long and short'), p:K('Some notes last one step, some last two, some last four. Long and short together make the rhythm.'), a:'long'},
  {t:K('The bar'), p:K('We count steps in small boxes, most often four in a box. One box is called a bar. The first step of each box is a little stronger.'), a:'bar'},
  {t:K('A melody'), p:K('Notes one after the other, like words in a sentence. If you can hum it, it is a melody. This one was written by Beethoven.'), a:'ode'},
  {t:K('A chord'), p:K('Several notes at the same time. One chord sounds happy, another one sounds sad. Listen to C, then to A minor. Which one is sad?'), a:'chord', no:'oud'},
  {t:K('A loop'), p:K('A short piece that goes round and round. This is the secret of all musicians: ten slow rounds teach your hands more than one fast one.'), a:'loop'},
  {t:K('Wrong notes are normal'), p:K('Every musician plays wrong notes every day. Stop, smile, and play it slower. Slow is how you become fast.')},
  {t:K('Five minutes a day'), p:K('Five minutes every day are better than two hours on Sunday. Stop while it is still fun. Tomorrow you will want to come back.')}
];

// The easiest place for each note: the thinnest string that has it, close to the nut.
const easyTab = (ns, inst) => { const tn = {guitar: Music.TUNE, bass: [null, null, 28, 33, 38, 43], oud: [36, 41, 45, 50, 55, 60]}[inst], out = []; let bar = 0; for (const n of ns) { const b = Math.floor(n.t / 4 + 1e-6); if (b > bar) { out.push('|'); bar = b; } out.push((n.ms.length ? n.ms.map(m => { const s = tn.findLastIndex(o => o != null && o <= m); return `${6 - s}:${m - tn[s]}${n.tech}`; }).join('+') : 'r') + '*' + +n.dur.toFixed(4)); } return out.join(' '); };

globalThis.EasyMusic = {easyTab, TUNES, BASS, OUD, ROUNDS, WORDS, chart, listFor};
globalThis.Easy = A => {
const M = Music, P = Phrase, {T, both} = School, {S, $, $$, view, esc, opts, halt, own, save, nn, chordBox, neck, pluck, tuning, where, isPiano, isOud, rank, shut, St, Sc, Lk, teacher, FINGER, FORM, boxBtn, NAME, pieces} = A;
const once = (events, bpm, need = []) => { own(() => {}); Sound.start({events, beats: Math.max(...events.map(e => e.t)) + 2, bpm, loop: false, need}); };

/* ---------- one chord, four pictures ---------- */
const FIRST = {guitar:['Em','Am','E','A','D','G','C','Dm'], bass:['E','A','D','G','C','Em','Am','Dm'], piano:['C','G','F','Am','Dm','Em','D','A']};
const ORDER = ['','m','5','7','maj7','m7','m7b5','dim7','6','m6','6/9','9','m9','maj9','13','7b9','7#9','7#5#9','sus2','sus4','add9','aug'];
const chords = () => {
  const inst = S.inst, name = () => S.chord.root + S.chord.q;
  view.innerHTML = `<section class="band sky"><h1>${T('Chords, made easy')}</h1><p class="lead">${T('A chord is a few notes that sound together. Choose one. You see it in four pictures, each one alone. Use the picture you like best.')}</p><h3 style="margin-top:18px">${T('Start with these')}</h3><div class="pick big2" id="first">${FIRST[inst].map(c => `<button data-c="${c}" dir="ltr">${c}</button>`).join('')}</div></section>
    <section class="band"><div class="row chd"><h2 id="cn" tabindex="-1"></h2><button class="go" id="all">${T('Hear it')}</button><button id="one">${T('One note at a time')}</button></div><p id="ci" class="lead"></p><div class="secs" id="four"></div></section>
    <section class="band pale big" id="res"><details${rank() > 1 ? ' open' : ''}><summary>${T('Every chord')}</summary><p style="margin:10px 0 20px">${T('Choose a root and a type. Tap a box to hear it.')}</p><div class="stack"><div class="pick" id="roots" role="group" aria-label="${T('Root')}"></div><div class="pick" id="quals" role="group" aria-label="${T('Chord type')}"></div></div><div id="more" style="margin-top:22px"></div></details></section>`;
  let ms = [];
  const go = () => {
    const c = S.chord, q = M.QUALITIES[c.q], N = q.i.map(i => M.spell(c.root, i, /#|aug/.test(c.q))), sound = {'':T('It sounds happy and open.'), m:T('It sounds soft and a little sad.'), 7:T('It sounds restless. It wants to move on.'), maj7:T('It sounds warm and dreamy.'), m7:T('It sounds soft and calm.')}[c.q] || '';
    $$('#first [data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === name()));
    $('#cn').innerHTML = `<bdi dir="ltr">${name()}</bdi>`; $('#ci').textContent = `${T(q.n)}. ${sound} ${T('Its notes')}: ${N.map(both).join(' · ')}`;
    const box = (i, t, p, h) => `<section class="sec"><h3><i>${i}</i>${t}</h3><p>${p}</p><div class="pic" id="p${i}">${h}</div></section>`, f = $('#four');
    if (inst === 'guitar') {
      const v = M.voicing(name()), fs = [...new Set(v.frets.map((x, s) => x ? v.fingers[s] : 0))].filter(x => +x).sort(), off = v.frets.map((x, s) => x == null ? 6 - s : 0).filter(Boolean).sort(); ms = M.midis(v.frets);
      const steps = fs.map(n => { const on = v.frets.map((x, s) => x && v.fingers[s] === n ? s : -1).filter(s => s >= 0); return `<li><b>${T(FINGER[n])} (${n})</b> ${on.length > 1 ? T('lay it flat across strings {a} to {b}, fret {f}.', {a: 6 - on[0], b: 6 - on.at(-1), f: v.frets[on[0]]}) : where({s: on[0], f: v.frets[on[0]]})}</li>`; }).join('');
      f.innerHTML = box(1, T('Chord box'), T('The picture is the neck standing up. Put your fingers on the dots: 1 is the first finger, 2 the middle, 3 the ring, 4 the little one. A circle at the top is an open string, × means do not play it.'), `<div class="bx">${chordBox(v)}</div><ol class="put">${steps}${off.length ? `<li>${T('Do not play string {n}.', {n: off.join(' + ')})}</li>` : ''}</ol>`)
        + box(2, T('On the neck'), T('The same fingers, but the neck lies down, as you see it when you look at the guitar. The thin string is on top.'), Lk.chordPic(v, 'box'))
        + box(3, T('Lines (tab)'), T('Six lines are the six strings. The bottom line is the thickest one. The number is the fret to press, 0 is the open string.'), Lk.chordPic(v, 'tab'))
        + box(4, T('Sheet music'), T('The notes of the chord stand on top of each other, because you play them together. You do not need this one to begin.'), Lk.chordPic(v, 'sheet'));
    } else if (inst === 'piano') {
      const r = 60 + M.mod(M.pc(c.root)); ms = q.i.map(i => r + i); const F = ms.length === 3 ? [1,3,5] : ms.length === 4 ? [1,2,3,5] : ms.map((_, i) => i + 1), tok = ms.map((m, i) => { const n = N[i]; return n[0] + (n[1] || '') + (Math.floor((m - (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0)) / 12) - 1); });
      f.innerHTML = box(1, T('On the keys'), T('Press the lit keys together, with a relaxed hand.'), '<div class="nk"></div>')
        + box(2, T('Which fingers'), T('Right hand. The thumb is 1, the little finger is 5.'), `<ol class="put fing">${ms.map((m, i) => `<li><b>${F[i]}</b> ${both(N[i])}</li>`).join('')}</ol>`)
        + box(3, T('One note at a time'), T('Tap the names. Then say them while you play.'), `<div class="pick notes3">${ms.map((m, i) => `<button data-m="${m}" dir="ltr">${nn(N[i])}</button>`).join('')}</div>`)
        + box(4, T('Sheet music'), T('The notes of the chord stand on top of each other, because you play them together. You do not need this one to begin.'), '<div class="tab score"></div>');
      neck($('#p1 .nk'), {lo: Math.min(60, ...ms), hi: Math.max(76, ...ms), onTap: m => Sound.note(m, {dur: 2, vol: .6}), dots: ms.map((m, i) => ({m, label: nn(N[i]), cls: i ? 'tone' : 'root'}))});
      Sc.draw($('#p4 .score'), Sc.parse(tok.join('+') + '*4'), {names: true, cols: 1});
    } else {
      const r = 28 + M.mod(M.pc(c.root) - 28); ms = [...q.i.slice(0, 4).map(i => r + i), r + 12].filter((m, i, a) => a.indexOf(m) === i); const nm = [...N.slice(0, 4), N[0]].slice(-ms.length), ns = ms.map((m, i) => ({t: i, dur: 1, tech: '', ms: [m]})), k = Math.ceil(ns.length / 4) * 4, src = easyTab(k > ns.length ? [...ns, {t: ns.length, dur: k - ns.length, tech: '', ms: []}] : ns, 'bass'), rd = Lk.read({src, flats: c.root.includes('b')}), at = rd.notes.filter(e => !e.rest).map(e => e.notes[0]), w = {name: name()};
      f.innerHTML = box(1, T('One note at a time'), T('A bass plays the notes of the chord one after the other. Tap the names. The first one is the most important.'), `<div class="pick notes3">${ms.map((m, i) => `<button data-m="${m}" dir="ltr">${nn(nm[i] || N[0])}</button>`).join('')}</div>`)
        + box(2, T('On the neck'), T('Red is the home note. The others are its friends.'), '<div class="nk"></div>') + box(3, T('Lines (tab)'), T('Each line is a string. The bottom line is the thickest one. The number is the fret to press, 0 is the open string.'), '<div class="tab"></div>')
        + box(4, T('Sheet music'), T('Each dot is a note. Higher on the lines means a higher sound. Its shape says how long it lasts.'), '<div class="tab"></div>');
      neck($('#p2 .nk'), {lo: 0, hi: Math.max(5, ...at.map(n => n.f + 1)), onTap: pluck, dots: at.map((n, i) => ({s: n.s, f: n.f, label: nn(nm[i] || N[0]), cls: M.mod(ms[i] - r) ? '' : 'root'}))}); Lk.lines($('#p3 .tab'), w, rd); Lk.sheet($('#p4 .tab'), w, rd);
    }
    $('#roots').innerHTML = M.ROOTS.map(r => `<button data-r="${r}" aria-pressed="${r === c.root}">${r}</button>`).join('');
    $('#quals').innerHTML = Object.keys(M.QUALITIES).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(k => `<button data-q="${k}" aria-pressed="${k === c.q}">${k || T('major')}</button>`).join('');
    const m = $('#more'); m.innerHTML = '';
    if (inst === 'guitar') { const vs = M.voicings(name()); if (vs.length > 1) m.innerHTML = `<h3 style="margin-bottom:12px">${T('Other ways to play {n}', {n: name()})}</h3><div class="boxes">${vs.map(v => boxBtn(v, 'chord')).join('')}</div>`; }
    if (inst === 'piano' && !(c.q === '5' || /sus|add|aug/.test(c.q) || !c.q || c.q === 'm')) for (const [st, t] of [['shell','Shell voicings'],['rootless','Rootless voicings']]) { const d = document.createElement('div'); d.className = 'w'; m.append(d); St.cardsWidget(d, {v: [name()], style: st}); $('h3', d).textContent = T(t); }
  };
  const hear = slow => { Sound.init(); if (slow || inst === 'bass') return once(ms.map((m, i) => ({t: i, play: (at, spb, bus) => Sound.note(m, {at, dur: spb * 1.6, vol: .6, bus})})), slow ? 80 : 150); Sound.strum(ms, {dur: 2.6, spread: inst === 'piano' ? .004 : .035, vol: .6}); };
  $('#all').onclick = () => hear(); $('#one').onclick = () => hear(true);
  view.onclick = e => { const n = e.target.closest('[data-m]'); if (n && n.tagName === 'BUTTON') return Sound.note(+n.dataset.m, {dur: 2, vol: .6}); const b = e.target.closest('[data-c],[data-r],[data-q]'); if (!b) return; const d = b.dataset; if (d.c) { const p = M.parseChord(d.c); S.chord = {root: d.c.replace(/m$/, ''), q: /m$/.test(d.c) ? 'm' : ''}; } else if (d.r) S.chord.root = d.r; else S.chord.q = d.q; save(); go(); hear(); if (!d.c) $(d.r ? `[data-r="${d.r}"]` : `[data-q="${d.q}"]`, view).focus(); };
  go();
};

/* ---------- music in plain words ---------- */
const demo = a => {
  const note = (t, m, d = 1, o = {}) => ({t, play: (at, spb, bus) => Sound.note(m, {at, dur: d * spb * 1.05, vol: .6, bus, ...o})}), tick = (t, on) => ({t, play: (at, s, bus) => Sound.drum[on ? 'T' : 't'](at, 1, bus)}), base = {guitar: 60, piano: 60, bass: 36, oud: 48}[S.inst], up = [0,2,4,5,7,9,11,12], line = (ns, t0 = 0) => { let t = t0; return ns.map(([d, l]) => { const e = note(t, base + d, l); t += l; return e; }); };
  const ode = [[4,1],[4,1],[5,1],[7,1],[7,1],[5,1],[4,1],[2,1],[0,1],[0,1],[2,1],[4,1],[4,1.5],[2,.5],[2,2]], bit = [[0,1],[4,.5],[5,.5],[7,2]];
  return {C: [line(up.map(d => [d, 1])), 100], low: [[note(0, base + 12, 2), note(2, base + 12, 2), note(5, {guitar:40, piano:36, bass:28, oud:36}[S.inst], 3)], 80], beat: [Array.from({length: 8}, (_, i) => tick(i, !(i % 4))), 72], long: [[...line([[0,1],[0,1],[0,2],[0,4]]), ...Array.from({length: 8}, (_, i) => tick(i))], 76],
    bar: [[...line([[0,1],[4,1],[7,1],[4,1],[0,1],[4,1],[7,1],[4,1]]), ...Array.from({length: 8}, (_, i) => tick(i, !(i % 4)))], 84], ode: [line(ode), 100], chord: [[[0,4,7],[0,3,7].map(x => x - 3)].map((c, i) => ({t: i * 4, play: (at, spb, bus) => Sound.strum(c.map(x => 60 + x), {at, dur: 3.4 * spb, vol: .6, bus, spread: .02, ...(S.inst === 'bass' ? {as: 'piano'} : {})})})), 80, S.inst === 'bass' ? ['piano'] : []], loop: [[0,4,8].flatMap(t => line(bit, t)), 90]}[a[0] === 'C' ? 'C' : a];
};
const basics = () => {
  const ws = WORDS.filter(w => w.no !== S.inst), first = S.inst === 'guitar' ? 'g-one' : {bass:'b-hold', piano:'p-keys', oud:'o-hold'}[S.inst];
  view.innerHTML = `<section class="band sky"><h1>${T('Music in plain words')}</h1><p class="lead">${T('Never played before? Good. Read one card, listen, then the next one. It takes five minutes and you need nothing but your ears.')}</p></section>
    <section class="band"><ol class="plain">${ws.map((w, i) => `<li><h2><i>${i + 1}</i>${T(w.t)}</h2><p>${T(w.p)}</p><div class="row">${w.a ? `<button class="go" data-w="${i}">${T('Hear it')}</button>` : ''}</div></li>`).join('')}</ol></section>
    <section class="band pale"><h2>${T('Your first day')}</h2><ol class="plan"><li><a href="#l-${first}"><b>${T('Take the first lesson')}</b><span>${T('The teacher plays one small thing, then you play it.')}</span></a></li><li><a href="#loop"><b>${T('Play with a band')}</b><span>${T('Choose the first ready loop. Two or three notes are enough.')}</span></a></li>${isOud() ? '' : `<li><a href="#chords"><b>${T('Look at one chord')}</b><span>${T('Four simple pictures. Choose the one you understand.')}</span></a></li>`}<li><a href="#me"><b>${T('Come back tomorrow')}</b><span>${T('Your page remembers where you stopped.')}</span></a></li></ol></section>`;
  $$('.plain li', view).forEach((li, i) => teacher.reader($('.row', li), () => `${T(ws[i].t)}. ${T(ws[i].p)}`));
  view.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; teacher.hush(); const [ev, bpm, need] = demo(ws[b.dataset.w].a); Sound.init(); once(ev, bpm, need); };
};

/* ---------- the loops page ---------- */
const widgetOf = x => {
  const base = {name: x.n, bpm: x.bpm, start: Math.max(40, Math.round(x.bpm * .75)), swing: !!x.sw, back: 'loop:' + x.id};
  if (x.iqa) return {...base, k:'tab', src: easyTab(P.parse(x.s), 'oud'), iqa: x.iqa, flats: true};
  const w = St.piece(P.parse(x.s), {...base, chs: chart(x.ch), trio: x.feel, raw: S.inst === 'bass', flats: /[A-G]b/.test(x.s)});
  if (S.inst === 'bass' || S.inst === 'guitar' && x.lv < 2) w.src = easyTab(P.parse(x.s), S.inst); return w;
};
const loops = () => {
  const L = S.loop, open = x => (x.lv ?? x[0]) <= (shut() ? 0 : 4), list = listFor(S.inst).filter(open), rounds = isOud() ? [] : ROUNDS.filter(open), all = pieces(), groups = [...new Set(list.map(x => x.g))];
  if (!all.some(x => x[2] === L.piece)) L.piece = all.find(x => x[2] === 'melody:0' || x[2] === 'p-ode:0')?.[2] || all[0][2];
  const names = ['','C','D','Dm','E','Em','F','G','A','Am','Bm','C7','D7','E7','F7','G7','A7','B7','Am7','Bm7','Cm7','Dm7','Em7','F#m7','Gm7','Cmaj7','Dmaj7','Fmaj7','Gmaj7','Bbmaj7','Bm7b5','C#dim7'], lab = [K('Easy'), K('Medium'), K('Harder'), K('Harder')];
  const btn = (k, n, d, lv) => `<button data-${k}><b>${T(n)}</b><span>${d}</span><small>${T(lab[lv])}</small></button>`;
  view.innerHTML = `<section class="band sky"><h1>${T('Practice loops')}</h1><p class="lead">${T('Choose a loop, press play and join in. It goes round until you stop it. If it is too fast, press minus.')}</p><p class="kbh">${T('Keyboard: space to play or stop, up and down arrows for the tempo.')}</p></section>
    <section class="band"><h2>${isOud() ? T('Loops with the drum') : T('Loops with a band')}</h2>${groups.map(g => `<h3 class="lg">${T(g)}</h3><div class="lcards">${list.filter(x => x.g === g).map(x => btn(`l="${x.id}"`, x.n, T(x.d), x.lv)).join('')}</div>`).join('')}<div class="w" id="rp"></div>${shut() ? `<p><a href="#full">${T('Open the whole school')}</a></p>` : ''}</section>
    ${rounds.length ? `<section class="band pale"><h2>${T('Chords that go round')}</h2><p style="margin:8px 0 14px">${T('The band plays, you change chord every four beats. Start with two easy chords.')}</p><div class="lcards">${rounds.map((r, i) => btn(`c="${i}"`, r[1], `<bdi dir="ltr">${r[4].join(' – ')}</bdi>`, r[0])).join('')}</div><div id="cl" class="w"></div><details${rank() ? ' open' : ''}><summary>${T('My chord loop')}</summary><p style="margin:8px 0 14px">${T('Put your own chords here.')}</p><div class="four">${[0,1,2,3].map(i => `<label for="c${i}">${T('Chord {n}', {n: i + 1})}<select id="c${i}" dir="ltr">${opts(names.map(c => [c, c || '–']), L.chords[i])}</select></label>`).join('')}</div></details></section>` : ''}
    <section class="band"><h2>${T('Loop a piece from a lesson')}</h2><p style="margin:8px 0 14px">${T('Pick a piece, choose the bars you want, and repeat them until they feel easy.')}</p><label class="fld wide" for="piece"><b>${T('Choose a piece')}</b> <select id="piece">${[...new Set(all.map(x => x[0].unit))].map(u => `<optgroup label="${esc(u.t)}">${opts(all.filter(x => x[0].unit === u).map(x => [x[2], esc(T(x[1].name))]), L.piece)}</optgroup>`).join('')}</select></label><div class="w" id="pl"></div></section>`;
  const ready = (id, move) => { const x = list.find(y => y.id === id) || list[0]; L['r_' + S.inst] = x.id; save(); $$('[data-l]', view).forEach(b => b.setAttribute('aria-pressed', b.dataset.l === x.id)); $('#rp').innerHTML = ''; St.player($('#rp'), widgetOf(x)); if (move) $('#rp').scrollIntoView({block:'start'}); };
  const round = move => { const cs = L.chords.filter(Boolean), f = L.feel || 'folk', r = ROUNDS[L.round]; $$('[data-c]', view).forEach(b => b.setAttribute('aria-pressed', !!r && rounds[b.dataset.c] === r)); $('#cl').innerHTML = ''; const v = cs.length ? cs : ['C']; St.progress($('#cl'), {style: S.inst === 'guitar' ? 'open' : undefined, chords: v.map((name, i) => ({name, t: i * 4, len: 4})), beats: v.length * 4, bpm: L.bpm || 70, feel: f, swing: SWING.includes(f), title: r ? T(r[1]) : v.join(' ')}); if (move) $('#cl').scrollIntoView({block:'start'}); };
  view.onclick = e => { const b = e.target.closest('[data-l],[data-c]'); if (!b || !b.closest('.lcards')) return; halt(); if (b.dataset.l) return ready(b.dataset.l, true); const r = rounds[b.dataset.c]; L.round = ROUNDS.indexOf(r); L.chords = [...r[4], '', '', ''].slice(0, 4); L.feel = r[2]; L.bpm = r[3]; save(); L.chords.forEach((c, i) => { $('#c' + i).value = c; }); round(true); };
  ready(L['r_' + S.inst]); if (rounds.length) { if (L.round == null || !rounds.includes(ROUNDS[L.round]) && L.round >= 0) { L.round = 0; L.chords = ['Em','Am','','']; L.feel = 'folk'; L.bpm = 60; } round(); [0,1,2,3].forEach(i => $('#c' + i).onchange = e => { halt(); L.chords[i] = e.target.value; L.round = -1; save(); round(); }); }
  const pick = () => { $('#pl').innerHTML = ''; St.player($('#pl'), all.find(x => x[2] === L.piece)[1]); }; $('#piece').onchange = e => { halt(); L.piece = e.target.value; save(); pick(); }; pick();
};
return {chords, basics, loops};
};
}
