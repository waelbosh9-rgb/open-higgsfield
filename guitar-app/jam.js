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
  rhythm:{n:'Rhythm changes, A section',g:'Jazz',feel:'swing',bpm:138,key:'Bb',bars:'C6,A7 Dm7,G7 Em7,A7 Dm7,G7 C6,C7 F6,Fm6 C6,G7 C6',scale:['C','major'],also:['majpent','blues'],tip:'Two chords a bar. Treat it as one key first, then start picking out the changes.'},
  indie:{n:'Indie',g:'Rock and pop',feel:'rock',bpm:96,key:'E',bars:'Cmaj7 Em7 Fmaj7 Fm6',scale:['C','majpent'],also:['major'],tip:'The last chord borrows a sad note from the minor key. Rest on it.'},
  punk:{n:'Punk rock',g:'Rock and pop',feel:'rock',bpm:168,key:'A',bars:'C5 F5 G5 F5',scale:['C','majpent'],also:['major'],tip:'Fast and simple. Keep your hand loose so it does not get tired.'},
  hard:{min:1,n:'Hard rock',g:'Rock and pop',feel:'rock',bpm:122,key:'E',bars:'C5 Eb5 F5 C5',scale:['C','minpent'],also:['blues','minor'],tip:'Short riffs with silence between them sound heavier than constant notes.'},
  metal:{min:1,n:'Metal',g:'Rock and pop',feel:'metal',bpm:140,key:'E',bars:'C5 C5 Db5 C5 C5 Ab5 Bb5 C5',scale:['C','phrygian'],also:['minpent','minor'],tip:'The note one fret above the root gives the dark colour. Mute everything you do not play.'},
  soul:{n:'Soul ballad',g:'Soul and gospel',feel:'soul',bpm:72,key:'C',bars:'Cmaj7 Am7 Dm7 G7 Cmaj7 Am7 Fmaj7 G7',scale:['C','majpent'],also:['major'],tip:'Answer an imaginary singer. Play only when the voice would breathe.'},
  neosoul:{n:'Neo soul',g:'Soul and gospel',feel:'soul',bpm:78,key:'D',bars:'Fmaj9 Em7 Am9 Gm9,C13',scale:['C','major'],also:['majpent'],tip:'Play a little behind the beat. The last two chords pull you back to the start.'},
  rnb:{min:1,n:'Smooth R&B',g:'Soul and gospel',feel:'lofi',bpm:84,key:'A',bars:'Cm9 Fm9 Gm7 Cm9',scale:['C','minpent'],also:['minor','dorian'],tip:'Slide softly into notes and leave long spaces.'},
  gospel:{n:'Gospel',g:'Soul and gospel',feel:'gospel',bpm:76,key:'Ab',bars:'C C7 F7 F#dim7 C,A7 D7,G7 C,F7 C,G7',scale:['C','majpent'],also:['blues','major'],tip:'Listen to the bass climb from F to F# to G in the key of C. That climb is the heart of gospel.'},
  country:{n:'Country',g:'Country and folk',feel:'country',bpm:116,key:'G',bars:'C F C G C F G C',scale:['C','majpent'],also:['major','mixo'],tip:'Slide from the minor 3rd to the major 3rd. That is the country sound.'},
  bluegrass:{n:'Bluegrass',g:'Country and folk',feel:'country',bpm:150,key:'G',bars:'C C F C C C G C',scale:['C','majpent'],also:['blues','major'],tip:'Steady eighth notes with no holes. Start slow and use the speed trainer.'},
  folk:{n:'Folk',g:'Country and folk',feel:'folk',bpm:92,key:'D',bars:'C G Am F C G F C',scale:['C','major'],also:['majpent'],tip:'Play a melody someone could sing.'},
  celtic:{min:1,n:'Celtic reel',g:'Country and folk',feel:'folk',bpm:110,key:'D',bars:'Cm Bb Cm Bb Cm Eb Bb Cm',scale:['C','dorian'],also:['minpent'],tip:'Two chords a tone apart make the Celtic colour. Repeat a phrase, then change its ending.'},
  samba:{n:'Samba',g:'Latin',feel:'samba',bpm:104,key:'D',bars:'Cmaj7 C#dim7 Dm7 G7',scale:['C','major'],also:['majpent'],tip:'Feel two big beats in each bar and play light notes between them.'},
  salsa:{min:1,n:'Salsa',g:'Latin',feel:'salsa',bpm:170,key:'C',bars:'Cm7 Fm7 G7 Cm7',scale:['C','harmmin'],also:['minpent','minor'],tip:'The bass arrives early, before beat one. Do not wait for it. Count.'},
  chacha:{min:1,n:'Cha-cha-chá',g:'Latin',feel:'salsa',bpm:120,key:'A',bars:'Cm7 F7 Cm7 F7',scale:['C','dorian'],also:['minpent','blues'],tip:'Short phrases that dance. End them on beat four.'},
  tango:{min:1,n:'Tango',g:'Latin',feel:'tango',bpm:116,key:'A',bars:'Cm G7 G7 Cm Fm Cm G7 Cm',scale:['C','harmmin'],also:['minor'],tip:'Every beat is firm. Contrast sharp short notes with one long singing note.'},
  flam:{fl:1,n:'Flamenco',g:'World',feel:'flam',bpm:112,key:'E',bars:'Fm Eb Db C',scale:['C','hijaz'],also:['phrygian'],tip:'Four chords walk down to home. Save your strongest phrase for the last one.'},
  arab:{fl:1,n:'Arabic Hijaz groove',g:'World',feel:'arab',bpm:100,key:'D',bars:'C Db C Bbm',scale:['C','hijaz'],also:['phrygian'],tip:'The wide step between the 2nd and 3rd notes is the voice of Hijaz. Lean on it.'},
  nahawand:{min:1,n:'Arabic Nahawand ballad',g:'World',feel:'arab',bpm:84,key:'C',bars:'Cm Fm G7 Cm',scale:['C','harmmin'],also:['minor'],tip:'Decorate long notes with a quick note above. Sing it first, then play it.'},
  highlife:{n:'African highlife',g:'World',feel:'samba',bpm:112,key:'C',bars:'C F C G',scale:['C','majpent'],also:['major'],tip:'Small bright patterns that repeat and lock with the drums.'},
  reggae:{min:1,n:'Reggae',g:'World',feel:'reggae',bpm:76,key:'A',bars:'Cm7 Fm7 Cm7 Gm7',scale:['C','minpent'],also:['minor','dorian'],tip:'The chords fall on beats two and four. Beat one can stay empty.'},
  ska:{n:'Ska',g:'World',feel:'reggae',bpm:132,key:'C',bars:'C Am F G',scale:['C','majpent'],also:['major'],tip:'Happy and bouncing. Keep every note short.'},
  disco:{min:1,n:'Disco',g:'Electronic and hip hop',feel:'house',bpm:116,key:'A',bars:'Cm7 Cm7 Fm7 Fm7 Abmaj7 Gm7 Fm7 G7',scale:['C','minor'],also:['minpent','dorian'],tip:'Octaves and short sixteenth notes make people dance.'},
  house:{min:1,n:'Deep house',g:'Electronic and hip hop',feel:'house',bpm:122,key:'F',bars:'Cm7 Ebmaj7 Fm7 Abmaj7',scale:['C','minor'],also:['minpent'],tip:'Repeat one tiny idea for a long time and change one note.'},
  lofi:{n:'Lo-fi',g:'Electronic and hip hop',feel:'lofi',bpm:76,key:'C',bars:'Dm9 G13 Cmaj9 A7#9',scale:['C','major'],also:['majpent'],tip:'Relaxed and late. A wrong note played softly can sound right here.'},
  hiphop:{min:1,n:'Hip hop',g:'Electronic and hip hop',feel:'lofi',bpm:90,key:'D',bars:'Cm7 Abmaj7 Fm7 G7',scale:['C','minpent'],also:['minor','blues'],tip:'Think like a sampler: one strong two-bar phrase that loops.'},
  modal:{min:1,n:'Modal jazz',g:'Jazz',feel:'swing',bpm:132,key:'D',bars:'Cm7 Cm7 Cm7 Cm7 Dbm7 Dbm7 Cm7 Cm7',scale:['C','dorian'],also:['minpent'],tip:'One chord for a long time. When it climbs a half step, move your whole idea up with it.'},
  ballad:{n:'Jazz ballad',g:'Jazz',feel:'ballad',bpm:66,key:'Eb',bars:'Cmaj7 Am7 Dm7 G7 Em7 A7 Dm7 G7',scale:['C','major'],also:['majpent'],tip:'Every note is heard. Choose fewer and give each one a beautiful sound.'},
  gypsy:{min:1,n:'Gypsy jazz',g:'Jazz',feel:'gypsy',bpm:160,key:'A',bars:'Cm6 Cm6 Fm6 Fm6 G7 G7 Cm6 G7',scale:['C','harmmin'],also:['melmin'],tip:'Climb the notes of the chord and step into them from a half step below.'}
};
// The student's own chords: kept out of the list of styles.
Object.defineProperty(JAMS, 'mine', {writable: true, value: {n:'My song', feel:'rock', bpm:90, key:'C', base:'C', bars:'C G Am F', scale:['C','major'], also:['majpent','minpent','minor','blues'], tip:'Your chords, with a full band.'}});
// Jazz forms for the studio: kept out of the style list, because the library has no lessons for them.
const AABA = (a, b) => [a, a, b, a].join(' '), RC = 'C6,A7 Dm7,G7 Em7,A7 Dm7,G7 C6,C7 F6,Fm6 C6,G7 C6', FORMS = {
  jm7:{f:1,min:1,n:'One chord: minor 7',g:'First tracks',feel:'swing',bpm:100,key:'D',bars:'Cm7 Cm7 Cm7 Cm7',scale:['C','dorian'],also:['minpent'],tip:'Nothing changes, so you can hear every note against one chord. Start here.'},
  j7:{f:1,n:'One chord: dominant 7',g:'First tracks',feel:'swing',bpm:100,key:'G',bars:'C7 C7 C7 C7',scale:['C','mixo'],also:['bebop','blues'],tip:'The third and the flat seventh give this chord its tension. Land on one of them.'},
  jlong:{f:1,n:'Long ii–V–I',g:'First tracks',feel:'swing',bpm:110,key:'C',bars:'Dm7 Dm7 G7 G7 Cmaj7 Cmaj7 Cmaj7 Cmaj7',scale:['C','major'],also:['chord'],tip:'Two bars for each chord. Time to think, breathe and hear the change.'},
  jback:{f:1,n:'Backdoor ii–V',g:'First tracks',feel:'swing',bpm:116,key:'C',bars:'Fm7 Bb7 Cmaj7 Cmaj7',scale:['C','chord'],also:['major'],tip:'It comes home from a tone below. The change from Ab to G, in the key of C, is the beautiful moment.'},
  jturn:{f:1,n:'Turnaround',g:'First tracks',feel:'swing',bpm:116,key:'Bb',bars:'Cmaj7,Am7 Dm7,G7',scale:['C','major'],also:['chord','majpent'],tip:'Two chords in each bar, round and round. It is the end of many tunes.'},
  jtri:{f:1,n:'Tritone substitute',g:'First tracks',feel:'swing',bpm:108,key:'C',bars:'Dm7 Db7 Cmaj7 Cmaj7',scale:['C','chord'],also:['major'],tip:'The V chord is swapped for the one a half step above home, so the bass walks straight down.'},
  jbird:{f:1,n:'Bebop blues',g:'Blues for jazz players',feel:'swing',bpm:132,key:'F',bars:'Cmaj7 Bm7b5,E7b9 Am7,D7 Gm7,C7 F7 Fm7,Bb7 Em7,A7 Ebm7,Ab7 Dm7 G7 C6,A7 Dm7,G7',scale:['C','chord'],also:['blues'],tip:'Twelve bars full of ii–Vs. Learn the third of every chord first.'},
  jminb:{f:1,min:1,n:'Minor jazz blues',g:'Blues for jazz players',feel:'swing',bpm:120,key:'C',bars:'Cm7 Fm7 Cm7 Cm7 Fm7 Fm7 Cm7 Cm7 Ab7 G7 Cm7 Dm7b5,G7b9',scale:['C','chord'],also:['minpent','blues','dorian'],tip:'Deep and serious. Bars 9 and 10 are the high point of every chorus.'},
  jfifths:{f:1,n:'Falling fifths, 16 bars',g:'Long forms',feel:'swing',bpm:120,key:'Bb',bars:'Dm7 G7 Cmaj7 Fmaj7 Bm7b5 E7b9 Am7 Am7 Bm7b5 E7b9 Am7 Am7 Dm7 G7 Cmaj7 E7b9',scale:['C','chord'],also:['major'],tip:'First home in major, then in its relative minor. Many famous standards are built this way.'},
  jrc:{f:1,n:'Rhythm changes, 32 bars',g:'Long forms',feel:'swing',bpm:150,key:'Bb',bars:AABA(RC,'E7 E7 A7 A7 D7 D7 G7 G7'),scale:['C','chord'],also:['major','blues'],tip:'The big test of bebop: A, A, bridge, A. Loop the bridge alone until it is easy.'},
  jmod:{f:1,min:1,n:'Modal, 32 bars',g:'Long forms',feel:'swing',bpm:136,key:'D',bars:AABA(Array(8).fill('Cm7').join(' '),Array(8).fill('Dbm7').join(' ')),scale:['C','chord'],also:['dorian'],tip:'Sixteen bars of one chord, eight a half step higher, then back. Do not get lost: count the eights.'},
  jbossa:{f:1,min:1,n:'Minor bossa, 16 bars',g:'Long forms',feel:'bossa',bpm:132,key:'C',bars:'Cm7 Cm7 Fm7 Fm7 Dm7b5 G7b9 Cm7 Cm7 Ebm7 Ab7 Dbmaj7 Dbmaj7 Dm7b5 G7b9 Cm7 Dm7b5,G7b9',scale:['C','chord'],also:['minor','harmmin'],tip:'In the third line the music moves to a new key, a half step up. Prepare it one bar early.'},
  jbal:{f:1,n:'Ballad, 16 bars',g:'Long forms',feel:'ballad',bpm:62,key:'Eb',bars:'Cmaj7 Am7 Dm7 G7 Em7 A7 Dm7 G7 Fmaj7 Fm6 Em7 A7 Dm7 G7 C6 Dm7,G7',scale:['C','chord'],also:['major'],tip:'Slow is harder than fast. Give every note a beginning, a middle and an end.'},
  jfunk:{f:1,min:1,n:'Jazz funk vamp',g:'Modern',feel:'funk',bpm:96,key:'A',bars:'Cm9 F13 Cm9 F13',scale:['C','dorian'],also:['minpent','chord'],tip:'Short notes, long silences. Lock with the snare drum.'},
  jcyc:{f:1,n:'ii–V–I through all twelve keys',g:'Modern',feel:'swing',bpm:104,key:'C',bars:'Dm7,G7 Cmaj7 Gm7,C7 Fmaj7 Cm7,F7 Bbmaj7 Fm7,Bb7 Ebmaj7 Bbm7,Eb7 Abmaj7 Ebm7,Ab7 Dbmaj7 G#m7,C#7 F#maj7 C#m7,F#7 Bmaj7 F#m7,B7 Emaj7 Bm7,E7 Amaj7 Em7,A7 Dmaj7 Am7,D7 Gmaj7',scale:['C','chord'],also:[],tip:'A new key every two bars. Take one lick through all of them, slowly.'},
  jthird:{f:1,n:'Thirds cycle',g:'Modern',feel:'swing',bpm:112,key:'C',bars:'Cmaj7,Eb7 Abmaj7,B7 Emaj7,G7 Cmaj7',scale:['C','chord'],also:[],tip:'Three keys, a major third apart. Learn it at half speed with chord notes only.'}
};
for (const k in FORMS) Object.defineProperty(JAMS, k, {value: FORMS[k]});
const transpose = (name, from, to) => { const c = M.parseChord(name); return M.move(c.root, from, to) + c.q; };
const flatKey = (key, minor) => minor ? ['C','F','G','D','Bb','Eb','Ab','Db'].includes(key) : ['F','Bb','Eb','Ab','Db'].includes(key);
const chart = (id, key) => {
  const j = JAMS[id];
  const flats = flatKey(key, j.min || j.fl); let t = 0; const out = [];
  j.bars.split(' ').forEach((b, bar) => { const cs = b.split(','); cs.forEach(c => { out.push({name: transpose(c, j.base || 'C', key), bar, t, len: 4/cs.length}); t += 4/cs.length; }); });
  return {chords: out, beats: t, bars: t / 4, flats};
};
const compGrip = name => {
  const v = M.voicings(name).filter(x => ['A','E','J'].includes(x.form) && x.base <= 14);
  return v.sort((a, b) => Math.abs(a.base - 5) - Math.abs(b.base - 5))[0];
};
const COMP = { // [beat, length, up?]
  rock:[[0,.9],[1,.45],[1.5,.4,1],[2.5,.4,1],[3,.45],[3.5,.4,1]], shuffle:[[1,.25],[3,.25]], slow:[[0,1.6],[2.5,.5,1],[3,.8]],
  funk:[[0,.15],[.75,.1,1],[1.5,.2],[2.25,.1,1],[2.5,.15],[3.75,.1,1]], bossa:[[0,.4],[1.5,.7],[3,.4],[3.5,.4]], swing:[[0,.5],[1.5,.4]],
  gospel:[[0,.9],[1.5,.4],[2,.9],[3.5,.4]], house:[[.5,.35],[1.5,.35],[2.5,.35],[3.5,.35]], lofi:[[0,1.4],[1.75,.4],[2.5,1.2]], soul:[[0,1.4],[1.5,.4,1],[2.5,1.2]],
  folk:[[0,.9],[1,.45],[1.5,.4,1],[2,.45],[2.5,.4,1],[3,.45],[3.5,.4,1]], country:[[1,.3],[3,.3]], reggae:[[1,.18],[3,.18]], samba:[[0,.3],[.75,.2,1],[1.5,.3],[2.5,.3],[3.25,.2,1]],
  salsa:[[0,.4],[.5,.3],[1.5,.4],[2.5,.4],[3.5,.4]], tango:[[0,.3],[1,.3],[2,.3],[3,.3]], gypsy:[[0,.35],[1,.18],[2,.35],[3,.18]], ballad:[[0,1.8],[2.5,1.2]], arab:[[0,.9],[2,.6],[3,.5]],
  flam:[[0,.4],[.5,.2,1],[1,.4],[1.5,.2,1],[2,.3],[2.5,.2],[3,.7]], metal:[[0,.2],[.5,.14],[.75,.14],[1,.2],[1.5,.14],[1.75,.14],[2,.2],[2.5,.14],[2.75,.14],[3,.8]]
};
const DRUM = {
  rock:{k:[0,2,2.5],s:[1,3],h:[0,.5,1,1.5,2,2.5,3,3.5]}, shuffle:{k:[0,2],s:[1,3],h:[0,.5,1,1.5,2,2.5,3,3.5]},
  slow:{k:[0,2],s:[1,3],r:[0,.5,1,1.5,2,2.5,3,3.5]}, funk:{k:[0,.75,2.5],s:[1,3],h:[0,.25,.5,.75,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3,3.25,3.75],o:[3.5]},
  bossa:{k:[0,1.5,2,3.5],h:[0,.5,1,1.5,2,2.5,3,3.5],c:[0,1.5,3]}, swing:{r:[0,1,1.5,2,3,3.5],h:[1,3],k:[0]},
  gospel:{k:[0,2],s:[1,3],r:[0,.5,1,1.5,2,2.5,3,3.5]}, house:{k:[0,1,2,3],o:[.5,1.5,2.5,3.5],s:[1,3]}, lofi:{k:[0,1.75,2.5],s:[1,3],h:[0,.5,1,1.5,2,2.5,3,3.5]}, soul:{k:[0,2.5],s:[1,3],h:[0,.5,1,1.5,2,2.5,3,3.5]},
  folk:{k:[0,2],h:[.5,1,1.5,2.5,3,3.5]}, country:{k:[0,2],s:[1,3],h:[0,.5,1,1.5,2,2.5,3,3.5]}, reggae:{k:[2],c:[2],h:[0,.5,1,1.5,2,2.5,3,3.5]}, samba:{k:[0,.75,1,1.75,2,2.75,3,3.75],h:[0,.25,.5,.75,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3,3.25,3.5,3.75],c:[0,.75,1.5,2.5,3.25]},
  salsa:{c:[0,1.5,3],t:[0,1,2,2.5,3,3.5],k:[1.5,3]}, tango:{}, gypsy:{}, ballad:{r:[0,1,2,3],h:[1,3]}, arab:{k:[0,2],c:[.5,1.5,3],h:[1,2.5,3.5]}, flam:{c:[0,.5,1,1.5,2,2.5,3],k:[0,2]}, metal:{k:[0,.5,.75,1.5,1.75,2,2.5,2.75],s:[1,3],h:[0,1,2,3]}
};
const bassNote = p => 28 + M.mod(p - 28);
const bassLine = (feel, c, next) => {
  const r = bassNote(M.parseChord(c.name).p), q = M.QUALITIES[M.parseChord(c.name).q].i, third = r + (q[1] === 7 ? 12 : q[1]), fifth = r + (q[1] === 7 ? 7 : q[2]), sev = r + (q[3] || 12), nr = bassNote(M.parseChord(next.name).p);
  const L = {
    rock:[[0,r],[.5,r],[1,r],[1.5,r],[2,r],[2.5,r],[3,r],[3.5,fifth]], shuffle:[[0,r],[1,third],[2,fifth],[3,r+9]],
    slow:[[0,r],[1.5,r],[2,fifth],[3,third]], funk:[[0,r],[.75,r],[1.5,r+10],[1.75,r+12],[2.5,r],[3.25,fifth],[3.5,r+10]], bossa:[[0,r],[1.5,fifth],[2,fifth],[3.5,r]],
    swing: c.len === 2 ? [[0,r],[1, nr + (nr > r ? -1 : 1)]] : [[0,r],[1,third],[2,fifth],[3, nr + (nr > fifth ? -1 : 1)]]
  , gospel:[[0,r],[1.5,third],[2,fifth],[3,nr + (nr > r ? -1 : 1)]], house:[[0,r],[.5,r+12],[1,r],[1.5,r+12],[2,r],[2.5,r+12],[3,r],[3.5,r+12]], lofi:[[0,r],[1.75,fifth],[2.5,r]], soul:[[0,r],[1.5,fifth],[2,r+12],[3,fifth],[3.5,third]],
    folk:[[0,r],[2,fifth]], country:[[0,r],[2,fifth]], reggae:[[.5,r],[1,r],[2,third],[2.5,fifth],[3.5,r]], samba:[[0,r],[.75,fifth],[1,fifth],[1.75,r],[2,r],[2.75,fifth],[3,fifth],[3.75,r]],
    salsa:[[0,r],[1.5,fifth],[3,r+12]], tango:[[0,r],[1,r],[2,fifth],[3,r]], gypsy:[[0,r],[2,fifth]], ballad:[[0,r],[2,fifth],[3.5,sev]], arab:[[0,r],[.5,r],[1.5,fifth],[2,r],[3,fifth]], flam:[[0,r],[2,r],[3,r]],
    metal:[[0,r],[.5,r],[.75,r],[1,r],[1.5,r],[1.75,r],[2,r],[2.5,r],[2.75,r],[3,r]]
  }[feel];
  return L.filter(([t]) => t < c.len);
};
const UPRIGHT = ['swing','shuffle','slow','ballad','gypsy','tango','folk','country','bossa'], KEYS = ['gospel','house','lofi','soul','salsa','swing','ballad','arab'];
const build = (id, key, mix, onChord, inst = 'guitar', guitar = 'jazz') => {
  const j = JAMS[id], ch = chart(id, key), ev = [], bassAs = UPRIGHT.includes(j.feel) ? 'bass' : 'ebass', keys = inst !== 'piano' && KEYS.includes(j.feel); let last;
  ch.chords.forEach((c, i) => {
    const next = ch.chords[(i + 1) % ch.chords.length], grip = keys ? (last = Phrase.hands(c.name, 'rootless', last).rh) : M.midis(compGrip(c.name).frets);
    ev.push({t: c.t, show: () => onChord(i)});
    for (const [t, len, up] of COMP[j.feel]) if (t < c.len) ev.push({t: c.t + t, play: (at, spb, bus) => mix.chords && Sound.strum(grip, {at, dur: len * spb, vol: keys ? .4 : .34, up, bus, ...(keys ? {as: 'piano', spread: .004} : {as: guitar, ...(j.feel === 'metal' || id === 'hard' || id === 'punk' ? {tone: 'drive'} : {})})})});
    for (const [t, m] of bassLine(j.feel, c, next)) ev.push({t: c.t + t, play: (at, spb, bus) => mix.bass && Sound.note(m, {at, dur: spb * (j.feel === 'funk' ? .3 : .85), vol: .6, as: bassAs, bus})});
  });
  for (let b = 0; b < ch.bars; b++) for (const [d, ts] of Object.entries(DRUM[j.feel])) for (const t of ts)
    ev.push({t: b*4 + t, play: (at, spb, bus) => mix.drums && Sound.drum[d](at, t % 1 ? .65 : 1, bus)});
  return {events: ev, beats: ch.beats, swing: ['shuffle','slow','swing','gospel','lofi','ballad','gypsy'].includes(j.feel), need: [bassAs, keys ? 'piano' : guitar]};
};
globalThis.Jam = {FORMS, DRUM, JAMS, chart, build, compGrip, bassLine};
}
