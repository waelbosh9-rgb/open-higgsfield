// Backing tracks. Written in C, transposed to any key. One word per bar; a comma splits the bar.
{
const M = Music, pc = M.pc;
const JAMS = {
  pop:{n:'Pop ballad',g:'Rock and pop',feel:'rock',bpm:84,key:'G',bars:'C G Am F',scale:['C','majpent'],also:['major'],tip:'The I–V–vi–IV progression. One major pentatonic scale fits all four chords.'},
  rock:{min:1,n:'Minor rock',g:'Rock and pop',feel:'rock',bpm:108,key:'A',bars:'Cm Bb Ab Bb',scale:['C','minpent'],also:['minor','blues'],tip:'Stay in minor pentatonic and leave gaps between phrases.'},
  blues:{n:'12-bar shuffle',g:'Blues',feel:'shuffle',bpm:96,key:'A',bars:'C7 F7 C7 C7 F7 F7 C7 C7 G7 F7 C7 G7',scale:['C','blues'],also:['minpent','majpent','mixo'],tip:'The quick-change blues. Say something for two bars, then answer it.'},
  slow:{n:'Slow blues',g:'Blues',feel:'slow',bpm:58,key:'G',bars:'C9 F9 C9 C9 F9 F9 C9 C9 G9 F9 C9 G9',scale:['C','blues'],also:['majpent','mixo'],tip:'Lots of room. Work on slow bends and vibrato.'},
  minblues:{min:1,n:'Minor blues',g:'Blues',feel:'slow',bpm:66,key:'B',bars:'Cm7 Cm7 Cm7 Cm7 Fm7 Fm7 Cm7 Cm7 Ab7 G7 Cm7 G7',scale:['C','minpent'],also:['blues','minor'],tip:'Listen for the lift when the bVI7 chord arrives in bar 9.'},
  funk:{n:'One-chord funk',g:'Funk and Latin',feel:'funk',bpm:100,key:'E',bars:'C9 C9 C9 C9',scale:['C','mixo'],also:['minpent','dorian'],tip:'One chord, so rhythm does the work. Try repeating a two-note idea.'},
  dorian:{min:1,n:'Dorian vamp',g:'Funk and Latin',feel:'funk',bpm:92,key:'D',bars:'Cm7 F9 Cm7 F9',scale:['C','dorian'],also:['minpent'],tip:'The natural 6th is the note that says Dorian. It is the 3rd of the second chord.'},
  bossa:{n:'Bossa nova',g:'Funk and Latin',feel:'bossa',bpm:124,key:'C',bars:'Cmaj7 A7 Dm7 G7 Em7 A7 Dm7 G7',scale:['C','major'],also:['majpent'],tip:'On A7, raise C to C# (in the key of C). That one note spells the chord.'},
  ii:{n:'ii–V–I in major',g:'Jazz',feel:'swing',bpm:112,key:'C',bars:'Dm7 G7 Cmaj7 Cmaj7',scale:['C','major'],also:['majpent'],tip:'Aim for the 3rd of each new chord on beat one.'},
  iimin:{min:1,n:'ii–V–i in minor',g:'Jazz',feel:'swing',bpm:108,key:'A',bars:'Dm7b5 G7b9 Cm7 Cm7',scale:['C','harmmin'],also:['minor','melmin'],tip:'Harmonic minor covers all of it. Switch to melodic minor on the last chord for colour.'},
  jblues:{n:'Jazz blues',g:'Jazz',feel:'swing',bpm:120,key:'F',bars:'C7 F7 C7 C7 F7 F7 C7 A7 Dm7 G7 C7,A7 Dm7,G7',scale:['C','blues'],also:['mixo','bebop'],tip:'Blues form with a ii–V in bars 9 and 10 and a turnaround at the end.'},
  rhythm:{n:'Rhythm changes, A section',g:'Jazz',feel:'swing',bpm:138,key:'Bb',bars:'C6,A7 Dm7,G7 Em7,A7 Dm7,G7 C6,C7 F6,Fm6 C6,G7 C6',scale:['C','major'],also:['majpent','blues'],tip:'Two chords a bar. Treat it as one key first, then start picking out the changes.'}
};
const transpose = (name, by, flats) => { const c = M.parseChord(name); return M.noteName(c.p + by, flats) + c.q; };
const flatKey = (key, minor) => minor ? ['C','F','G','D','Bb','Eb','Ab','Db'].includes(key) : ['F','Bb','Eb','Ab','Db'].includes(key);
const chart = (id, key) => {
  const j = JAMS[id], by = pc(key);
  const flats = flatKey(key, j.min); let t = 0; const out = [];
  j.bars.split(' ').forEach((b, bar) => { const cs = b.split(','); cs.forEach(c => { out.push({name: transpose(c, by, flats), bar, t, len: 4/cs.length}); t += 4/cs.length; }); });
  return {chords: out, beats: t, bars: t / 4, flats};
};
const compGrip = name => {
  const v = M.voicings(name).filter(x => ['A','E','J'].includes(x.form) && x.base <= 14);
  return v.sort((a, b) => Math.abs(a.base - 5) - Math.abs(b.base - 5))[0];
};
const COMP = { // [beat, length, up?]
  rock:[[0,.9],[1,.45],[1.5,.4,1],[2.5,.4,1],[3,.45],[3.5,.4,1]], shuffle:[[1,.25],[3,.25]], slow:[[0,1.6],[2.5,.5,1],[3,.8]],
  funk:[[0,.15],[.75,.1,1],[1.5,.2],[2.25,.1,1],[2.5,.15],[3.75,.1,1]], bossa:[[0,.4],[1.5,.7],[3,.4],[3.5,.4]], swing:[[0,.5],[1.5,.4]]
};
const DRUM = {
  rock:{k:[0,2,2.5],s:[1,3],h:[0,.5,1,1.5,2,2.5,3,3.5]}, shuffle:{k:[0,2],s:[1,3],h:[0,.5,1,1.5,2,2.5,3,3.5]},
  slow:{k:[0,2],s:[1,3],r:[0,.5,1,1.5,2,2.5,3,3.5]}, funk:{k:[0,.75,2.5],s:[1,3],h:[0,.25,.5,.75,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3,3.25,3.75],o:[3.5]},
  bossa:{k:[0,1.5,2,3.5],h:[0,.5,1,1.5,2,2.5,3,3.5],c:[0,1.5,3]}, swing:{r:[0,1,1.5,2,3,3.5],h:[1,3],k:[0]}
};
const bassNote = p => 28 + M.mod(p - 28);
const bassLine = (feel, c, next) => {
  const r = bassNote(M.parseChord(c.name).p), q = M.QUALITIES[M.parseChord(c.name).q].i, third = r + (q[1] || 4), fifth = r + (q[2] || 7), nr = bassNote(M.parseChord(next.name).p);
  const L = {
    rock:[[0,r],[.5,r],[1,r],[1.5,r],[2,r],[2.5,r],[3,r],[3.5,fifth]], shuffle:[[0,r],[1,third],[2,fifth],[3,r+9]],
    slow:[[0,r],[1.5,r],[2,fifth],[3,third]], funk:[[0,r],[.75,r],[1.5,r+10],[1.75,r+12],[2.5,r],[3.25,fifth],[3.5,r+10]], bossa:[[0,r],[1.5,fifth],[2,fifth],[3.5,r]],
    swing: c.len === 2 ? [[0,r],[1, nr + (nr > r ? -1 : 1)]] : [[0,r],[1,third],[2,fifth],[3, nr + (nr > fifth ? -1 : 1)]]
  }[feel];
  return L.filter(([t]) => t < c.len);
};
const build = (id, key, mix, onChord) => {
  const j = JAMS[id], ch = chart(id, key), ev = [];
  ch.chords.forEach((c, i) => {
    const next = ch.chords[(i + 1) % ch.chords.length], grip = M.midis(compGrip(c.name).frets);
    ev.push({t: c.t, show: () => onChord(i)});
    for (const [t, len, up] of COMP[j.feel]) if (t < c.len) ev.push({t: c.t + t, play: (at, spb, bus) => mix.chords && Sound.strum(grip, {at, dur: len * spb, vol: .34, up, bus})});
    for (const [t, m] of bassLine(j.feel, c, next)) ev.push({t: c.t + t, play: (at, spb, bus) => mix.bass && Sound.note(m, {at, dur: spb * (j.feel === 'funk' ? .3 : .85), vol: .6, as: 'bass', bus})});
  });
  for (let b = 0; b < ch.bars; b++) for (const [d, ts] of Object.entries(DRUM[j.feel])) for (const t of ts)
    ev.push({t: b*4 + t, play: (at, spb, bus) => mix.drums && Sound.drum[d](at, t % 1 ? .65 : 1, bus)});
  return {events: ev, beats: ch.beats, swing: ['shuffle','slow','swing'].includes(j.feel)};
};
globalThis.Jam = {JAMS, chart, build, compGrip, bassLine};
}
