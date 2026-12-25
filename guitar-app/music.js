// Music theory: notes, chords, scales, and the tab notation the lessons use.
// Strings are indexed 0 = low E (6th string) to 5 = high E (1st string).
{
const SHARP = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const FLAT = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const ROOTS = ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const TUNE = [40,45,50,55,59,64];
// Arabic music also uses the notes halfway between two frets. Pitches may end in .5, and E½♭ is the note between Eb and E.
const HALF = {.5:'C½♯',1.5:'D½♭',2.5:'D½♯',3.5:'E½♭',4.5:'E½♯',5.5:'F½♯',6.5:'G½♭',7.5:'G½♯',8.5:'A½♭',9.5:'A½♯',10.5:'B½♭',11.5:'B½♯'};
const pc = n => { const i = SHARP.indexOf(n); if (i >= 0) return i; const h = Object.keys(HALF).find(k => HALF[k] === n); return h ? +h : FLAT.indexOf(n); };
const mod = n => ((n % 12) + 12) % 12;
const freq = m => 440 * 2 ** ((m - 69) / 12);
const usesFlats = root => /b/.test(root) || root === 'F';
const noteName = (p, flats) => HALF[mod(p)] || (flats ? FLAT : SHARP)[mod(p)];

// Name a note by its job above a root: flattened degrees get flat names (Eb in A blues), raised ones sharps.
const spell = (root, i, raised) => noteName(pc(root) + i, usesFlats(root) || (!raised && [1,3,6,8,10].includes(mod(i))));

const QUALITIES = {
  '':{n:'Major',i:[0,4,7]}, m:{n:'Minor',i:[0,3,7]}, 5:{n:'Power chord',i:[0,7]},
  7:{n:'Dominant 7',i:[0,4,7,10]}, maj7:{n:'Major 7',i:[0,4,7,11]}, m7:{n:'Minor 7',i:[0,3,7,10]},
  m7b5:{n:'Half-diminished',i:[0,3,6,10]}, dim7:{n:'Diminished 7',i:[0,3,6,9]},
  6:{n:'Major 6',i:[0,4,7,9]}, m6:{n:'Minor 6',i:[0,3,7,9]}, '6/9':{n:'Six-nine',i:[0,4,7,9,2]},
  9:{n:'Dominant 9',i:[0,4,7,10,2]}, m9:{n:'Minor 9',i:[0,3,7,10,2]}, maj9:{n:'Major 9',i:[0,4,7,11,2]},
  13:{n:'Dominant 13',i:[0,4,7,10,9]}, '7b9':{n:'7 flat 9',i:[0,4,7,10,1]}, '7#9':{n:'7 sharp 9',i:[0,4,7,10,3]},
  '7#5#9':{n:'Altered 7',i:[0,4,8,10,3]}, sus2:{n:'Suspended 2',i:[0,2,7]}, sus4:{n:'Suspended 4',i:[0,5,7]},
  add9:{n:'Add 9',i:[0,4,7,2]}, aug:{n:'Augmented',i:[0,4,8]}
};

const X = null;
// Movable grips: frets relative to the root fret, plus fingers. E/A/D = root string family,
// J = jazz grip with a 6th-string root, S6/S5 = three-note shells.
const GRIPS = {
  '':[['E',[0,2,2,1,0,0],'134211'],['A',[X,0,2,2,2,0],'x13331'],['D',[X,X,0,2,3,2],'xx1243']],
  m:[['E',[0,2,2,0,0,0],'134111'],['A',[X,0,2,2,1,0],'x13421'],['D',[X,X,0,2,3,1],'xx1342']],
  5:[['E',[0,2,2,X,X,X],'134xxx'],['A',[X,0,2,2,X,X],'x134xx']],
  7:[['E',[0,2,0,1,0,0],'131211'],['A',[X,0,2,0,2,0],'x13141'],['D',[X,X,0,2,1,2],'xx1324'],['J',[0,X,0,1,0,X],'1x121x'],['S6',[0,X,0,1,X,X],'1x12xx'],['S5',[X,0,-1,0,X,X],'x213xx']],
  maj7:[['J',[0,X,1,1,0,X],'1x342x'],['A',[X,0,2,1,2,0],'x13241'],['D',[X,X,0,2,2,2],'xx1333'],['S6',[0,X,1,1,X,X],'1x23xx'],['S5',[X,0,-1,1,X,X],'x214xx']],
  m7:[['E',[0,2,0,0,0,0],'131111'],['A',[X,0,2,0,1,0],'x13121'],['D',[X,X,0,2,1,1],'xx1322'],['J',[0,X,0,0,0,X],'2x333x'],['S6',[0,X,0,0,X,X],'2x33xx'],['S5',[X,0,-2,0,X,X],'x314xx']],
  m7b5:[['A',[X,0,1,0,1,X],'x1324x'],['J',[0,X,0,0,-1,X],'2x341x'],['D',[X,X,0,1,1,1],'xx1222']],
  dim7:[['J',[0,X,-1,0,-1,X],'2x131x'],['A',[X,0,1,-1,1,X],'x2314x'],['D',[X,X,0,1,0,1],'xx1324']],
  6:[['J',[0,X,-1,1,0,X],'2x143x'],['A',[X,0,2,2,2,2],'x13333']],
  m6:[['J',[0,X,-1,0,0,X],'2x134x']],
  '6/9':[['A',[X,0,-1,-1,0,0],'x21134']],
  9:[['A',[X,0,-1,0,0,0],'x21333'],['E',[0,2,0,1,0,2],'131214']],
  m9:[['A',[X,0,-2,0,0,X],'x2134x']],
  maj9:[['A',[X,0,-1,1,0,X],'x2143x']],
  13:[['J',[0,X,0,1,2,X],'1x234x'],['A',[X,0,2,0,2,2],'x13144']],
  '7b9':[['A',[X,0,-1,0,-1,X],'x2131x']],
  '7#9':[['A',[X,0,-1,0,1,X],'x2134x']],
  '7#5#9':[['A',[X,0,-1,0,1,1],'x21344']],
  sus2:[['A',[X,0,2,2,0,0],'x13411']], sus4:[['E',[0,2,2,2,0,0],'123411'],['A',[X,0,2,2,3,0],'x12341']],
  add9:[['A',[X,0,2,4,2,0],'x12431']], aug:[['A',[X,0,-1,-2,-2,X],'x3211x']]
};
const OPEN = {
  C:'x32010 x32010', G:'320003 210003', D:'xx0232 xx0132', A:'x02220 x01230', E:'022100 023100',
  Am:'x02210 x02310', Em:'022000 023000', Dm:'xx0231 xx0231', F:'xx3211 xx3211', Fmaj7:'xx3210 xx3210',
  C7:'x32310 x32410', G7:'320001 320001', D7:'xx0212 xx0213', A7:'x02020 x02030', E7:'020100 020100', B7:'x21202 x21304',
  Cmaj7:'x32000 x32000', Dmaj7:'xx0222 xx0111', Amaj7:'x02120 x02130', Gmaj7:'320002 320001',
  Am7:'x02010 x02010', Em7:'020000 020000', Dm7:'xx0211 xx0211', Dsus4:'xx0233 xx0134', Dsus2:'xx0230 xx0130',
  Asus4:'x02230 x01240', Asus2:'x02200 x01200', Esus4:'022200 023400', Cadd9:'x32033 x21034', E5:'022xxx 011xxx', A5:'x022xx x011xx', D5:'xx023x xx013x'
};
const parseChord = name => {
  const [label, form] = name.split('@'), m = label.match(/^([A-G][b#]?)(.*)$/);
  if (!m || !QUALITIES[m[2]]) throw Error('Unknown chord ' + name);
  return {label, root: m[1], q: m[2], form, p: pc(m[1])};
};
const voicings = name => {
  const c = parseChord(name), out = [];
  if (OPEN[c.label]) {
    const [f, g] = OPEN[c.label].split(' ');
    out.push({label:c.label, form:'open', frets:[...f].map(x => x === 'x' ? X : +x), fingers:g});
  }
  for (const [form, rel, fingers] of GRIPS[c.q] || []) {
    const rs = {E:0,J:0,S6:0,A:1,S5:1,D:2}[form];
    let base = mod(c.p - TUNE[rs]);
    if (base === 0 || base + Math.min(...rel.filter(x => x !== X)) < 1) base += 12;
    out.push({label:c.label, form, base, frets: rel.map(x => x === X ? X : x + base), fingers});
  }
  return out;
};
// Beginner versions on the three thinnest strings, asked for as G@mini.
const MINI = {G:'xxx003 xxx003', C:'xxx010 xxx010', G7:'xxx001 xxx001'};
const voicing = name => {
  if (name.endsWith('@mini')) { const label = name.slice(0, -5), [f, g] = MINI[label].split(' '); return {label, form:'mini', frets:[...f].map(x => x === 'x' ? X : +x), fingers:g}; }
  const v = voicings(name), {form} = parseChord(name);
  const hit = form ? v.find(x => x.form === form) : v.find(x => x.form === 'open') || [...v].sort((a, b) => a.base - b.base)[0];
  if (!hit) throw Error('No voicing for ' + name);
  return hit;
};
const midis = frets => frets.map((f, s) => f === X ? X : TUNE[s] + f);

const SCALES = {
  major:{n:'Major (Ionian)',i:[0,2,4,5,7,9,11],use:'Major keys, and maj7 chords.'},
  minor:{n:'Natural minor (Aeolian)',i:[0,2,3,5,7,8,10],use:'Minor keys in rock, pop and folk.'},
  minpent:{n:'Minor pentatonic',i:[0,3,5,7,10],use:'Blues and rock lead. The safest five notes on the guitar.'},
  majpent:{n:'Major pentatonic',i:[0,2,4,7,9],use:'Country, soul, and sweet-sounding blues.'},
  blues:{n:'Blues scale',i:[0,3,5,6,7,10],use:'Minor pentatonic plus the flat 5, the "blue note".'},
  dorian:{n:'Dorian',i:[0,2,3,5,7,9,10],use:'Minor 7 chords in jazz and funk. Minor with a bright 6th.'},
  mixo:{n:'Mixolydian',i:[0,2,4,5,7,9,10],use:'Dominant 7 chords. Major with a flat 7.'},
  lydian:{n:'Lydian',i:[0,2,4,6,7,9,11],use:'maj7 chords with a floating, open sound.'},
  phrygian:{n:'Phrygian',i:[0,1,3,5,7,8,10],use:'Dark minor with a Spanish edge.'},
  locrian:{n:'Locrian',i:[0,1,3,5,6,8,10],use:'Half-diminished (m7b5) chords.'},
  harmmin:{n:'Harmonic minor',i:[0,2,3,5,7,8,11],use:'Minor keys when the V chord is dominant.'},
  melmin:{n:'Melodic minor (jazz)',i:[0,2,3,5,7,9,11],use:'Minor chords with a natural 7. The parent of the altered scale.'},
  altered:{n:'Altered',i:[0,1,3,4,6,8,10],use:'V7 chords that resolve down a fifth, when you want the most tension.'},
  lyddom:{n:'Lydian dominant',i:[0,2,4,6,7,9,10],use:'Dominant 7 chords that do not resolve, and tritone substitutes.'},
  bebop:{n:'Bebop dominant',i:[0,2,4,5,7,9,10,11],use:'Eight notes, so chord tones stay on the beat in running eighths.'},
  hijaz:{n:'Phrygian dominant (Hijaz)',i:[0,1,4,5,7,8,10],use:'Flamenco and Arabic music. Its wide step gives the colour.'},
  halfwhole:{n:'Diminished (half-whole)',i:[0,1,3,4,6,7,9,10],use:'13b9 sounds on dominant chords.'},
  dim:{n:'Diminished (whole-half)',i:[0,2,3,5,6,8,9,11],use:'Diminished 7 chords.'},
  wholetone:{n:'Whole tone',i:[0,2,4,6,8,10],use:'Augmented and 7#5 chords.'}
};
/* The maqamat. root: the usual first note. jins: the lower and upper family. go: [lower notes, upper notes] as scale numbers, where the two families meet at `gh`.
   ph: three phrases in scale numbers (8 is the octave, 0 the note under home): opening, climb, ending. */
const MAQAM = {
  rast:{n:'Rast',root:'C',i:[0,2,3.5,5,7,9,10.5],gh:5,jins:['Rast','Rast'],use:'Proud, warm and clear. Many call it the father of the maqamat.',ph:['1*1 2 3 4*1 3*1 | 2 3 4 3 2*1 1*1','5*1 5 6 7*1 6*1 | 8*1 7 6 5*2','5 4 3 2 3*1 2*1 | 1 0 1 2 1*2']},
  suznak:{n:'Suznak',root:'C',i:[0,2,3.5,5,7,8,11],gh:5,jins:['Rast','Hijaz'],use:'Rast below, Hijaz above. Joy with longing in it.',ph:['1*1 2 3 4*1 5*1 | 4 3 2 3 1*2','5*1 6 7 8*1 7*1 | 6 7 6 5 5*2','6 5 4 3 2*1 3*1 | 2 1 0 1 1*2']},
  bayati:{n:'Bayati',root:'D',i:[0,1.5,3,5,7,8,10],gh:4,jins:['Bayati','Nahawand'],use:'Soft and human. The sound of many folk songs.',ph:['1*1 2 3 4*1 3*1 | 2 3 2 1 1*2','4*1 5 6 7*1 6*1 | 5 6 5 4 4*2','4 3 2 3 2*1 1*1 | 0 1 2 1 1*2']},
  husayni:{n:'Husayni',root:'D',i:[0,1.5,3,5,7,8.5,10],gh:5,jins:['Bayati','Rast'],use:'Bayati that rests on the fifth. Open and strong.',ph:['1*1 5*1 5 6 5*1 | 4 5 4 3 2*1 1*1','5*1 6 7 8*1 7*1 | 6 7 6 5 5*2','5 4 3 4 3*1 2*1 | 1 2 3 2 1*2']},
  hijaz:{n:'Hijaz',root:'D',i:[0,1,4,5,7,8,10],gh:4,jins:['Hijaz','Nahawand'],use:'The wide step from the second note to the third gives the sound of the desert.',ph:['1*1 2 3 4*1 3*1 | 2 3 4 3 2*1 1*1','4*1 5 6 5*1 4*1 | 5 6 7 6 5*2','4 3 2 3 2*1 1*1 | 0 1 2 1 1*2']},
  hijazkar:{n:'Hijaz Kar',root:'C',i:[0,1,4,5,7,8,11],gh:5,jins:['Hijaz','Hijaz'],use:'Hijaz twice, above and below. Rich and dramatic.',ph:['8*1 7 6 5*1 6*1 | 7 8 7 6 5*2','5*1 6 7 8*1 7*1 | 6 5 4 3 4*1 5*1','5 4 3 2 3*1 2*1 | 1 0 1 2 1*2']},
  nahawand:{n:'Nahawand',root:'C',i:[0,2,3,5,7,8,11],gh:5,jins:['Nahawand','Hijaz'],use:'Close to the Western minor. Tender and romantic.',ph:['1*1 2 3 4*1 5*1 | 4 3 2 3 1*2','5*1 6 5 4*1 5*1 | 6 7 8 7 5*2','5 4 3 4 3*1 2*1 | 1 0 1 2 1*2']},
  nikriz:{n:'Nikriz',root:'C',i:[0,2,3,6,7,9,10],gh:5,jins:['Nikriz','Nahawand'],use:'A raised fourth pulls up to the fifth. Bright and restless.',ph:['1*1 2 3 4*1 5*1 | 4 3 4 3 2*1 1*1','5*1 6 7 6*1 5*1 | 4 5 6 5 5*2','5 4 3 4 3*1 2*1 | 3 2 1 0 1*2']},
  ajam:{n:'Ajam',root:'Bb',i:[0,2,4,5,7,9,11],gh:5,jins:['Ajam','Ajam'],use:'The same notes as the Western major. Happy and festive.',ph:['1*1 3 4 5*1 3*1 | 4 3 2 3 1*2','5*1 6 7 8*1 5*1 | 6 7 6 5 5*2','5 4 3 4 3*1 2*1 | 1 2 3 2 1*2']},
  kurd:{n:'Kurd',root:'D',i:[0,1,3,5,7,8,10],gh:4,jins:['Kurd','Nahawand'],use:'Simple, gentle and a little sad. Loved in modern songs.',ph:['1*1 2 3 4*1 3*1 | 2 3 2 1 1*2','4*1 5 6 7*1 6*1 | 5 6 5 4 4*2','4 3 2 3 2*1 1*1 | 0 1 2 1 1*2']},
  saba:{n:'Saba',root:'D',i:[0,1.5,3,4,7,8,10],gh:3,jins:['Saba','Hijaz'],use:'The saddest maqam. The fourth note is lowered, so it never feels at rest.',ph:['1*1 2 3 4*1 3*1 | 4 3 2 3 2*1 1*1','3*1 4 5 6*1 5*1 | 4 5 4 3 3*2','4 3 2 3 2*1 1*1 | 0 1 2 1 1*2']},
  sikah:{n:'Sikah',root:'E½♭',i:[0,1.5,3.5,5.5,7,8.5,10.5],gh:3,jins:['Sikah','Rast'],use:'It begins on the note between two notes. Used for chanting and love songs.',ph:['1*1 2 3 2*1 1*1 | 3 4 3 2 1*2','3*1 4 5 6*1 5*1 | 4 5 4 3 3*2','5 4 3 2 3*1 2*1 | 1 0 1 2 1*2']},
  huzam:{n:'Huzam',root:'E½♭',i:[0,1.5,3.5,4.5,7.5,8.5,10.5],gh:3,jins:['Sikah','Hijaz'],use:'Sikah with Hijaz above it. Full of longing.',ph:['1*1 2 3 4*1 3*1 | 2 3 2 1 1*2','3*1 4 5 6*1 5*1 | 4 5 4 3 3*2','5 4 3 4 3*1 2*1 | 1 0 1 2 1*2']}
};
// The letters of a seven-note scale go in order, so Saba on D has Gb, not F#.
const spellScale = (root, i) => { const L = 'CDEFGAB', nat = [0,2,4,5,7,9,11], k0 = L.indexOf(root[0]); return i.map((x, k) => { const k1 = (k0 + k) % 7, d = mod(pc(root) + x - nat[k1] + 6) - 6; return L[k1] + ({'-2':'bb','-1':'b','-0.5':'½♭','0.5':'½♯','1':'#','2':'##'}[d] || ''); }); };
/* The rhythms. D dum, T tak, k a light tak, - silence. cell: how many beats one letter lasts. */
const IQA = {
  maqsum:{n:'Maqsum',s:'DT-TD-T-',cell:.5,per:4,bpm:92,use:'The most common rhythm in Arabic song.'},
  baladi:{n:'Baladi',s:'DD-TD-T-',cell:.5,per:4,bpm:88,use:'Maqsum with two dums at the start. Heavy and earthy.'},
  saidi:{n:'Saidi',s:'DT-DD-T-',cell:.5,per:4,bpm:96,use:'From Upper Egypt. Two dums in the middle.'},
  wahda:{n:'Wahda',s:'D--T--T-',cell:.5,per:4,bpm:72,use:'One dum and much space. Made for singing and taqsim.'},
  masmudi:{n:'Masmudi Kabir',s:'D-D---T-D---T-T-',cell:.5,per:8,bpm:96,use:'Eight slow beats, for long classical songs.'},
  malfuf:{n:'Malfuf',s:'D--T--T-',cell:.25,per:2,bpm:100,use:'Two quick beats that roll forward.'},
  ayyub:{n:'Ayyub',s:'D--TD-T-',cell:.25,per:2,bpm:84,use:'Two beats, repeated until it carries you away.'},
  darij:{n:'Darij',s:'D-T-T-',cell:.5,per:3,bpm:104,use:'Three beats, like a waltz.'},
  samai:{n:'Samai Thaqil',s:'D--T-DDT--',cell:1,per:10,bpm:150,use:'Ten beats, counted 3 + 2 + 2 + 3. The rhythm of the samai form.'},
  hindi:{n:'Dawr Hindi',s:'DTTD-T-',cell:1,per:7,bpm:190,use:'Seven beats, counted 3 + 2 + 2.'},
  aqsaq:{n:'Aqsaq',s:'D-T-D-T-T',cell:1,per:9,bpm:200,use:'Nine beats, counted 2 + 2 + 2 + 3.'}
};
const DEG = ['1','b2','2','b3','3','4','b5','5','b6','6','b7','7'];

/* Tab notation, one token per event:
   3:5      string 3, fret 5, half a beat (an eighth note)
   3:5*1    the same for 1 beat          6:3+1:0  two notes together
   3:7b     technique suffix: b bend up a tone, h hammer-on, p pull-off, s slide in, v vibrato, t tremolo, x dead
   @Am      strum down   @Am^ strum up   @Am! short, muted chop
   r        rest         |  bar line */
const parseTab = src => {
  const ev = []; let t = 0;
  for (const tok of src.trim().split(/\s+/)) {
    if (tok === '|') { ev.push({bar:true, t}); continue; }
    const [body, d] = tok.split('*'), dur = d ? +d : .5, e = {t, dur};
    if (!(dur > 0)) throw Error('Bad duration ' + tok);
    if (body === 'r') e.rest = true;
    else if (body[0] === '@') {
      const m = body.slice(1).match(/^(.*?)(\^?!?)$/), v = voicing(m[1]);
      Object.assign(e, {v, chord:v.label, dir:m[2][0] === "^" ? 'u' : 'd', chop:m[2].endsWith("!")});
      e.notes = v.frets.map((f, s) => ({s, f})).filter(n => n.f !== X);
    } else e.notes = body.split('+').map(p => {
      const m = p.match(/^([1-6]):(\d+(?:\.5)?)([bhpsvxt]?)$/);
      if (!m) throw Error('Bad note ' + tok);
      return {s: 6 - m[1], f: +m[2], tech: m[3]};
    });
    ev.push(e); t += dur;
  }
  return {events: ev, beats: t};
};
// Move a name to another key and keep its letter right: F# in G becomes B in C, Eb in C becomes Bb in G.
const move = (n, from, to) => { const L = 'CDEFGAB', nat = [0,2,4,5,7,9,11], k = (L.indexOf(n[0]) - L.indexOf(from[0]) + L.indexOf(to[0]) + 7) % 7, p = mod(pc(n) - pc(from) + pc(to)), a = mod(p - nat[k] + 6) - 6, x = L[k] + ({'-1':'b', 0:'', 1:'#'}[a] ?? '!'); return SHARP.includes(x) || FLAT.includes(x) ? x : noteName(p, usesFlats(to)); };
// The scale that fits one chord. A dominant that slides down a half step wants the raised fourth.
const chordScale = (name, next) => { const c = parseChord(name), q = c.q; if (q === '7' && next && mod(c.p - parseChord(next).p) === 1) return 'lyddom'; return {'7b9':'hijaz', '7#9':'altered', '7#5#9':'altered', m7b5:'locrian', dim7:'dim', m6:'melmin', aug:'wholetone'}[q] || (/^(7|9|13)/.test(q) ? 'mixo' : /^m(?!aj)/.test(q) ? 'dorian' : 'major'); };
globalThis.Music = {move,chordScale,SHARP,FLAT,ROOTS,TUNE,QUALITIES,SCALES,MAQAM,IQA,spellScale,DEG,OPEN,GRIPS,pc,mod,freq,noteName,usesFlats,spell,parseChord,voicings,voicing,midis,parseTab};
}
