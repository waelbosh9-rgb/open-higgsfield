// The composer. Pure functions: a song (plain JSON) goes in, note events come out.
// Same song in, same notes out, so playback, export and MIDI always agree.

export const KEYS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
export const MODES = { minor: "Minor", dorian: "Dorian", major: "Major" };
import { FILLS, GROOVES } from "./grooves.js";
export { GROOVES };
// Every drum that can be heard, and the one name that mutes or solos it.
import { LOOPS } from "./loops.js";
export { LOOPS };
export const DRUM_PARTS = { brk: "Drum loop", kick: "Kick", snare: "Snare", ghost: "Ghost snare", rim: "Rim", hat: "Hi-hat", open: "Open hat", ride: "Ride", crash: "Crash", tom: "Toms", shaker: "Shaker", perc: "Hand drums" };
export const partOf = (k) => (k.startsWith("tom") ? "tom" : k);
const drumHeard = (song) => { const only = Object.keys(DRUM_PARTS).filter((k) => song.solo?.[k]); return (k) => (k === "brk" ? !only.length || only.some((x) => LOOP_PARTS.includes(x)) : !song.mute?.[partOf(k)] && (!only.length || only.includes(partOf(k)))); };
// A real loop is stored as three recordings that run together. Each can be stopped, or taken over by your own pattern.
export const LOOP_PARTS = ["kick", "snare", "hat"];
export const fromLoop = (song, k) => !!LOOPS[song.brk] && LOOP_PARTS.includes(k) && !song.swap?.[k];
// The kick or the hats of a beat may come from another real loop: song.mix = { hat: "boomb7" }.
export const loopOf = (song, k) => LOOPS[song.mix?.[k]] ?? LOOPS[song.brk];
export function own(s, k) { if (fromLoop(s, k)) { s.swap = { ...s.swap, [k]: true }; s.drums[k] = [...loopOf(s, k).hits[k]]; } return s; }
// The parts a loaded song splits into. They live only while the page is open.
export const SONG_PARTS = { "s-vocals": "Song voice", "s-drums": "Song drums", "s-bass": "Song bass", "s-other": "Song music" };
export const LOADED = ["loop", ...Object.keys(SONG_PARTS)];
export const anySolo = (song) => TRACKS.some((t) => song.tracks[t].solo) || LOADED.some((k) => song.solo?.[k]);
export const forgetLoaded = (song, keep = []) => { if (!LOADED.some((k) => !keep.includes(k) && (song.mute?.[k] || song.solo?.[k] || song.ctl?.[k]))) return song; const s = { ...song, mute: { ...song.mute }, solo: { ...song.solo }, ctl: { ...song.ctl } }; for (const k of LOADED) if (!keep.includes(k)) { delete s.mute[k]; delete s.solo[k]; delete s.ctl[k]; } return s; };
export const LANES = { kick: "Kick", snare: "Snare", ghost: "Ghost snare", rim: "Rim", hat: "Hi-hat", open: "Open hat", ride: "Ride", shaker: "Shaker", perc: "Hand drums" };
// "Build your own kit": which drums each picker swaps out.
export const PARTS = { kick: { n: "Kick", l: ["kick"] }, snare: { n: "Snare", l: ["snare", "ghost", "rim"] }, cym: { n: "Hats and cymbals", l: ["hat", "open", "ride", "crash"] } };
const PART_OF = Object.fromEntries(Object.entries(PARTS).flatMap(([p, x]) => x.l.map((l) => [l, p])));
export const kitFor = (song, lane) => song.parts?.[lane] ?? song.parts?.[PART_OF[lane]] ?? song.tracks.drums.inst;
export const needs = (song) => [...new Set(TRACKS.filter((t) => song.tracks[t].on).flatMap((t) => (t === "drums" ? [song.tracks.drums.inst, ...Object.values(song.parts ?? {}), ...(LOOPS[song.brk] ? ["loops/" + song.brk, ...Object.values(song.mix ?? {}).map((id) => "loops/" + id)] : []), ...DRUM_LAYERS.map((k) => song.layer?.[k]).filter(Boolean)] : [song.tracks[t].inst, song.layer?.[t]].filter(Boolean))))];

const DRUM_LAYERS = ["kick", "snare", "ghost", "rim", "hat", "open", "ride", "shaker", "perc"];
export const TRACKS = ["drums", "bass", "keys", "lead", "pad"];
export const TRACK_NAMES = { drums: "Drums", bass: "Bass", keys: "Chords", lead: "Soloist", pad: "Layer" };
export const INSTRUMENTS = {
  drums: { "kit-studio": "Studio kit", "kit-seventies": "Big seventies kit", "kit-jazz": "Jazz club kit", "kit-brush": "Jazz brushes", "kit-sampler": "90s sampler kit", "kit-break": "Dusty funk break kit", "kit-dusty": "Warm boom bap kit", "kit-tight": "Tight cracking kit", "kit-ny": "New York street kit", "kit-slow": "Slow motion kit", "kit-reggae": "Roots reggae kit", "kit-rockers": "Rockers reggae kit", "kit-dance": "Dancehall kit", "kit-808": "808 machine", "kit-modern": "Modern trap kit", "kit-lofi": "Soft lo-fi kit", "kit-trap": "Hard trap kit", "kit-drill": "Drill kit", "kit-rage": "Rage kit", "kit-memphis": "Memphis cowbell kit", "kit-sudan": "Sudanese kit" },
  bass: { ebass: "Jazz Bass, fingers", brightbass: "Bright bass guitar", roundbass: "Round bass guitar", flatbass: "Flatwound reggae bass", upright: "Upright bass", sneakybass: "Late night double bass", ergobass: "Electric upright", fmbass: "90s keyboard bass", sub: "Sub bass", eight: "808 bass", hard808: "Hard 808", drill808: "Long drill 808" },
  keys: { piano: "Steinway grand", uprightpiano: "Upright piano", oldpiano: "Old honky-tonk piano", cp80: "Electric grand", rhodes: "Rhodes 1977", wurli: "Wurlitzer", skank: "Skank, two guitars", skankpiano: "Skank, guitars and piano", skankmute: "Skank, muted", guitar: "Clean guitar", nylon: "Nylon guitar", organ: "Rotary organ", vibes: "Vibraphone" },
  lead: { horns: "Horn section", strings: "String section", sax: "Tenor sax", mutetrumpet: "Muted trumpet", trumpet: "Trumpet", flute: "Flute", vibes: "Vibraphone", guitar: "Clean guitar", rhodes: "Rhodes 1977", piano: "Steinway piano", nylon: "Nylon guitar", organ: "Rotary organ", oud: "Oud", tanbur: "Tanbur", accordion: "Accordion" },
  pad: { strings: "String section", organ: "Rotary organ", rhodes: "Rhodes 1977", wurli: "Wurlitzer", uprightpiano: "Upright piano", horns: "Horn section" },
};
export const SHELVES = { // how the pickers group them
  drums: { "Real drum kits": 4, "Boom bap and rap": 6, Reggae: 3, "Machines and lo-fi": 3, Modern: 5 }, bass: { "Bass guitars": 4, "Upright basses": 3, Synth: 5 }, keys: { Pianos: 4, "Electric pianos": 2, "Reggae chop": 3, "Guitars, organ, vibes": 4 },
};
// What belongs in a hip hop beat. Hip hop styles only offer these; reggae styles offer everything.
export const HIPHOP = {
  drums: ["kit-studio", "kit-seventies", "kit-sampler", "kit-break", "kit-dusty", "kit-tight", "kit-ny", "kit-slow", "kit-808", "kit-modern", "kit-lofi", "kit-trap", "kit-drill", "kit-rage", "kit-memphis", "kit-sudan"],
  bass: ["ebass", "roundbass", "upright", "sneakybass", "fmbass", "sub", "eight", "hard808", "drill808"],
  keys: ["piano", "uprightpiano", "oldpiano", "rhodes", "wurli", "guitar", "vibes"],
  lead: ["horns", "strings", "sax", "mutetrumpet", "trumpet", "flute", "vibes", "guitar", "rhodes", "piano", "oud", "tanbur", "accordion"],
  pad: ["strings", "rhodes", "wurli", "uprightpiano", "organ", "horns"],
  line: ["bb", "street", "slow", "head", "sync", "pocket", "long", "eight"],
  comp: ["beat", "chop", "toll", "broken", "march", "hold", "push", "stab", "roll"],
  groove: ["Hip hop", "Soul", "Funk"],
};
export const isReggae = (style) => /eggae/.test(STYLES[style].group);
export const fits = (style, kind, k) => (isReggae(style) ? kind !== "groove" || k === "Reggae" : HIPHOP[kind].includes(k));
export const LINE_NAMES = { bb: "Boom bap loop", street: "Street", slow: "Slow and long", roots: "Roots reggae", ragga: "Ragga", head: "Head-nod", sync: "Syncopated", pocket: "Deep pocket", long: "Long notes", walk2: "Walking, half time", walk: "Walking", bossa: "Bossa", eight: "808 slides" };
export const COMP_NAMES = { beat: "With the kick", chop: "Sampler chops", toll: "Dark bells", broken: "Rolling notes", march: "Marching", hold: "Held chords", push: "Pushed chords", stab: "Stabs", charl: "Charleston", roll: "Rolled chords", bossa: "Bossa", skank: "Skank", skank2: "Double skank", dub: "Dub skank" };
const LEAD_RANGE = { oud: [46, 67], tanbur: [52, 72], accordion: [59, 79], horns: [55, 77], strings: [60, 82], organ: [60, 82], sax: [50, 74], mutetrumpet: [58, 82], trumpet: [57, 79], flute: [65, 90], vibes: [60, 84], guitar: [55, 79], rhodes: [62, 86], piano: [62, 86], nylon: [55, 79] };

/* ---------- random, repeatable ---------- */
export function hash(...n) {
  let h = 2166136261;
  for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; }
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.pick = (a) => a[Math.floor(f() * a.length)];
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  return f;
}
const newSeed = () => (Math.random() * 2 ** 31) | 0;
const mod12 = (n) => ((n % 12) + 12) % 12;

/* ---------- harmony ---------- */
// v: colour tones above the bass root. s: notes a soloist can lean on.
export const QUALITIES = {
  m: { n: "m", v: [0, 3, 7], s: [0, 3, 5, 7, 10] },
  M: { n: "", v: [0, 4, 7], s: [0, 2, 4, 7, 9] },
  sus4: { n: "sus4", v: [0, 5, 7], s: [0, 2, 5, 7, 9] },
  m7: { n: "m7", v: [3, 7, 10], s: [0, 2, 3, 5, 7, 10] },
  m9: { n: "m9", v: [3, 7, 10, 14], s: [0, 2, 3, 5, 7, 10] },
  m11: { n: "m11", v: [3, 10, 14, 17], s: [0, 2, 3, 5, 7, 10] },
  m6: { n: "m6", v: [3, 7, 9, 14], s: [0, 2, 3, 5, 7, 9] },
  mM9: { n: "m(maj9)", v: [3, 7, 11, 14], s: [0, 2, 3, 5, 7, 11] },
  maj7: { n: "maj7", v: [4, 7, 11], s: [0, 2, 4, 7, 9, 11] },
  maj9: { n: "maj9", v: [4, 7, 11, 14], s: [0, 2, 4, 7, 9, 11] },
  "69": { n: "6/9", v: [4, 7, 9, 14], s: [0, 2, 4, 7, 9] },
  "7": { n: "7", v: [4, 7, 10], s: [0, 2, 4, 7, 9, 10] },
  "9": { n: "9", v: [4, 7, 10, 14], s: [0, 2, 4, 7, 9, 10] },
  "13": { n: "13", v: [4, 10, 14, 21], s: [0, 2, 4, 7, 9, 10] },
  "7b9": { n: "7♭9", v: [4, 7, 10, 13], s: [0, 1, 4, 7, 8, 10] },
  alt: { n: "7alt", v: [4, 10, 15, 20], s: [0, 1, 3, 4, 8, 10] },
  sus: { n: "9sus", v: [5, 7, 10, 14], s: [0, 2, 5, 7, 9, 10] },
  m7b5: { n: "m7♭5", v: [3, 6, 10], s: [0, 3, 5, 6, 8, 10] },
  dim7: { n: "dim7", v: [3, 6, 9], s: [0, 2, 3, 6, 9] },
};
// Every chord the app writes is built only from notes of the key, so nothing sounds wrong together.
// Families: m, M, 7 and n (a minor chord whose ninth would leave the key). Levels: sevenths, ninths, (old saves), plain.
const COLOUR = { m: ["m7", "m9", "m9", "m"], M: ["maj7", "maj9", "maj9", "M"], 7: ["7", "9", "9", "M"], n: ["m7", "m7", "m7", "m"] };
export const CLEAN = ["m", "M", "sus4", "m7", "maj7", "7", "m9", "maj9", "9"];
const DEGREES = { minor: { 0: "m", 3: "M", 5: "m", 7: "n", 8: "M", 10: "7" }, dorian: { 0: "m", 2: "n", 3: "M", 5: "7", 7: "m", 10: "M" }, major: { 0: "M", 2: "m", 4: "n", 5: "M", 7: "7", 9: "m" } };
const KEYNOTES = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], major: [0, 2, 4, 5, 7, 9, 11] };
const PROGS = {
  minor: ["0m 8M 3M 107", "0m 5m 8M 107", "0m 107 8M 107", "0m 3M 8M 107", "0m 8M 5m 7n", "0m 5m 0m 7n", "8M 107 0m 0m", "5m 107 3M 8M", "0m 3M 5m 8M", "0m 7n 8M 5m"],
  dorian: ["0m 57 0m 57", "0m 57 10M 3M", "0m 10M 57 0m", "0m 3M 10M 57", "0m 10M 0m 57", "3M 10M 0m 0m"],
  major: ["0M 9m 2m 77", "0M 5M 0M 5M", "5M 77 9m 0M", "0M 4n 5M 77", "2m 77 0M 9m", "0M 9m 5M 77", "9m 5M 0M 77", "5M 0M 2m 77"],
};
const STREET = { minor: ["0m 0m 8M 7n", "0m 8M 0m 7n", "0m 0m 5m 8M", "0m 3M 8M 7n", "0m 8M 5m 7n", "0m 0m 0m 107", "0m 5m 8M 0m", "0m 8M 3M 107"] };
const ROOTS = {
  minor: ["0m 0m 107 107", "0m 5m 0m 5m", "0m 107 0m 107", "0m 8M 107 0m", "0m 0m 5m 7n", "0m 3M 107 5m", "0m 7n 0m 7n", "0m 107 8M 107"],
  major: ["0M 5M 0M 5M", "0M 9m 5M 77", "0M 0M 2m 5M", "0M 77 5M 5M", "0M 5M 77 5M", "0M 4n 5M 77"],
};
const CLUB = {
  minor: ["0m 5m 0m 5m", "0m 8M 5m 7n", "0m 3M 5m 7n", "0m 107 8M 107", "0m 8M 0m 107", "0m 5m 107 3M"],
  dorian: ["0m 57 0m 57", "0m 10M 0m 57", "0m 3M 10M 57"], major: ["0M 9m 2m 77", "0M 5M 0M 5M", "2m 77 0M 9m", "0M 4n 5M 77", "5M 0M 2m 77"],
};
const parseProg = (s, jazz) => s.split(" ").map((c) => { const [, r, f] = c.match(/^(\d+)(\D|7)$/); return { r: +r, q: COLOUR[f][jazz] }; });
export const chordRoot = (song, c) => mod12(song.key + c.r);
export const chordName = (song, c) => KEYS[chordRoot(song, c)].replace("b", "♭") + QUALITIES[c.q].n;

const pretty = (pc) => KEYS[mod12(pc)].replace("b", "♭");
export const chordNotes = (song, c) => [...new Set([0, ...QUALITIES[c.q].v])].sort((a, b) => a - b).map((i) => pretty(chordRoot(song, c) + i));
export const keyNotes = (song) => KEYNOTES[song.mode].map((i) => pretty(song.key + i));
export const inKey = (song, n) => KEYNOTES[song.mode].includes(mod12(n - song.key));
// The six chords that belong to the key, dressed to match the chosen colour.
export const fitting = (song) => Object.entries(DEGREES[song.mode]).map(([r, f]) => ({ r: +r, q: COLOUR[f][song.jazz] }));
export const progressions = (song) => [...new Set([...(STYLES[song.style].progs?.[song.mode] ?? []), ...PROGS[song.mode]])].map((p) => parseProg(p, song.jazz));
// Bass and solo notes outside both the key and the chord step down to the nearest one inside.
const tidy = (song, c, n) => { const ok = (x) => inKey(song, x) || mod12(x - chordRoot(song, c)) === 0 || QUALITIES[c.q].v.some((v) => mod12(v - x + chordRoot(song, c)) === 0); return ok(n) ? n : ok(n - 1) ? n - 1 : ok(n + 1) ? n + 1 : n; };

// Closest-hands voicings: each chord takes the inversion that moves least from the one before.
const voiceCache = new Map();
export function voicings(song) {
  const id = song.key + JSON.stringify(song.chords);
  if (voiceCache.has(id)) return voiceCache.get(id);
  let prev = null;
  const out = song.chords.map((c) => {
    const root = chordRoot(song, c), pcs = QUALITIES[c.q].v.map((i) => mod12(root + i));
    let best = null, score = Infinity;
    for (let low = 50; low <= 63; low++) {
      if (!pcs.includes(mod12(low))) continue;
      const notes = pcs.map((p) => low + mod12(p - low)).sort((a, b) => a - b);
      for (const v of [notes, drop2(notes)]) {
        if (v[0] < 48 || v.at(-1) > 77) continue;
        const mean = v.reduce((a, b) => a + b) / v.length;
        let s = Math.abs(mean - 62) * (prev ? 0.35 : 1);
        if (prev) s += v.reduce((a, n) => a + Math.min(...prev.map((p) => Math.abs(p - n))), 0) + Math.abs(v.at(-1) - prev.at(-1)) * 0.6;
        for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] === 1) s += 14; // two neighbouring notes rub: spread them out
        if (s < score) { score = s; best = v; }
      }
    }
    return (prev = best);
  });
  if (voiceCache.size > 40) voiceCache.clear();
  voiceCache.set(id, out);
  return out;
}
function drop2(n) { if (n.length < 4) return n; const v = [...n]; v[v.length - 2] -= 12; return v.sort((a, b) => a - b); }

/* ---------- styles ---------- */
// Drum rows: X loud, x medium, o soft, - whisper, . rest. 16 steps a bar; pairs give bars A and B.
const BS = "....X.......X...";
const D = (o) => o;
export const STYLES = {
  bbraw: { name: "Raw boom bap", group: "Boom bap", groove: ["Hip hop"], bpm: [84, 94], swing: [55, 59], loose: 26, jazz: 0, riff: true, hook: true, progs: CLUB, modes: ["minor", "minor", "dorian"], kit: ["kit-sampler", "kit-break", "kit-dusty"], bass: ["upright", "sneakybass", "ebass"], keys: ["oldpiano", "uprightpiano", "rhodes", "vibes"], lead: ["horns", "mutetrumpet", "strings"], comp: ["chop"], line: ["bb"], dens: 0,
    mix: { drums: 1.12, bass: 1.05, lead: 0.7 }, fx: { tone: 78, warmth: 30, wobble: 0, vinyl: 0, space: 14, duck: 22, echo: 5 }},
  bbsoul: { name: "Soul chops", group: "Boom bap", groove: ["Hip hop", "Soul"], bpm: [84, 96], swing: [55, 60], loose: 30, jazz: 1, riff: true, hook: true, progs: CLUB, modes: ["major", "major", "minor"], kit: ["kit-break", "kit-seventies", "kit-sampler"], bass: ["ebass", "roundbass"], keys: ["wurli", "uprightpiano", "rhodes"], lead: ["strings", "horns", "flute"], pad: { on: true, inst: "strings" }, comp: ["chop", "chop", "roll"], line: ["bb", "pocket"], dens: 0,
    mix: { drums: 1.08, lead: 0.7, pad: 0.7 }, fx: { tone: 86, warmth: 28, wobble: 0, vinyl: 0, space: 18, duck: 24, echo: 6 } },
  nystreet: { name: "NY street", group: "New York rap", groove: ["Hip hop"], bpm: [87, 95], swing: [53, 57], loose: 16, jazz: 3, riff: true, hook: true, progs: STREET, modes: ["minor"], kit: ["kit-ny", "kit-sampler", "kit-tight"], bass: ["ebass", "upright"], keys: ["uprightpiano", "piano", "oldpiano"], lead: ["strings", "horns", "mutetrumpet"], pad: { on: false, inst: "strings" }, comp: ["toll", "broken"], line: ["street"], dens: 0,
    mix: { drums: 1.1, bass: 1.15, lead: 0.7 }, fx: { tone: 86, warmth: 22, wobble: 0, vinyl: 0, space: 18, duck: 20, echo: 6 },
    sets: [
      { kick: ["X..x......X.....", "X..x..x...X....x"], snare: BS, hat: "x.o.x.o.x.o.x.o." },
      { kick: ["X.x.......X..x..", "X.x....x..X....."], snare: BS, hat: "x.x.x.x.x.x.x.x.", ghost: ".......-........" },
      { kick: ["X......x..X.....", "X.....x...X.x..."], snare: BS, hat: "x.o.x.oox.o.x.o.", open: "..............o." },
      { kick: ["X.........X.....", "X..x....X.X....."], snare: BS, hat: "x.o.x.o.x.o.x.oo", ghost: ".........-......" }] },
  nyslow: { name: "NY slow motion", group: "New York rap", groove: ["Hip hop"], bpm: [62, 72], swing: [52, 56], loose: 14, jazz: 3, riff: true, hook: true, progs: STREET, modes: ["minor"], kit: ["kit-slow"], bass: ["roundbass", "ebass"], keys: ["piano", "uprightpiano", "rhodes"], lead: ["strings", "mutetrumpet", "horns"], pad: { on: true, inst: "strings" }, comp: ["broken", "toll"], line: ["slow"], dens: 0,
    mix: { drums: 1.1, bass: 1.25, lead: 0.7, pad: 0.8 }, fx: { tone: 88, warmth: 18, wobble: 0, vinyl: 0, space: 34, duck: 25, echo: 18 },
    sets: [
      { kick: ["X.........X.....", "X.....x...X....."], snare: BS, hat: "x...o...x...o..." },
      { kick: ["X..x......X.....", "X..x......X..x.."], snare: BS, hat: "x.o.x.o.x.o.x.o." },
      { kick: ["X.......x.X.....", "X.......x.X....x"], snare: BS, hat: "x.o.x.o.x.o.xoo.", open: "......o........." }] },
  nyanthem: { name: "NY anthem", group: "New York rap", groove: ["Hip hop"], bpm: [82, 92], swing: [52, 56], loose: 14, jazz: 3, riff: true, hook: true, progs: STREET, modes: ["minor"], kit: ["kit-ny", "kit-seventies"], bass: ["ebass", "roundbass"], keys: ["piano", "uprightpiano"], lead: ["horns", "horns", "trumpet"], pad: { on: true, inst: "strings" }, comp: ["march", "toll"], line: ["street", "slow"], dens: 1,
    mix: { drums: 1.12, bass: 1.12, lead: 0.85, pad: 0.8 }, fx: { tone: 92, warmth: 20, wobble: 0, vinyl: 0, space: 26, duck: 20, echo: 8 },
    sets: [
      { kick: ["X..x..x...X.....", "X..x..x...X..x.."], snare: BS, hat: "x.x.x.x.x.x.x.x." },
      { kick: ["X.X.......X.x...", "X.X....x..X....."], snare: BS, hat: "x.o.x.o.x.o.x.o.", open: "..............o." }] },
  ragga: { name: "Raggamuffin", group: "Reggae", bpm: [80, 94], swing: [52, 56], loose: 14, jazz: 3, riff: true, hook: true, progs: ROOTS, modes: ["minor"], kit: ["kit-dance", "kit-rockers"], bass: ["roundbass", "flatbass", "brightbass"], keys: ["skank", "skankpiano", "uprightpiano"], lead: ["horns", "strings", "flute"], pad: { on: true, inst: "organ" }, comp: ["skank", "skank2"], line: ["ragga"], dens: 0, fill: "timbale",
    mix: { drums: 1.08, bass: 1.3, keys: 0.85, lead: 0.72, pad: 0.75 }, fx: { tone: 92, warmth: 14, wobble: 0, vinyl: 0, space: 18, duck: 18, echo: 24 },
    sets: [
      { kick: ["X.....x...X.....", "X.....x...X..x.."], snare: BS, hat: "x.o.x.o.x.o.x.o.", rim: "......o........." },
      { kick: ["X...X...X...X...", "X...X...X...X..."], snare: "...X..X....X..X.", hat: "..x...x...x...x." },
      { kick: ["X..x....X.......", "X..x....X.x....."], snare: BS, hat: "xoxoxoxoxoxoxoxo" },
      { kick: ["X.......x.X.....", "X..x......X....."], snare: BS, hat: "x.x.x.x.x.x.x.x.", perc: "...o..o....o..o." }] },
  roots: { name: "Modern roots", group: "Reggae", groove: ["Reggae"], bpm: [68, 80], swing: [55, 60], loose: 22, jazz: 3, riff: true, hook: true, progs: ROOTS, modes: ["minor", "major", "minor"], kit: ["kit-reggae", "kit-rockers", "kit-studio"], bass: ["flatbass", "roundbass"], keys: ["skank", "skankpiano", "cp80"], lead: ["horns", "sax", "flute"], pad: { on: true, inst: "organ" }, comp: ["skank", "skank2"], line: ["roots"], dens: 0, fill: "timbale",
    mix: { drums: 1.12, bass: 1.35, keys: 0.85, lead: 0.72, pad: 0.8 }, fx: { tone: 92, warmth: 16, wobble: 0, vinyl: 0, space: 22, duck: 0, echo: 22 },
    sets: [
      { kick: ["....X.......X...", "....X.......X..."], rim: "....X.......X...", hat: "x.xxx.xxx.xxx.xx" },
      { kick: ["....X.......X...", "....X.....o.X..."], rim: "....X.......X...", hat: "x.o.x.oox.o.x.oo", open: "..............o.", perc: "x..o....x..o...." },
      { kick: ["X...X...X...X...", "X...X...X...X..."], rim: "....X.......X...", hat: "o.x.o.x.o.x.o.x." },
      { kick: ["X.......X.......", "X.......X.x....."], snare: BS, hat: "x.x.x.x.x.x.x.x.", rim: "...........o...." }] },
  dub: { name: "Steppers dub", group: "Reggae", bpm: [68, 76], swing: [54, 58], loose: 16, jazz: 3, riff: true, hook: true, progs: ROOTS, modes: ["minor"], kit: ["kit-rockers", "kit-reggae"], bass: ["flatbass"], keys: ["skank", "skankpiano", "skankmute"], lead: ["horns", "flute", "sax"], pad: { on: true, inst: "organ" }, comp: ["dub", "skank"], line: ["roots", "ragga"], dens: 0, fill: "timbale",
    mix: { drums: 1.12, bass: 1.45, keys: 0.96, lead: 0.7, pad: 0.65 }, fx: { tone: 84, warmth: 20, wobble: 0, vinyl: 0, space: 34, duck: 0, echo: 52 },
    sets: [
      { kick: ["X...X...X...X...", "X...X...X...X..."], rim: "....X.......X...", hat: "..x...x...x...x." },
      { kick: ["X...X...X...X...", "X...X...X...X.x."], snare: BS, hat: "o.x.o.x.o.x.o.xx", perc: "...o..o........." }] },
  jzroots: { name: "Jazz roots", group: "Jazz reggae", groove: ["Reggae"], bpm: [66, 80], swing: [56, 61], loose: 24, jazz: 1, riff: true, progs: CLUB, modes: ["minor", "dorian", "major"], kit: ["kit-studio", "kit-rockers", "kit-reggae"], bass: ["flatbass", "upright"], keys: ["skankpiano", "skank"], lead: ["sax", "trumpet", "flute"], pad: { on: true, inst: "organ" }, comp: ["skank", "skank2"], line: ["roots"], dens: 1, fill: "timbale",
    mix: { bass: 1.15, keys: 0.95, pad: 0.8 }, fx: { tone: 94, warmth: 14, wobble: 0, vinyl: 0, space: 26, duck: 0, echo: 18 }, like: "roots" },
  jzlate: { name: "Late night jazz dub", group: "Jazz reggae", groove: ["Reggae"], bpm: [62, 72], swing: [58, 63], loose: 30, jazz: 1, riff: true, progs: CLUB, modes: ["minor", "dorian"], kit: ["kit-brush", "kit-jazz"], bass: ["sneakybass", "flatbass"], keys: ["skankmute", "skank", "skankpiano"], lead: ["mutetrumpet", "sax", "vibes"], pad: { on: true, inst: "rhodes" }, comp: ["skank", "dub"], line: ["roots"], dens: 1, fill: "timbale",
    mix: { bass: 1.15, pad: 0.85, drums: 1.25, keys: 0.85 }, fx: { tone: 88, warmth: 20, wobble: 0, vinyl: 0, space: 38, duck: 0, echo: 34 }, like: "roots" },
  jzpiano: { name: "Piano reggae", group: "Jazz reggae", groove: ["Reggae"], bpm: [70, 82], swing: [55, 60], loose: 22, jazz: 1, riff: true, progs: CLUB, modes: ["major", "minor"], kit: ["kit-studio", "kit-reggae"], bass: ["roundbass", "flatbass"], keys: ["piano", "uprightpiano", "cp80"], lead: ["sax", "flute", "horns"], pad: { on: true, inst: "organ" }, comp: ["skank", "skank2"], line: ["roots", "ragga"], dens: 1, fill: "timbale",
    mix: { bass: 1.12, pad: 0.75, keys: 0.85 }, fx: { tone: 96, warmth: 12, wobble: 0, vinyl: 0, space: 24, duck: 0, echo: 14 }, like: "roots" },
  jzska: { name: "Ska jazz", group: "Jazz reggae", bpm: [112, 126], swing: [55, 59], loose: 16, jazz: 0, riff: true, progs: CLUB, modes: ["minor", "major", "dorian"], kit: ["kit-studio", "kit-jazz"], bass: ["upright", "ergobass"], keys: ["skankpiano", "uprightpiano"], lead: ["trumpet", "sax", "horns"], pad: { on: false, inst: "horns" }, comp: ["skank"], line: ["walk"], dens: 1, fill: "timbale",
    mix: { bass: 1.1 }, fx: { tone: 96, warmth: 14, wobble: 0, vinyl: 0, space: 20, duck: 0, echo: 6 },
    sets: [{ kick: ["....X.......X...", "....X.......X..."], snare: BS, hat: "x.x.x.x.x.x.x.x.", rim: "..............o." }, { kick: ["X...X...X...X...", "X...X...X...X..."], snare: BS, hat: "..x...x...x...x." }] },
  boombap: { group: "Boom bap", name: "Jazz boom bap", groove: ["Hip hop"], bpm: [86, 94], swing: [57, 61], loose: 30, modes: ["minor", "minor", "dorian"], kit: ["kit-dusty", "kit-sampler", "kit-break"], bass: ["upright", "sneakybass"], keys: ["rhodes", "piano", "vibes", "uprightpiano"], lead: ["mutetrumpet", "sax", "flute"], comp: ["hold", "push", "stab"], line: ["head", "sync", "head"], dens: 0,
    fx: { tone: 84, warmth: 24, wobble: 0, vinyl: 0, space: 20, duck: 20, echo: 5 },
    drums: D({ kick: ["X.....x...X.....", "X..x......X....x", "X......x..X.....", "X.x.......X..x..", "X.........xX...."], snare: [BS], ghost: [".......-.-......", ".......-.......-", "................"], hat: ["x.o.x.o.x.o.x.o.", "x.oox.o.x.o.x.oo", "x.o.x.o.x.oox.o."], open: ["................", "..............o."] }) },
  golden: { group: "Boom bap", name: "Golden-age jazz rap", groove: ["Hip hop"], bpm: [94, 102], swing: [58, 63], loose: 25, modes: ["dorian", "minor"], kit: ["kit-dusty", "kit-tight", "kit-seventies"], bass: ["upright", "ebass"], keys: ["rhodes", "piano", "guitar", "wurli"], lead: ["sax", "trumpet", "mutetrumpet"], comp: ["push", "stab", "chop"], line: ["bb", "sync", "head"], dens: 1,
    fx: { tone: 90, warmth: 20, wobble: 0, vinyl: 0, space: 20, duck: 15, echo: 5 },
    drums: D({ kick: ["X.x.......X.....", "X......x.xX.....", "X.x....x..X..x..", "X..x...x..X....."], snare: [BS], ghost: [".......-.-.....-", ".......-..-....."], hat: ["x.x.x.x.x.x.x.x.", "x.xox.x.x.xox.x."], ride: ["................", "x...x..ox...x..o"], open: ["......o.........", "................"] }) },
  lofi: { group: "Jazz hip hop", name: "Lo-fi study", groove: ["Hip hop"], bpm: [72, 84], swing: [56, 61], loose: 45, modes: ["major", "minor", "major"], kit: ["kit-lofi"], bass: ["upright", "sneakybass"], keys: ["rhodes", "oldpiano", "uprightpiano"], lead: ["flute", "vibes", "guitar", "mutetrumpet"], comp: ["hold", "roll", "push"], line: ["long", "head"], dens: 0,
    fx: { tone: 66, warmth: 38, wobble: 14, vinyl: 14, space: 30, duck: 30, echo: 6 },
    drums: D({ kick: ["X......x..x.....", "X.........x.....", "X..x......x....."], snare: [BS], ghost: ["................", ".........-......"], hat: ["o.o.x.o.o.o.x.o.", "x.-.o.-.x.-.o.-o"], shaker: ["................", "..o...o...o...o."] }) },
  drunk: { group: "Jazz hip hop", name: "Off-grid soul", groove: ["Hip hop", "Soul"], bpm: [84, 94], swing: [54, 58], loose: 90, modes: ["dorian", "major", "minor"], kit: ["kit-studio", "kit-dusty", "kit-seventies"], bass: ["roundbass", "ebass"], keys: ["rhodes", "wurli", "piano"], lead: ["vibes", "guitar", "sax", "flute"], comp: ["push", "stab", "roll"], line: ["sync", "pocket"], dens: 0,
    mix: { drums: 1.25, keys: 0.9 }, fx: { tone: 86, warmth: 28, wobble: 4, vinyl: 0, space: 22, duck: 30, echo: 8 },
    drums: D({ kick: ["X..x...x.xX.....", "X......X..x..x..", "X.x....x...X...x", "X....x.x..X....."], snare: [BS], ghost: [".......-.-....-.", "..-....-.....-.-"], hat: ["x.x.x.x.x.x.x.x.", "x.xxx.x.x.xxx.x."] }) },
  smoky: { retired: true, group: "Jazz hip hop", name: "Smoky ballad", bpm: [66, 76], swing: [60, 66], loose: 40, modes: ["minor", "minor", "major"], kit: ["kit-brush", "kit-jazz"], bass: ["sneakybass", "upright"], keys: ["piano", "piano", "rhodes"], lead: ["sax", "mutetrumpet"], comp: ["hold", "roll", "charl"], line: ["long", "walk2"], dens: 1,
    fx: { tone: 90, warmth: 16, wobble: 0, vinyl: 0, space: 38, duck: 0, echo: 4 },
    drums: D({ kick: ["x.........o.....", "x......o........"], rim: ["....x.......x..."], ghost: ["..........-.....", ".......-........"], ride: ["x...x..ox...x..o", "x...x...x...x..o"] }) },
  swing: { retired: true, group: "Jazz hip hop", name: "Swinging walk", groove: ["Jazz"], bpm: [88, 100], swing: [64, 67], loose: 20, modes: ["minor", "dorian", "major"], kit: ["kit-jazz", "kit-brush"], bass: ["upright", "sneakybass"], keys: ["piano", "uprightpiano", "guitar"], lead: ["sax", "trumpet", "vibes"], comp: ["charl", "stab"], line: ["walk"], dens: 2,
    fx: { tone: 96, warmth: 12, wobble: 0, vinyl: 0, space: 26, duck: 0, echo: 0 },
    drums: D({ kick: ["X.....o...x.....", "X.......x..o...."], snare: [BS, "....X.......X..o"], ghost: [".......-.-......", "..-....-......-."], ride: ["x...x..ox...x..o"], hat: ["....x.......x..."] }) },
  bossa: { retired: true, group: "Jazz hip hop", name: "Bossa hop", bpm: [82, 94], swing: [51, 55], loose: 25, modes: ["major", "minor", "dorian"], kit: ["kit-studio", "kit-jazz", "kit-brush"], bass: ["upright", "roundbass"], keys: ["nylon", "piano", "rhodes"], lead: ["flute", "vibes", "sax"], comp: ["bossa"], line: ["bossa"], dens: 0,
    fx: { tone: 94, warmth: 16, wobble: 0, vinyl: 0, space: 24, duck: 10, echo: 4 },
    drums: D({ kick: ["X..x....X..x....", "X..x...xX......."], snare: [BS], rim: ["x..x..x...x..x..", "..x..x..x..x..x."], shaker: ["xoooxoooxoooxooo", "x.o.x.o.x.o.x.o."], perc: ["......o.......oo", "................"] }) },
  trap: { group: "Jazz hip hop", name: "Trap jazz", bpm: [136, 148], swing: [50, 52], loose: 10, modes: ["minor", "minor"], kit: ["kit-modern", "kit-808"], bass: ["eight"], keys: ["piano", "rhodes", "oldpiano", "vibes"], lead: ["sax", "mutetrumpet", "flute"], comp: ["hold", "roll"], line: ["eight"], dens: 0,
    fx: { tone: 94, warmth: 20, wobble: 0, vinyl: 0, space: 32, duck: 45, echo: 14 },
    drums: D({ kick: ["X.....x...x.....", "X..x..........x.", "X.........X..x.."], snare: ["........X......."], hat: ["x.x.x.x.x.x.x.x.", "x.x.x.xxx.x.xxxx", "x.x.xxx.x.x.x.x."], open: ["................", "..............x."] }) },
};
const VEL = { X: 1, x: 0.75, o: 0.5, "-": 0.32, ".": 0 };
const row = (s) => [...s].map((c) => VEL[c]);

// Right-hand rhythms: [step, length, velocity, roll, one note of the chord (10 and up: an octave higher)]
const COMP = {
  chop: [[[0, 3, 0.85], [3, 3, 0.62], [6, 4, 0.8], [11, 1.4, 0.55], [13, 2.6, 0.7]], [[0, 3, 0.85], [3, 3, 0.62], [6, 9, 0.8]], [[0, 6, 0.85], [6, 1.6, 0.6], [8, 2, 0.72], [10, 5.5, 0.82]], [[0, 6, 0.85], [6, 1.6, 0.6], [8, 1.6, 0.72], [10, 1.6, 0.8], [12, 3.5, 0.65]], [[0, 2, 0.8], [2, 5, 0.7], [8, 2, 0.8], [10, 5, 0.7]], [[0, 2, 0.8], [2, 7, 0.7], [11, 4.5, 0.75]]],
  toll: [[[0, 10, 0.85], [11, 4, 0.6]], [[0, 7, 0.85], [8, 7, 0.65]], [[0, 6, 0.85], [6, 2, 0.55], [10, 5, 0.7]], [[0, 15, 0.85]]],
  broken: [[[0, 6, 0.8, 0, 0], [2, 4, 0.55, 0, 1], [4, 4, 0.62, 0, 2], [6, 5, 0.72, 0, 10], [10, 3, 0.55, 0, 2], [12, 3, 0.6, 0, 1]], [[0, 6, 0.8, 0, 0], [2, 4, 0.55, 0, 1], [4, 4, 0.62, 0, 2], [6, 3, 0.72, 0, 11], [8, 4, 0.66, 0, 10], [12, 3, 0.58, 0, 2]],
    [[0, 3, 0.82, 0, 10], [3, 3, 0.62, 0, 2], [6, 2, 0.66, 0, 1], [8, 3, 0.74, 0, 10], [11, 4, 0.6, 0, 2]], [[0, 3, 0.82, 0, 11], [3, 3, 0.62, 0, 10], [6, 2, 0.66, 0, 2], [8, 7, 0.7, 0, 1]]],
  shadow: [[[0, 5, 0.85], [6, 2, 0.5, 0, 12], [8, 2, 0.55, 0, 11], [10, 5, 0.6, 0, 10]], [[0, 5, 0.85], [6, 2, 0.5, 0, 11], [8, 7, 0.6, 0, 10]]],
  march: [[[0, 3, 0.9], [4, 3, 0.65], [8, 3, 0.8], [12, 3, 0.65]], [[0, 3, 0.9], [4, 3, 0.65], [8, 3, 0.8], [11, 1.5, 0.6], [14, 1.5, 0.7]]],
  skank: [[[2, 1.3, 0.8], [6, 1.3, 0.88], [10, 1.3, 0.8], [14, 1.3, 0.88]], [[2, 1.3, 0.8], [6, 1.3, 0.88], [10, 1.3, 0.8], [14, 1.3, 0.88]]],
  skank2: [[[2, 1.1, 0.85], [6, 1.1, 0.8], [7, 0.8, 0.55], [10, 1.1, 0.85], [14, 1.1, 0.8]], [[2, 1.1, 0.85], [6, 1.1, 0.8], [10, 1.1, 0.85], [14, 1.1, 0.8], [15, 0.8, 0.55]]],
  dub: [[[2, 1.3, 0.85], [6, 1.3, 0.85]], [[2, 1.3, 0.85], [10, 1.3, 0.8]]],
  hold: [[[0, 15, 0.8, 1]], [[0, 9, 0.8, 1], [10, 5, 0.6]]],
  push: [[[0, 6, 0.8], [7, 8, 0.7]], [[0, 5, 0.8], [6, 3, 0.55], [10, 5, 0.7]], [[2, 4, 0.65], [7, 8, 0.8]]],
  stab: [[[0, 2, 0.85], [3, 2, 0.6], [10, 3, 0.75]], [[2, 2, 0.8], [6, 2, 0.6], [11, 3, 0.75]], [[0, 3, 0.85], [6, 1.5, 0.6], [14, 2, 0.6]]],
  charl: [[[0, 3, 0.8], [6, 5, 0.7]], [[4, 2, 0.6], [10, 5, 0.75]], [[2, 3, 0.7], [8, 2, 0.55], [14, 2, 0.6]]],
  roll: [[[0, 14, 0.75, 2]], [[0, 8, 0.75, 2], [8, 7, 0.6, 1]]],
  bossa: [[[0, 2, 0.75], [3, 3, 0.65], [6, 2, 0.6], [10, 3, 0.7], [13, 2, 0.6]], [[0, 3, 0.75], [4, 2, 0.6], [7, 3, 0.7], [12, 3, 0.65]]],
};
// Bass lines: [step, role, length, velocity]. R root, 5 fifth, 4 fourth, 8 octave, 7 seventh, 3 third, A approach to next root.
// L5 and L7 sit below the root when the instrument can reach. Riff styles read the bank in pairs: bar one, bar two.
const BASS = {
  bb: [[[0, "R", 2.6, 1], [3, "R", 2, 0.8], [6, "5", 1.8, 0.75], [10, "R", 2.6, 0.95], [13, "L7", 2.2, 0.78]], [[0, "R", 2.6, 1], [3, "R", 2, 0.8], [7, "3", 1.6, 0.72], [10, "4", 1.8, 0.85], [12, "5", 1.8, 0.8], [14, "A", 1.6, 0.8]],
    [[0, "R", 5.4, 1], [6, "8", 1.4, 0.7], [8, "7", 1.7, 0.78], [10, "R", 4.5, 0.95]], [[0, "R", 5.4, 1], [7, "R", 1, 0.62], [10, "3", 1.8, 0.88], [12, "2", 1.8, 0.8], [14, "A", 1.8, 0.8]],
    [[0, "R", 1.6, 1], [2, "R", 3.6, 0.85], [8, "5", 1.7, 0.75], [10, "7", 1.7, 0.85], [12, "8", 3, 0.85]], [[0, "R", 1.6, 1], [2, "R", 3.6, 0.85], [10, "R", 2, 0.92], [13, "L5", 2.4, 0.8]]],
  street: [[[0, "R", 3, 1], [3, "R", 3, 0.8], [10, "R", 4, 0.95]], [[0, "R", 3, 1], [3, "R", 3, 0.8], [10, "L7", 2, 0.85], [13, "L5", 2.5, 0.8]],
    [[0, "R", 6, 1], [7, "R", 1.5, 0.7], [10, "R", 2, 0.95], [12, "3", 3, 0.8]], [[0, "R", 6, 1], [7, "R", 1.5, 0.7], [10, "5", 2, 0.9], [12, "4", 1.5, 0.8], [14, "3", 1.8, 0.8]],
    [[0, "R", 9, 1], [10, "R", 5, 0.9]], [[0, "R", 7, 1], [8, "L7", 2, 0.8], [10, "R", 5, 0.95]]],
  slow: [[[0, "R", 9.5, 1], [10, "R", 5.5, 0.9]], [[0, "R", 9.5, 1], [10, "L7", 3, 0.85], [13, "L5", 2.7, 0.85]],
    [[0, "R", 5.5, 1], [6, "3", 3.5, 0.82], [10, "R", 5.5, 0.95]], [[0, "R", 5.5, 1], [6, "5", 3.5, 0.82], [10, "4", 2.7, 0.85], [13, "3", 2.7, 0.8]],
    [[0, "R", 14, 1]], [[0, "R", 7.5, 1], [8, "R", 1.8, 0.7], [10, "L5", 5, 0.9]]],
  roots: [[[0, "R", 1.7, 0.95], [2, "R", 1.7, 0.8], [4, "5", 3, 0.95], [8, "R", 1.7, 0.9], [10, "3", 1.7, 0.8], [12, "5", 3, 0.95]], [[0, "R", 1.7, 0.95], [2, "R", 1.7, 0.8], [4, "5", 3, 0.95], [8, "4", 1.7, 0.85], [10, "3", 1.7, 0.8], [12, "R", 3, 0.95]],
    [[2, "R", 1.6, 0.85], [4, "R", 3.5, 1], [10, "L7", 1.7, 0.8], [12, "R", 3.5, 0.95]], [[2, "R", 1.6, 0.85], [4, "R", 3.5, 1], [8, "3", 1.7, 0.85], [10, "4", 1.7, 0.85], [12, "5", 3.5, 0.95]],
    [[0, "R", 3.6, 1], [4, "L5", 2.6, 0.9], [7, "L7", 1, 0.7], [8, "R", 3.6, 0.95]], [[0, "R", 3.6, 1], [4, "3", 1.7, 0.85], [6, "4", 1.7, 0.85], [8, "5", 5, 0.95]],
    [[0, "R", 1.7, 1], [3, "R", 1, 0.7], [4, "3", 1.7, 0.9], [6, "R", 1.7, 0.8], [10, "L5", 1.7, 0.85], [12, "L7", 1.7, 0.85], [14, "R", 1.7, 0.8]], [[0, "R", 5, 1], [10, "5", 1.7, 0.85], [12, "3", 1.7, 0.85], [14, "R", 1.7, 0.8]]],
  ragga: [[[0, "R", 2.7, 1], [3, "R", 2.7, 0.85], [6, "R", 1.7, 0.85], [10, "3", 1.7, 0.85], [12, "R", 3, 0.9]], [[0, "R", 2.7, 1], [3, "R", 2.7, 0.85], [6, "L7", 1.7, 0.85], [10, "L5", 1.7, 0.85], [12, "L7", 3, 0.9]],
    [[0, "R", 1.7, 1], [2, "R", 0.9, 0.7], [3, "5", 2.6, 0.9], [6, "4", 1.7, 0.85], [8, "3", 1.7, 0.85], [10, "R", 4, 0.95]], [[0, "R", 1.7, 1], [2, "R", 0.9, 0.7], [3, "5", 2.6, 0.9], [6, "4", 1.7, 0.85], [8, "R", 5, 0.95]],
    [[0, "R", 5.5, 1], [6, "R", 1.7, 0.8], [8, "L7", 1.7, 0.85], [10, "R", 5, 0.95]], [[0, "R", 5.5, 1], [6, "3", 1.7, 0.85], [8, "4", 1.7, 0.85], [10, "3", 1.7, 0.85], [12, "R", 3, 0.9]]],
  head: [[[0, "R", 5, 1], [6, "R", 2, 0.7], [10, "5", 4, 0.85]], [[0, "R", 6, 1], [7, "8", 1.5, 0.6], [10, "7", 3, 0.8], [14, "A", 2, 0.7]], [[0, "R", 3, 1], [3, "R", 2, 0.65], [10, "R", 3, 0.85], [13, "5", 2, 0.7]]],
  sync: [[[0, "R", 3, 1], [3, "R", 3, 0.75], [7, "5", 2, 0.8], [10, "8", 3, 0.85], [14, "A", 2, 0.75]], [[0, "R", 2, 1], [2, "R", 2, 0.6], [7, "7", 3, 0.8], [10, "R", 3, 0.9], [13, "5", 1.5, 0.65], [15, "A", 1, 0.7]]],
  pocket: [[[0, "R", 4, 1], [7, "R", 1, 0.6], [9, "8", 1.5, 0.75], [11, "7", 3, 0.85]], [[0, "R", 5, 1], [9, "5", 1.5, 0.7], [11, "R", 2, 0.8], [15, "A", 1, 0.7]]],
  long: [[[0, "R", 9, 0.95], [10, "5", 5, 0.7]], [[0, "R", 13, 0.95], [14, "A", 2, 0.6]]],
  walk2: [[[0, "R", 7, 0.95], [8, "5", 5, 0.8], [14, "A", 2, 0.65]], [[0, "R", 4, 0.95], [4, "3", 4, 0.75], [8, "5", 4, 0.8], [12, "A", 4, 0.75]]],
  walk: [[[0, "R", 4, 0.95], [4, "3", 4, 0.8], [8, "5", 4, 0.85], [12, "A", 4, 0.8]], [[0, "R", 4, 0.95], [4, "5", 4, 0.8], [8, "8", 3, 0.85], [11, "8", 1, 0.5], [12, "A", 4, 0.8]], [[0, "R", 4, 0.95], [4, "2", 4, 0.75], [8, "3", 4, 0.85], [12, "A", 4, 0.8]]],
  bossa: [[[0, "R", 5, 0.95], [6, "5", 2, 0.7], [8, "5", 5, 0.85], [14, "R", 2, 0.65]], [[0, "R", 5, 0.95], [6, "R", 2, 0.65], [8, "5", 5, 0.85], [14, "A", 2, 0.65]]],
  eight: [[[0, "R", 9, 1], [10, "R", 5, 0.85]], [[0, "R", 5, 1], [6, "8", 3, 0.75], [10, "R", 6, 0.9]], [[0, "R", 13, 1], [14, "A", 2, 0.8]]],
};
// Solo phrases: [step, length]
const CELLS = [
  [[0, 3], [3, 3], [6, 6]], [[2, 2], [4, 2], [6, 1], [7, 7]], [[3, 1], [4, 3], [7, 3], [10, 6]], [[0, 2], [2, 1], [3, 3], [8, 5]],
  [[6, 2], [8, 2], [10, 1], [11, 5]], [[0, 6], [7, 1], [8, 2], [10, 5]], [[2, 1], [3, 1], [4, 2], [6, 2], [8, 2], [10, 6]], [[0, 10]],
  [[4, 1], [5, 1], [6, 2], [8, 6]], [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 1], [9, 1], [10, 5]],
];
const CONTOURS = [[2, 1, -1, -1, 2, -2, 1], [-1, -1, 2, 1, -2, -1, 1], [1, 1, 1, -2, -1, 1, -1], [3, -1, -1, -1, 2, -1, -1], [-2, 1, 1, 2, -1, -1, -1]];

const RIFFS = { bb: 1, street: 1, slow: 1, roots: 1, ragga: 1 };
// Two-bar hooks for rap and reggae: few notes, played the same way every time so they stick.
const HOOKS = [
  [[0, 3], [3, 3], [6, 8], [16, 3], [19, 3], [22, 8]], [[0, 6], [6, 2], [8, 7], [22, 2], [24, 7]], [[4, 2], [6, 2], [8, 6], [20, 2], [22, 2], [24, 6]],
  [[0, 2], [2, 2], [4, 4], [10, 5], [16, 2], [18, 2], [20, 10]], [[0, 12], [12, 4], [16, 14]], [[2, 2], [6, 2], [10, 2], [12, 4], [18, 2], [22, 9]],
];
const TURNS = [[-1, -1, 3, -1, -1, 2], [1, 1, -2, 1, -1, -1], [2, -1, -1, 2, -1, -1], [0, -1, 1, 0, -1, -2], [-1, 2, -1, -1, 0, -1]];

/* ---------- song form ---------- */
export const SECTIONS = {
  intro: { name: "Intro", drums: 0, bass: 0, keys: 1, lead: 1, pad: 0 },
  verse: { name: "Verse", drums: 1, bass: 1, keys: 1, lead: 0.4, pad: 0 },
  hook: { name: "Hook", drums: 1, bass: 1, keys: 1, lead: 1, pad: 1 },
  bridge: { name: "Bridge", drums: 0.5, bass: 1, keys: 1, lead: 1, pad: 1 },
  break: { name: "Break", drums: 1, bass: 0, keys: 0, lead: 0, pad: 0 },
  outro: { name: "Outro", drums: 0, bass: 1, keys: 1, lead: 1, pad: 0 },
};
export const FORMS = {
  loop: { name: "Endless loop", parts: null },
  verse16: { name: "16 on, 8 off", parts: [["verse", 16], ["hook", 8]] },
  single: { name: "Full single", parts: [["intro", 4], ["verse", 16], ["hook", 8], ["verse", 16], ["hook", 8], ["bridge", 8], ["hook", 8], ["outro", 4]] },
  cypher: { name: "Cypher", parts: [["intro", 4], ["verse", 16], ["break", 4], ["verse", 16], ["break", 4]] },
};
export function sectionAt(song, bar) {
  const parts = FORMS[song.form].parts;
  if (!parts) return { id: "loop", name: "Loop", i: 0, at: bar % 16, len: 16, mix: null, end: false };
  const total = parts.reduce((a, p) => a + p[1], 0);
  let b = bar % total, i = 0;
  while (b >= parts[i][1]) b -= parts[i++][1];
  return { id: parts[i][0], name: SECTIONS[parts[i][0]].name, i, at: b, len: parts[i][1], mix: SECTIONS[parts[i][0]] };
}
export const formBars = (song) => FORMS[song.form].parts?.reduce((a, p) => a + p[1], 0) ?? 16;

/* ---------- making songs ---------- */
export function makeDrums(style, seed) {
  const base = STYLES[STYLES[style].like ?? (STYLES[style].drums || STYLES[style].sets ? style : "boombap")], r = rng(seed), S = base.drums, out = {}, sets = base.sets;
  if (sets) { // written as whole grooves: lanes belong together
    const g = r.pick(sets); for (const lane of Object.keys(LANES)) { const l = g[lane] ?? "................"; out[lane] = lane === "kick" ? [...row(l[0]), ...row(l[1])] : [...row(l), ...row(l)]; }
    out.open.forEach((v, i) => { if (v) out.hat[i] = 0; }); return out;
  }
  for (const lane of Object.keys(LANES)) {
    const bank = S[lane];
    if (!bank) { out[lane] = Array(32).fill(0); continue; }
    const a = r.pick(bank); let b = r() < 0.55 ? a : r.pick(bank);
    out[lane] = [...row(a), ...row(b)];
    if (lane === "kick" && a === b) { const s = r.pick([13, 7, 11, 15, 9]) + 16; out.kick[s] = out.kick[s] ? 0 : 0.7; }
  }
  // two hats on one step is one hand too many
  out.open.forEach((v, i) => { if (v) out.hat[i] = 0; });
  return out;
}
export function makeChords(mode, jazz, seed, style) { return parseProg(rng(seed).pick(STYLES[style]?.progs?.[mode] ?? PROGS[mode]), jazz); }

/* ---------- real drummers ---------- */
// Each hit is four characters: step, offset in hundredths, drum, strength. See scripts/beats/build-grooves.py
const HITS = ["kick", "snare", "ghost", "rim", "hat", "open", "ride", "shaker", "perc", "tomh", "toml", "crash"], un = (c) => c.charCodeAt(0) - (c.charCodeAt(0) > 92 ? 36 : 35), decoded = new Map();
function hitsOf(x) {
  if (!decoded.has(x)) { const l = []; for (let i = 0; i < x.d.length; i += 4) l.push({ s: un(x.d[i]), o: (un(x.d[i + 1]) - 44) / 88, k: HITS[un(x.d[i + 2])], v: (un(x.d[i + 3]) / 80) ** 0.75 }); decoded.set(x, l); }
  return decoded.get(x);
}
export const grooveName = (i) => { const g = GROOVES[i]; return `${g.g} ${GROOVES.slice(0, i + 1).filter((x) => x.g === g.g).length}, played at ${g.b}`; };
function pickGroove(style, bpm, seed) {
  const want = STYLES[style].groove; if (!want) return null;
  const all = GROOVES.map((g, i) => [i, Math.abs(Math.log(g.b / bpm))]).filter(([i]) => want.includes(GROOVES[i].g)).sort((a, b) => a[1] - b[1]), near = all.filter((x) => x[1] < 0.13);
  return rng(seed).pick(near.length >= 6 ? near : all.slice(0, 8))[0];
}
/* ---------- the bass grid ---------- */
// A line the studio wrote stays on the root and the fifth while chords play, so nothing rubs. Notes you draw are left alone.
const calm = (song, r) => (r && song.tracks.keys.on && !song.mine ? (r >= 6 ? 7 : 3) : r);
// Where the kick really lands in this bar: [step, milliseconds off the grid, how hard]
function kicksIn(song, bar) {
  const L = loopOf(song, "kick"); if (L && fromLoop(song, "kick")) { const at = (bar % L.bars) * 16, out = []; for (let s = 0; s < 16; s++) if (L.all.kick[at + s]) out.push([s, (Math.max(-30, Math.min(30, L.ms.kick[at + s])) * L.bpm) / song.bpm, L.all.kick[at + s]]); return out; }
  return song.drums.kick.slice((bar % 2) * 16, (bar % 2) * 16 + 16).map((v, s) => [s, 0, v]).filter((k) => k[2]);
}
// Chords that suit the loop: its own swing, the note its kick rings on, and a list that fits the kind of beat.
const DARK = ["0m 0m 8M 8M", "0m 8M 0m 7n", "0m 0m 5m 5m", "0m 0m 8M 10M", "0m 5m 8M 7n", "0m 0m 3M 10M", "0m 8M 5m 0m"], WARM = ["0m 5m 0m 5m", "0m 8M 5m 7n", "0m 3M 8M 7n", "8M 7n 0m 0m", "0m 5m 10M 3M", "5m 7n 0m 0m"];
export function matchChords(s, seed = newSeed()) {
  const L = LOOPS[s.brk]; if (!L) return s; const r = rng(seed), heavy = /Trap|Drill|Slow/.test(L.g); s.jazz = heavy ? 3 : L.g === "Lo-fi" ? 1 : 0; s.rate = 1; s.seeds = { ...s.seeds, chords: seed, keys: seed };
  s.chords = s.mode === "major" ? makeChords("major", s.jazz, seed, "bbsoul") : parseProg(r.pick(heavy ? DARK : WARM), s.jazz); s.comp = r.pick(heavy ? ["beat", "beat", "hold"] : ["beat", "beat", "beat", "chop"]); return s;
}
/* ---------- modern styles ---------- */
// Written for 808s and machines: fast hats with rolls, few kicks, an 808 that slides. Sixteen steps are one bar, the clap falls on step 9.
// Patterns: X loud, x normal, o soft, . nothing. Kick and hats are picked apart from each other, so the same two rarely meet twice.
const H8 = "x.x.x.x.x.x.x.x.", TRES = "x..x..x.x..x..x.";
export const MODERN = {
  trap: { n: "Modern trap", bpm: [134, 150], kit: ["kit-trap", "kit-trap", "kit-modern", "kit-drill"], bass: ["hard808", "eight", "drill808"], rolls: 0.5, slide: 0.3,
    kick: ["X.....x...X.....|X..x......X...x.", "X......X..x.....|X......X.x..x...", "X..X......X.....|X..X....x.X.....", "X.........X..x..|X...x.....X.....", "X.x.......X...x.|X.x....x..X.....", "X.....X...x..x..|X.....X...X.....", "X............x..|X...x......X....", "X..x..X.........|X..x......X..x..", "X....x....X.....|X....x....X...x.", "X......X......x.|X..X.......x....", "X...x.......x...|X.....x...X..x.."], snare: ["........X.......|........X.......", "........X.......|........X.....o.", "........X......o|........X..o...."], hat: [H8, H8, "x.x.xxx.x.x.xxx.", "x...x.x.x...x.xx", "xxx.xxx.x.x.x.x.", "x.xxx.x.x.x.xxx.", "xxx.x.x.x.x.x.xx", "x.x.x.x.xxx.x.x."], open: ["................", "..............x.", "......x........."], perc: ["................", "...x......x.....", ".......x......x."] },
  drill: { n: "Drill", bpm: [140, 146], kit: ["kit-drill"], bass: ["drill808", "drill808", "eight"], rolls: 0.45, slide: 0.55,
    kick: ["X.........x.....|X.....x.........", "X..x............|X.....x...x.....", "X......x........|X..x......x.....", "X.....x...x.....|..x...X.........", "X..........x....|X..x..x.........", "X.....x.........|X..x......x..x..", "X....x....x.....|..x......X......", "X..x..........x.|X......x..x.....", "X.........x..x..|...x..X........."], snare: ["........X.......|............X...", "........X.....o.|............X...", "......x.....X...|......x.....X..."], hat: [TRES, TRES, "x..x..x.x..xx.x.", "x..xx.x.x..x..xx"], rim: ["................", "...x.......x....", "......x.......x."], perc: ["................", "..........x..x..", ".x.....x........"] },
  rage: { n: "Rage", bpm: [150, 164], kit: ["kit-rage"], bass: ["hard808"], rolls: 0.3, slide: 0.15,
    kick: ["X..X..X...X..X..|X..X..X...X.X...", "X.X...X..X......|X.X...X..X..X.X.", "X...X..X..X.X...|X...X..X..X...X.", "X..X....X.X..X..|X..X....X.X.....", "X.....X.X...X...|X..X..X.X.......", "X.X.X.....X.X...|X.X.X.....X..X..", "X..X...X..X.....|X..X...X..X.X.X."], snare: ["........X.......|........X.......", "........X.......|........X...x.x."], hat: [H8, "xxxxxxxxxxxxxxxx", "x.xxx.xxx.xxx.xx"], open: ["................", "..x...x...x...x.", "....x.......x..."], perc: ["................", "............x.x."] },
  plugg: { n: "Plugg", bpm: [138, 150], swing: 55, kit: ["kit-modern", "kit-trap"], bass: ["eight", "drill808"], rolls: 0.6, slide: 0.25, soft: true,
    kick: ["X.........X.....|X......x..X.....", "X..x......x.....|X..x...X........", "X.....X.........|X.....X....x....", "X......x..X..x..|X......x........", "X....x..........|X....x....X..x..", "X..x.........x..|X......x..x.....", "X.........x.....|X..x..x........."], snare: ["........X.......|........X.......", "........X..o....|........X......."], hat: [H8, "x.x.xxx.x.x.x.x.", "x.x.x.x.x.xxx.x."], rim: ["...x..x.........", "..........x..x..", "................"], open: ["................", "......x........."], shaker: ["................", "..x...x...x...x."] },
  jersey: { n: "Jersey club", bpm: [136, 146], kit: ["kit-modern", "kit-trap"], bass: ["eight", "hard808"], rolls: 0.15, slide: 0.15,
    kick: ["X...X...X..X..X.|X...X...X..X..X.", "X...X...X..X..X.|X...X.X.X..X..X.", "X...X...X..X.X..|X...X...X..X..X."], snare: ["....X.......X...|....X.......X...", "....X..o....X...|....X.......X..o"], hat: ["..x...x...x...x.", H8, "x.xxx.xxx.xxx.xx"], perc: ["x..x..x...x..x..", "..xx..x...xx..x.", "................"], open: ["..x...x...x...x.", "................"] },
  detroit: { n: "Detroit", bpm: [94, 104], kit: ["kit-modern", "kit-trap"], bass: ["eight", "hard808"], rolls: 0.3, slide: 0.35,
    kick: ["X.xX..x.X.xX....|X.xX..x.X..X.xx.", "X..X.x..X..X..x.|X..X.x..X.X..x..", "XX..x.X...Xx..X.|XX..x.X...X..X..", "X.X..X..X.X..Xx.|X.X..X..X...X...", "X..X..X...XX....|X..X..X...X..X.x", "X.x..X....X.x...|X.x..X..X...X.x.", "XX....X.X..X....|XX....X...X.X..."], snare: ["....X.......X...|....X.......X...", "....X.......X..o|....X.......X.oo", "....X..o....X...|....X..o.o..X..."], hat: [H8, "xxxxxxxxxxxxxxxx", "x.xxx.xxx.xxx.xx"], open: ["................", "..............x."], perc: ["................", ".......x.......x"] },
  memphis: { n: "Memphis", bpm: [128, 142], kit: ["kit-memphis"], bass: ["eight", "hard808"], rolls: 0.35, slide: 0.15,
    kick: ["X.....X...X.....|X.....X...X..x..", "X..X......X.....|X..X....X.X.....", "X.....x.X.......|X.....x.X...x...", "X...X.....X.....|X...X.....X...x.", "X..x..X.........|X..x..X....x....", "X.......x.X.....|X.....X...x..x..", "X.X.......X...x.|X.X.....x.X....."], snare: ["........X.......|........X.......", "........X.......|........X.x.x.xx"], hat: [H8, "xxxxxxxxxxxxxxxx", "x.xxx.x.x.xxx.x."], open: ["................", "....x.......x...", "..............x."], rim: ["..x..x....x..x..", "x..x..x...x.....", "................"] },
  melodic: { n: "Melodic trap", bpm: [134, 148], kit: ["kit-trap", "kit-modern", "kit-drill"], bass: ["eight", "drill808"], rolls: 0.7, slide: 0.35, soft: true, comp: ["broken", "roll", "toll"], keys: ["guitar", "piano", "nylon", "rhodes"],
    kick: ["X.........x.....|X.....X....x....", "X..x......X.....|X......x..X.....", "X......X........|X..x...X..x.....", "X.....x...X..x..|X.........X.....", "X....x....X.....|X..x........x...", "X...........x...|X......X..x....."], snare: ["........X.......|........X.......", "........X.......|........X....o.."], hat: [H8, "x.x.x.xxx.x.x.x.", "x.xxx.x.x.x.x.xx", "x..xx.x.x..xx.x."], open: ["................", "..............x.", "......x........."], perc: ["................", "...x......x.....", "..x.......x..x.."], rim: ["................", ".....x.....x...."] },
  cloud: { n: "Cloud rap", bpm: [124, 142], swing: 52, kit: ["kit-modern", "kit-drill"], bass: ["drill808", "eight"], rolls: 0.5, slide: 0.3, soft: true, comp: ["hold", "roll", "broken"], keys: ["rhodes", "vibes", "guitar", "wurli"],
    kick: ["X...............|X.........x.....", "X......x........|X.........X.....", "X.........X.....|X...............", "X..x............|X.....x...X.....", "X.....X.........|X..x......x....."], snare: ["........X.......|........X.......", "........X.......|........X......o"], hat: [H8, "x...x...x...x.x.", "x.x.x.x.x.xxx.x.", "..x...x...x...x."], rim: ["................", "...x..x.........", "..........x..x.."], open: ["................", "..............x."], shaker: ["................", "x.x.x.x.x.x.x.x.", "..x...x...x...x."] },
  south: { n: "Southern bounce", bpm: [138, 152], kit: ["kit-memphis", "kit-trap", "kit-rage"], bass: ["hard808", "eight"], rolls: 0.45, slide: 0.15,
    kick: ["X.....x.X.....x.|X.....x.X...x...", "X..x..X...X.....|X..x..X...X.x...", "X.X...X...X...X.|X.X...X.....X...", "X...x...X..x....|X...x...X..x..x.", "X......XX..X....|X......XX.....X."], snare: ["........X.......|........X...xxxx", "........X.......|........X.......", "....X.......X...|....X.......X.xx"], hat: ["xxxxxxxxxxxxxxxx", H8, "x.xxx.xxx.xxx.xx", "xxx.xxx.xxx.xxx."], open: ["................", "..x.......x.....", "..............x."], perc: ["................", "x..x..x.x..x..x."] },
  west: { n: "West coast bounce", bpm: [90, 102], swing: 52, kit: ["kit-modern", "kit-trap", "kit-dance"], bass: ["eight", "sub"], rolls: 0.2, slide: 0.3, comp: ["stab", "push", "chop"], keys: ["piano", "rhodes", "wurli"],
    kick: ["X..X......X.....|X..X......X..x..", "X.....X..X......|X.....X..X....x.", "X..x...X..X.....|X..x...X..X...x.", "X.x....X..x.....|X.x....X..X..X..", "X......X.X......|X..X...X.X......", "X....X....X..x..|X....X..X......."], snare: ["....X.......X...|....X.......X...", "....X.......X...|....X.......X..o"], hat: [H8, "xxxxxxxxxxxxxxxx", "x.x.x.xxx.x.x.x.", "..x...x...x...x."], open: ["................", "......x.........", "..............x."], shaker: ["................", "x.xxx.xxx.xxx.xx", "xxxxxxxxxxxxxxxx"], perc: ["................", "...x..x....x..x.", "..x..x....x..x.."] },
  street: { n: "Dark street", bpm: [78, 92], swing: 55, kit: ["kit-ny", "kit-dusty", "kit-tight", "kit-slow"], bass: ["sub", "eight"], rolls: 0, slide: 0.1, comp: ["chop", "toll", "beat", "stab"], keys: ["piano", "oldpiano", "uprightpiano", "rhodes"],
    kick: ["X......X..X.....|X......X..X..x..", "X.X.......X.....|X.X....x..X.....", "X..X...X..X.....|X..X......X.X...", "X......x.XX.....|X..x.....XX.....", "XX.....X..X.....|XX.....X..x...X.", "X.....XX........|X.....XX..X.....", "X..x......XX....|X..x...x..X....."], snare: ["....X.......X...|....X.......X...", "....X.......X...|....X..o....X..o", "....X..o.o..X...|....X.......X..."], hat: [H8, "x.x.x.xxx.x.x.x.", "x.xxx.x.x.xxx.x.", "x...x...x...x...", "................"], open: ["................", "..............x.", "......x........."], ghost: ["................", ".......o.o......", ".o.....o.......o"] },
};
// Sudanese beats: hip hop underneath, and on top the hand drums, the claps and a tune on the five-note scale.
// hand: what the hand drums play, twelve pulses a bar (two times six-eight) or sixteen. D deep, T bright, k soft, S slap. clap: the clapping.
// These are patterns in the spirit of those rhythms, written for 9HOP, not copies of a recording.
const SUDAN = {
  sudani: { n: "Sudani trap", group: "Sudanese", bpm: [132, 146], kit: ["kit-sudan", "kit-trap"], bass: ["eight", "drill808"], rolls: 0.45, slide: 0.3, lead: ["oud", "oud", "tanbur", "accordion"],
    kick: ["X.........X.....|X..x......X.....", "X......X........|X......X..x.....", "X..x......X..x..|X.........X.....", "X.....X...X.....|X.....X.....x..."], snare: ["........X.......|........X......."], hat: [H8, "x.xxx.x.x.x.xxx.", "x.x.x.x.xxx.x.x."], open: ["................", "..............x."],
    hand: ["D..k..T...k.T...|D..k..T.k.T.T.k.", "D.....T.D...T.k.|D...k.T.D.T.T...", "..k.T...D.k.T...|..k.T.k.D...T.T."], clap: ["................", "....c.......c...", "......c.......c."] },
  tumtum: { n: "Tumtum hip hop", group: "Sudanese", bpm: [88, 104], swing: 66, kit: ["kit-sudan"], bass: ["sub", "eight"], rolls: 0, slide: 0.15, lead: ["accordion", "oud", "accordion", "strings"],
    kick: ["X.......X.......|X.....x.X.......", "X.......X.....x.|X.......X.x.....", "X.....X.X.......|X.....X.X.....x."], snare: ["....X.......X...|....X.......X..."], hat: ["x...x...x...x...", H8, "..x...x...x...x."],
    hand: ["D.kT.kD.kT.k|D.kT.kD.DT.T", "D.TD.TD.TDkT|D.TD.TDkTD.T", "D..T.TD..TkT|D..T.TD.kT.T", "DkT.kTDkT.kT|DkT.kTD.T.TT"], clap: ["c..c..c..c..", "..c..c..c..c", "c.c.c.c.c.c."] },
  zanig: { n: "Zanig bounce", group: "Sudanese", bpm: [118, 132], kit: ["kit-sudan", "kit-dance"], bass: ["eight", "hard808"], rolls: 0.2, slide: 0.1, lead: ["accordion", "organ", "tanbur"],
    kick: ["X...X...X...X...|X...X...X...X...", "X..X..X.X..X..X.|X..X..X.X..X..X.", "X...X..XX...X.x.|X...X..XX...X..."], snare: ["....X.......X...|....X.......X..x", "...x..X....x..X.|...x..X....x..X."], hat: ["..x...x...x...x.", "x.xxx.xxx.xxx.xx", "xxxxxxxxxxxxxxxx"],
    hand: ["D.TkD.T.DkT.D.TT|D.TkD.T.DkT.DTTT", "DkTkDkTkDkTkDTkT|DkTkDkTkDkTTDTTT", "D..TD.T.D..TD.Tk|D..TD.T.DT.TD.TT"], clap: ["c...c...c...c...", "..c...c...c...c.", "c..c..c...c.c..."] },
  khartoum: { n: "Khartoum boom bap", group: "Sudanese", bpm: [82, 94], swing: 60, kit: ["kit-dusty", "kit-ny", "kit-sudan"], bass: ["sub", "upright"], rolls: 0, slide: 0, lead: ["oud", "strings", "oud", "sax", "tanbur"],
    kick: ["X......X..X.....|X......X..X..x..", "X.X.......X.....|X.X....x..X.....", "X..X...X..X.....|X..X......X.X...", "X.....XX........|X.....XX..X....."], snare: ["....X.......X...|....X.......X...", "....X..o....X...|....X.......X..o"], hat: [H8, "x.x.x.xxx.x.x.x.", "x...x...x...x..."],
    hand: ["............|..........TT", "D.....T.....|D.....T.k.T.", "..kT....kT..|..kT....kT.T"], clap: ["............"] },
  nile: { n: "Nile drill", group: "Sudanese", bpm: [140, 146], kit: ["kit-drill", "kit-sudan"], bass: ["drill808", "eight"], rolls: 0.45, slide: 0.5, lead: ["tanbur", "oud", "tanbur", "flute"],
    kick: ["X.........x.....|X.....x.........", "X..x............|X.....x...x.....", "X.....x...x.....|..x...X........."], snare: ["........X.......|............X...", "......x.....X...|......x.....X..."], hat: [TRES, "x..x..x.x..xx.x.", "x..xx.x.x..x..xx"],
    hand: ["D..T..D.T..T..k.|D..T..D.T.kT..T.", "D.....T...k.T...|D..k..T.....T.k.", "..T..T..D..T..T.|..T..T..D.kT..TT"], clap: ["................", "c..c..c.c..c..c."] },
};
Object.assign(MODERN, SUDAN);
// Five-note scales heard in Sudanese songs, and the mode of the app each one sits in.
const FIVE = [[[0, 3, 5, 7, 10], "minor"], [[0, 2, 4, 7, 9], "major"], [[0, 2, 5, 7, 9], "major"], [[0, 2, 5, 7, 10], "minor"]];
// [pulse, length] in twelve or sixteen pulses a bar, two bars long
const CALLS = { 12: [[[0, 2], [2, 1], [3, 3], [6, 2], [8, 1], [9, 3], [12, 2], [14, 1], [15, 2], [17, 1], [18, 6]], [[0, 3], [3, 2], [5, 1], [6, 3], [9, 3], [12, 1], [13, 1], [14, 1], [15, 3], [18, 6]], [[1, 1], [2, 1], [3, 3], [6, 1], [7, 1], [8, 1], [9, 3], [12, 2], [14, 1], [15, 3], [18, 5]]],
  16: [[[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2], [16, 3], [19, 3], [22, 2], [24, 7]], [[0, 2], [2, 1], [3, 3], [6, 2], [8, 6], [16, 2], [18, 1], [19, 3], [22, 2], [24, 7]], [[2, 2], [4, 2], [6, 2], [8, 4], [12, 4], [18, 2], [20, 2], [22, 2], [24, 7]], [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4], [16, 2], [18, 2], [20, 4], [24, 8]]] };
function sudanTune(song, bar) { // a call and its answer: the first line goes up and stays open, the second comes home
  const S = MODERN[song.modern], r = rng(hash(song.seeds.lead, 5)), div = S.hand[0].split("|")[0].length, [lo, hi] = LEAD_RANGE[song.tracks.lead.inst] ?? [55, 76], scale = []; for (let n = lo; n <= hi; n++) if (song.five.includes(mod12(n - song.key))) scale.push(n);
  const line = Math.floor((bar % 16) / 2), part = [0, 1, 0, 2, 3, 1, 0, 2][line], a = r.pick(CALLS[div]), b = r.pick(CALLS[div]), cell = part === 3 ? b : a, q = rng(hash(song.seeds.lead, 40 + part)), home = scale.reduce((x, n, i) => (mod12(n - song.key) === 0 && Math.abs(i - scale.length * 0.4) < Math.abs(x - scale.length * 0.4) ? i : x), 99), start = part === 3 ? 3 : q.pick([0, 1, 2]), out = [];
  let at = Math.min(scale.length - 2, home + start), dir = part === 2 ? -1 : 1;
  cell.forEach(([p, d], i) => {
    const last = i === cell.length - 1; if (i) { if (q() < 0.28) dir = -dir; at += dir * (q() < 0.75 ? 1 : 2); if (at > scale.length - 1 || at < 0) { dir = -dir; at = Math.max(0, Math.min(scale.length - 1, at + dir * 2)); } }
    if (last) at = part === 1 ? Math.min(scale.length - 1, home + 2) : home; // the answer ends on the home note
    if (Math.floor(p / div) !== bar % 2) return; const u = 16 / div, s = (p % div) * u, n = scale[at] ?? scale[0], pluck = /oud|tanbur|guitar|nylon/.test(song.tracks.lead.inst);
    if (pluck && d * u >= 5) { const k = Math.min(8, Math.floor(d * u)); for (let j = 0; j < k; j++) out.push({ s: s + j, n, v: j ? 0.42 + 0.05 * (j % 2) : 0.85, d: 1.1 }); } // a long note on strings is played by trembling
    else { if (q() < 0.22 && i && scale[at + 1]) out.push({ s: Math.max(0, s - 0.35), n: scale[at + 1], v: 0.45, d: 0.4 }); out.push({ s, n, v: p % (div / 4) === 0 ? 0.85 : 0.68, d: d * u * 0.94 }); }
  });
  return out.filter((e) => e.s < 16);
}
// A roll packs several hits into one or two steps: [how many, over how many steps].
const ROLL = { 2: [2, 1], 3: [3, 1], 4: [4, 1], 6: [6, 2], 5: [3, 2], 8: [8, 2] };
export function makeRolls(s, much, seed = newSeed()) { // hi-hat rolls lead into a clap or a new bar, and never fill everything
  const r = rng(seed), out = Array(32).fill(0), hat = s.drums.hat; if (!much) return out;
  for (const b of [0, 16]) for (const [at, chance] of [[2, 0.35], [4, 0.5], [6, 0.9], [10, 0.6], [12, 0.6], [14, 1]]) { const i = b + at; if (r() < chance * much) { const k = r.pick(at % 4 === 2 ? [2, 3, 4, 6, 6, 5] : [2, 2, 3, 5]); out[i] = k; if (!hat[i]) hat[i] = 0.6; if (ROLL[k][1] === 2) hat[i + 1] = 0; } }
  return out;
}
export function useModern(s, name, seed = newSeed(), fixed = {}) {
  const S = MODERN[name]; if (!S) return s; const r = rng(seed), two = (x) => { const [a, b] = x.includes("|") ? x.split("|") : [x, x]; return [...row(a), ...row(b)]; };
  s.brk = null; s.mix = {}; s.swap = {}; s.groove = null; s.modern = name; s.swing = S.swing ?? 50; s.loose = 4; s.mine = false; if (!fixed.bpm) s.bpm = r.int(...S.bpm);
  for (const l in LANES) s.drums[l] = S[l] ? two(r.pick(S[l])) : Array(32).fill(0);
  s.drums.hat = s.drums.hat.map((v, i) => (v ? (i % 4 === 0 ? 0.85 : i % 2 ? 0.45 : 0.62) * (S.soft ? 0.85 : 1) : 0)); s.drums.open.forEach((v, i) => { if (v) s.drums.hat[i] = 0; });
  s.rolls = makeRolls(s, S.rolls * (0.6 + r() * 0.9), seed + 7); if (!fixed.kit) s.tracks.drums.inst = r.pick(S.kit); if (!fixed.bass) s.tracks.bass.inst = r.pick(S.bass);
  // the 808 follows the kick; some notes slide up an octave, or into the next note
  s.sub = subFor(s.drums.kick.map((v, i) => (v > 0.4 ? i : -1)).filter((i) => i >= 0), seed + 3); s.sublen = name === "jersey" || S.bpm[1] < 110 ? "mid" : "long"; s.slide = s.sub.map((n, i) => (n && i % 16 && r() < S.slide ? (n === 3 ? r.pick([12, 12, 7, -5]) : 12) : 0));
  if (!s.lock?.keys) { s.jazz = 3; s.rate = S.bpm[1] < 110 ? 1 : 2; s.seeds = { ...s.seeds, chords: seed, keys: seed }; s.chords = s.mode === "major" ? makeChords("major", 3, seed, "bbsoul") : parseProg(r.pick(DARK), 3); s.comp = r.pick(S.comp ?? ["toll", "toll", "hold", "broken", "roll", "beat"]); s.tracks.keys.inst = r.pick(S.keys ?? ["piano", "vibes", "guitar", "rhodes", "oldpiano", "uprightpiano"]); }
  s.five = null; s.hand = 0; if (S.hand) { // Sudanese: the tune is part of the beat
    const [five, mode] = r.pick(FIVE); s.five = five; s.hand = r.int(0, 999); if (!s.lock?.key) s.mode = mode; s.tracks.lead.inst = r.pick(S.lead); s.tracks.lead.on = true; s.only = true; s.seeds.lead = seed;
    s.sub = s.sub.map((n) => (n >= 6 ? 7 : n ? 3 : 0)); s.slide = s.slide.map((x) => (x ? 12 : 0)); // the bass stays on the home note and its fifth, which every five-note scale has
    if (!s.lock?.keys) { s.chords = parseProg(s.mode === "major" ? r.pick(["0M 0M 5M 0M", "0M 7M 0M 0M", "0M 9m 0M 7M"]) : r.pick(["0m 0m 7n 0m", "0m 10M 0m 0m", "0m 5m 0m 0m"]), 3); s.comp = r.pick(["hold", "toll", "stab"]); }
  }
  return s;
}
// A ready-made beat is a name and a few numbers; the same numbers always give the same beat. [name, style or loop, seed, chords 0 or 1, loop that lends the hats, loop that lends the kick]
export function readyBeat([name, kind, seed, chords, hat, kick]) {
  const loop = LOOPS[kind], s = newSong({ style: loop ? { "Boom bap": "bbraw", "Old school": "golden", "Lo-fi": "lofi", "Slow and heavy": "nyslow" }[loop.g] ?? "trap" : "trap", seed, mode: "minor", ...(loop ? { bpm: Math.round(loop.bpm) } : null) });
  s.only = true; s.parts = {}; for (const t of ["keys", "lead", "pad"]) s.tracks[t].on = false; s.tracks.keys.on = !!chords; s.title = name;
  if (loop) { const mix = {}; if (LOOPS[hat]) mix.hat = hat; if (LOOPS[kick]) mix.kick = kick; s.tracks.bass.inst = /Trap|Drill|Slow/.test(loop.g) ? "eight" : "sub"; return useLoop(s, kind, seed, mix); } return useModern(s, kind, seed);
}
export const SUB_ROWS = 8; // from two notes of the key below the root to five above it
// With chords playing, the drawn line moves with them: the root row is always the root of the chord you hear.
export function subNote(song, row, chord = null) {
  const k = KEYNOTES[song.mode], step = (d) => k[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); if (!chord) return 31 + mod12(song.key - 31) + step(row - 3);
  const at = k.indexOf(mod12(chord.r)), low = 28 + mod12(song.key + chord.r - 28); return low + (at < 0 ? step(row - 3) : step(at + row - 3) - step(at));
}
// Turns whatever the bass player does now into a drawing you can change.
export function sketchBass(song) {
  const out = Array(32).fill(0); if (song.sub) return song.sub.map((r) => calm(song, r));
  for (const b of [0, 1]) for (const e of playBar({ ...song, solo: {}, tracks: { ...song.tracks, bass: { ...song.tracks.bass, on: true, solo: false } } }, b)) if (e.t === "bass") { let best = 1, far = 99; for (let r = 1; r <= SUB_ROWS; r++) { const x = Math.abs(mod12(subNote(song, r) - e.n + 6) - 6) + Math.abs(subNote(song, r) - e.n) / 100; if (x < far) { far = x; best = r; } } out[b * 16 + e.s] = best; }
  return out;
}
const MOVES = [[[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], [[0, 0, 0, 2, 0], [0, 0, 0, 3, 4]], [[0, -2, 0, 0, 0], [0, -2, -1, 0, 0]], [[0, 4, 3, 0, 0], [0, 4, 3, 2, 0]], [[0, 0, 3, 3, 2], [2, 2, 0, 0, 0]], [[0, 3, 0, 4, 0], [0, 3, 0, 2, -1]], [[0, 0, -2, -2, 0], [-1, -1, 0, 0, 0]], [[0, 0, 4, 4, 4], [3, 3, 2, 2, -1]], [[0, -1, 0, -1, -2], [0, 2, 3, 2, 0]], [[0, 0, 0, 0, 0], [0, 0, -1, -2, 0]], [[0, 0, 2, 0, -1], [-2, -2, -1, -1, 0]], [[0, 0, -1, 0, 0], [3, 3, 2, 0, 0]], [[0, 2, 0, 0, -1], [0, 2, 3, 2, 0]], [[0, 0, 0, 4, 3], [-2, -2, -2, -1, -1]], [[0, 0, 0, 0, 2], [0, 0, 0, -1, -1]]];
// A sub line that lands with the kicks of a real drum loop.
export function subFor(kick, seed) {
  const r = rng(seed), move = r.pick(MOVES), out = Array(32).fill(0);
  for (const b of [0, 1]) { const hits = [0]; for (const s of kick.filter((x) => x >> 4 === b).map((x) => x % 16)) if (s - hits.at(-1) >= 2) hits.push(s); while (hits.length > 5) hits.splice(1 + r.int(0, hits.length - 2), 1); hits.forEach((s, i) => { out[b * 16 + s] = move[b][i] + 3; }); }
  return out;
}
// Which loops can lend this one a kick or hats: same kind of beat, close in speed and swing, and a pattern that is really different.
export function lenders(id, k) { const L = LOOPS[id], pat = (x) => x.hits[k].map((v) => (v ? 1 : 0)).join(""); return Object.keys(LOOPS).filter((o) => { const x = LOOPS[o], r = L.bpm / x.bpm; return o !== id && x.g === L.g && r > 0.84 && r < 1.19 && Math.abs(x.swing - L.swing) <= 4 && pat(x) !== pat(L); }); }
export function useLoop(s, id, seed = newSeed(), mix = {}) {
  const L = LOOPS[id]; if (!L) return s; s.brk = id; s.mix = { ...mix }; s.modern = s.rolls = s.slide = s.five = null; s.swap = {}; s.groove = null; for (const l in LANES) s.drums[l] = Array(32).fill(0);
  s.swing = L.swing; s.loose = Math.min(s.loose ?? 6, 6); s.mine = false;
  if (!s.lock?.key && L.root >= 0) s.key = mod12(L.root + Math.round(12 * Math.log2(s.bpm / L.bpm)));
  if (!s.lock?.keys) matchChords(s, seed);
  s.sub = subFor(loopOf(s, "kick").hits.kick.map((v, i) => (v ? i : -1)).filter((i) => i >= 0), seed); s.sublen = /Trap|Drill|Slow/.test(L.g) ? "long" : "mid"; return s;
}
// Puts a drummer's take in charge of the beat, and sketches it on the step grid so it can be edited from there.
export function useGroove(s, i) {
  s.brk = null; s.swap = {}; s.modern = s.rolls = s.slide = s.five = null; s.groove = i; if (i === null) return s; const g = GROOVES[i]; s.swing = Math.max(50, Math.min(68, g.w));
  for (const l in LANES) s.drums[l] = Array(32).fill(0);
  for (const h of hitsOf(g)) if (h.s < 32 && s.drums[h.k]) s.drums[h.k][h.s] = Math.round(Math.max(0.3, Math.min(1, h.v)) * 20) / 20;
  return s;
}
export function newSong(opts = {}, prev = null) {
  const seed = opts.seed ?? newSeed(), r = rng(seed), lock = prev?.lock ?? {};
  const style = opts.style ?? prev?.style ?? "nystreet", S = STYLES[style], keep = prev && prev.style === style;
  const range = ([a, b]) => r.int(a, b);
  const song = {
    v: 4, style, groove: null, parts: keep ? { ...prev.parts } : {}, mute: { ...prev?.mute }, ctl: structuredClone(prev?.ctl ?? {}), solo: lock.drums ? { ...prev?.solo } : {}, seeds: { drums: hash(seed, 1), chords: hash(seed, 2), bass: hash(seed, 3), keys: hash(seed, 4), lead: hash(seed, 5) },
    key: opts.key ?? (lock.key && prev ? prev.key : r.int(0, 11)),
    mode: opts.mode ?? (lock.key && prev ? prev.mode : r.pick(S.modes)),
    bpm: opts.bpm ?? (lock.bpm && prev ? prev.bpm : range(S.bpm)),
    swing: range(S.swing), loose: S.loose, jazz: opts.jazz ?? (keep ? prev.jazz : S.jazz ?? 1), rate: style === "trap" ? 2 : 1,
    comp: r.pick(S.comp), line: r.pick(S.line), dens: opts.dens ?? (keep ? prev.dens : S.dens),
    form: prev?.form ?? "loop", evolve: prev?.evolve ?? true, drops: prev?.drops ?? false,
    fx: { ...S.fx, ...(keep ? prev.fx : null), ...opts.fx },
    lock: { ...lock },
    tracks: {
      drums: { inst: r.pick(S.kit), vol: 80, on: true, solo: false }, bass: { inst: r.pick(S.bass), vol: 80, on: true, solo: false },
      keys: { inst: r.pick(S.keys), vol: 76, on: true, solo: false }, lead: { inst: r.pick(S.lead), vol: 66, on: true, solo: false },
      pad: { inst: keep ? prev.tracks.pad.inst : S.pad?.inst ?? "strings", vol: 60, on: opts.pad ?? (keep ? prev.tracks.pad.on : S.pad?.on ?? false), solo: false },
    },
  };
  if (song.tracks.lead.inst === song.tracks.keys.inst || (S.pad?.on && song.tracks.lead.inst === S.pad.inst)) song.tracks.lead.inst = S.lead.find((l) => l !== song.tracks.keys.inst && l !== S.pad?.inst);
  song.drums = makeDrums(style, song.seeds.drums); useGroove(song, pickGroove(style, song.bpm, song.seeds.drums));
  song.chords = makeChords(song.mode, song.jazz, song.seeds.chords, style);
  if (prev) for (const t of TRACKS) {
    song.tracks[t].vol = prev.tracks[t].vol; if (t !== "pad") song.tracks[t].on = prev.tracks[t].on || !!opts.inst?.[t]; // a player you muted stays muted
    if (!lock[t]) continue;
    song.tracks[t] = { ...prev.tracks[t] };
    if (t === "drums") { song.drums = structuredClone(prev.drums); song.groove = prev.groove; song.parts = { ...prev.parts }; song.swing = prev.swing; song.loose = prev.loose; }
    if (t === "bass") { song.line = prev.line; song.seeds.bass = prev.seeds.bass; }
    if (t === "keys") { song.comp = prev.comp; song.seeds.keys = prev.seeds.keys; song.chords = structuredClone(prev.chords); song.mode = opts.mode ?? prev.mode; song.rate = prev.rate; }
    if (t === "lead") { song.seeds.lead = prev.seeds.lead; song.dens = prev.dens; }
  }
  for (const [t, inst] of Object.entries(opts.inst ?? {})) { song.tracks[t].inst = inst; song.tracks[t].on = true; }
  for (const t of opts.off ?? []) song.tracks[t].on = false;
  return song;
}
// A fresh idea for one player, everything else untouched.
export function reroll(song, t) {
  const s = structuredClone(song), S = STYLES[s.style], seed = newSeed(), r = rng(seed);
  if (t === "pad") return s;
  s.seeds[t] = seed;
  if (t === "drums" && s.modern) return useModern(s, s.modern, seed, { bpm: true });
  if (t === "drums") { s.drums = makeDrums(s.style, seed); useGroove(s, pickGroove(s.style, s.bpm, seed)); }
  if (t === "bass") s.line = r.pick(S.line.length > 1 || S.riff ? S.line : [...S.line, "head"]);
  if (t === "keys") s.comp = r.pick(S.comp);
  return s;
}
export function newChords(song) {
  const s = structuredClone(song), was = JSON.stringify(s.chords);
  for (let i = 0; i < 9; i++) { if (s.modern) { s.chords = s.mode === "major" ? makeChords("major", 3, newSeed(), "bbsoul") : parseProg(rng(newSeed()).pick(DARK), 3); if (JSON.stringify(s.chords) !== was) break; continue; } if (LOOPS[s.brk]) { matchChords(s); if (JSON.stringify(s.chords) !== was) break; continue; } s.seeds.chords = newSeed(); s.chords = makeChords(s.mode, s.jazz, s.seeds.chords, s.style); if (JSON.stringify(s.chords) !== was) break; }
  return s;
}
export function setJazz(song, jazz) {
  const s = structuredClone(song); s.jazz = jazz;
  s.chords = s.chords.map((c) => { const f = DEGREES[s.mode][c.r]; return f && c.q !== "sus4" ? { r: c.r, q: COLOUR[f][jazz] } : c; });
  return s;
}
// Beats saved by the first version carried crackle and tape by default. Give them the clean mix.
export function upgrade(s) {
  if (!s || s.v >= 4 || !STYLES[s.style]) return s;
  if (!(s.v >= 3)) s = { ...s, groove: null, parts: {}, mute: {}, fx: s.v === 2 ? s.fx : { ...STYLES[s.style].fx } };
  // Older beats could hold altered and diminished chords. Swap just those for the plain chord on the same step of the key.
  const jazz = s.jazz === 2 ? 1 : s.jazz, D = DEGREES[s.mode] ?? {};
  return { ...s, v: 4, jazz, comp: s.comp === "shadow" ? "hold" : s.comp, chords: (s.chords ?? []).map((c) => { if (CLEAN.includes(c.q)) return c; const r = D[c.r] ? c.r : 7; return { r, q: COLOUR[D[r] ?? "m"][jazz] ?? "m" }; }) };
}
// Turns "dark slow 82 bpm F minor with sax, rainy" into settings.
export function readVibe(text) {
  const t = " " + text.toLowerCase().replace(/♭/g, "b").replace(/♯/g, "#") + " ", o = { inst: {}, off: [], fx: {} }, got = [];
  const has = (re) => re.test(t);
  const styles = [["jzska", /\bska\b/], ["jzlate", /(late|night|smok).*(jazz|reggae|dub).*(reggae|jazz|dub)/], ["jzpiano", /piano.*reggae|reggae.*piano/], ["jzroots", /jazz.*(reggae|roots|dub)|(reggae|roots|dub).*jazz/], ["bbsoul", /soul.*(boom|bap|chop|sampl)|(boom|bap|chop|sampl).*soul/], ["bbraw", /(raw|hard|gritty|dirty|real|dusty|classic).*(boom|\bbap)|battle|cypher|sampler/], ["dub", /\bdub\b|stepper/], ["ragga", /ragga|muffin|maffin|dancehall|damian|jr\.? gong|bashment/], ["roots", /reggae|roots|one.?drop|marley|protoje|chronixx|jamaica|rasta|riddim/], ["nyslow", /(slow|heavy|deep).*(new.?york|\bnyc?\b|gangst|street|rap)|(new.?york|\bnyc?\b|gangst|street|rap).*slow|slow.?mo/], ["nyanthem", /anthem|triumph|stadium|epic|victory/], ["nystreet", /new.?york|\bnyc?\b|gangst|queens|brooklyn|bronx|harlem|mobb|street|hardcore|mafi/], ["trap", /trap|drill|808|rage|plug|jersey|detroit|phonk/], ["drunk", /drunk|off.?grid|neo.?soul|soul|wonky|loose/], ["golden", /golden|90s|jazz.?rap|old.?school|classic|swing|bebop|summer/], ["lofi", /smok|ballad|noir|late.?night|midnight|sad|rain|slow|lo.?fi|study|chill|sleep|relax|cozy|calm/], ["boombap", /boom|bap|raw|hard|gritty|dusty|dark|battle/]];
  const st = styles.find(([, re]) => has(re)); if (st) { o.style = st[0]; got.push(STYLES[st[0]].name); }
  const bpm = t.match(/\b(\d{2,3})\s*(bpm)?\b/); if (bpm && +bpm[1] >= 50 && +bpm[1] <= 190) { o.bpm = +bpm[1]; got.push(o.bpm + " BPM"); }
  const k = t.match(/\b([a-g])\s?(#|b|sharp|flat)?\s*(minor|major|dorian|min|maj|m)\b/) || t.match(/\bkey of ([a-g])\s?(#|b|sharp|flat)?/);
  if (k) { o.key = mod12({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[k[1]] + (/#|sharp/.test(k[2]) ? 1 : /b|flat/.test(k[2]) ? -1 : 0)); got.push("key of " + KEYS[o.key]); }
  if (has(/minor|\bmin\b|dark|sad|noir|rain|moody|\b[a-g][#b]?m\b/)) o.mode = "minor"; else if (has(/major|\bmaj\b|happy|bright|sunny|summer|warm/)) o.mode = "major"; else if (has(/dorian/)) o.mode = "dorian";
  if (o.mode) got.push(MODES[o.mode].toLowerCase());
  const inst = [["keys", "uprightpiano", /upright piano/], ["keys", "oldpiano", /old piano|honky/], ["keys", "cp80", /electric grand/], ["keys", "wurli", /wurl/], ["lead", "horns", /horns|horn section|brass/], ["bass", "flatbass", /flat.?wound|reggae bass|dub bass/], ["keys", "skank", /skank|guitar chop/], ["lead", "mutetrumpet", /muted? trumpet|harmon/], ["lead", "sax", /sax/], ["lead", "trumpet", /trumpet/], ["lead", "flute", /flute/], ["lead", "vibes", /vibe(s|raphone)/], ["keys", "rhodes", /rhodes|electric piano|\bep\b/], ["keys", "piano", /piano|steinway/], ["keys", "nylon", /nylon|acoustic guitar/], ["keys", "guitar", /guitar/], ["keys", "organ", /organ/], ["bass", "upright", /upright(?! piano)|double bass|stand.?up/], ["bass", "eight", /808/], ["bass", "sub", /\bsub\b/], ["bass", "ebass", /electric bass|bass guitar|real bass|jazz bass/], ["pad", "strings", /string|violin|cinematic/]];
  for (const [tr, id, re] of inst) if (has(re) && !o.inst[tr]) { if (tr === "keys" && id === "piano" && has(/electric piano/)) continue; o.inst[tr] = id; got.push(INSTRUMENTS[tr][id].toLowerCase()); }
  if (o.inst.pad) o.pad = true;
  if (has(/echo|delay/)) { o.fx.echo = 50; got.push("dub echo"); }
  for (const [tr, re] of [["drums", /no drums|drumless/], ["lead", /no (solo|lead|horns?|melody)/], ["bass", /no bass/]]) if (has(re)) { o.off.push(tr); got.push("no " + TRACK_NAMES[tr].toLowerCase()); delete o.inst[tr]; }
  if (has(/dusty|vinyl|crackl|\bold\b(?! piano)/)) { o.fx.vinyl = 70; got.push("vinyl"); }
  if (has(/tape|wobbl|warp/)) { o.fx.wobble = 60; got.push("tape wobble"); }
  if (has(/clean|crisp|hi.?fi/)) { o.fx.tone = 96; o.fx.vinyl = 0; o.fx.wobble = 0; got.push("clean mix"); }
  if (has(/busy|solo\b|improv/)) o.dens = 2; else if (has(/minimal|sparse|simple|space for/)) { o.dens = 0; got.push("sparse"); }
  if (has(/very jazzy|complex|advanced|rich chords/)) { o.jazz = 1; got.push("rich chords"); }
  return { opts: o, got };
}

/* ---------- playing: one bar of events ---------- */
export function chordIndex(song, bar) { return Math.floor(bar / song.rate) % song.chords.length; }
const near = (note, pc) => note + ((mod12(pc - note) + 6) % 12) - 6;

// {t: track, s: step 0-15, o: offset in steps, ms: offset in ms, n: midi | k: drum lane, v: 0-1, d: length in steps}
// The controls every single sound has. [name, lowest, highest, start, left word, right word]
export const CONTROLS = { vol: ["Volume", 0, 150, 80], pan: ["Left or right", -100, 100, 0], tone: ["Dark or bright", -100, 100, 0], room: ["Room", 0, 100, 0], echo: ["Echo", 0, 100, 0], tune: ["Pitch", -12, 12, 0],
  low: ["Low end", -100, 100, 0], mid: ["Body", -100, 100, 0], high: ["High end", -100, 100, 0], drive: ["Drive", 0, 100, 0], punch: ["Punch", -100, 100, 0], len: ["Length", 5, 100, 100] };
export const control = (song, k, c) => { const v = song.ctl?.[k]?.[c], [, lo, hi, d] = CONTROLS[c]; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
// A looped track keeps repeating its own few bars while the rest of the band moves on.
export function renderBar(song, bar) {
  const loops = song.loops ?? {}, keys = Object.keys(loops).filter((k) => loops[k] && [1, 2, 4, 8].includes(loops[k].len) && loops[k].from >= 0); if (!keys.length) return playBar(song, bar); const of = (k) => (keys.includes(k) ? loops[k] : null);
  const seen = new Map(), at = (b) => { if (!seen.has(b)) seen.set(b, playBar(song, b)); return seen.get(b); };
  const pick = (own, l) => { if (!l) return at(bar).filter(own); const step = (((bar - l.from) % l.len) + l.len) % l.len; return at(l.from + step).filter(own).map((e) => (e.d > (l.len - step) * 16 - e.s ? { ...e, d: Math.max(0.5, (l.len - step) * 16 - e.s) } : e)); };
  const out = TRACKS.slice(1).flatMap((t) => pick((e) => e.t === t, of(t)));
  for (const p in DRUM_PARTS) out.push(...pick((e) => e.t === "drums" && partOf(e.k) === p, loops[p] === undefined ? of("drums") : of(p)));
  return out;
}
function playBar(song, bar) {
  const ev = [], sec = sectionAt(song, bar), mix = sec.mix, solo = anySolo(song), heard = drumHeard(song);
  const plays = (t) => song.tracks[t].on && (!solo || song.tracks[t].solo) && (!mix || mix[t] > 0);
  const swing = (s) => (s % 2 ? (2 * song.swing) / 100 - 1 : 0), L = song.loose / 100;
  const jit = (i, amt) => ((hash(song.seeds.drums, bar % 4, i) % 1000) / 500 - 1) * amt * L;
  const S = STYLES[song.style], phraseEnd = sec.at % 8 === 7 || sec.at === sec.len - 1, drop = song.drops && sec.at % 8 === 7;

  const real = LOOPS[song.brk];
  // What a drummer does at the end of a phrase: the kick drops out, the beat holds its breath, or only the snare is left.
  const r8 = rng(hash(song.seeds.chords, 91, Math.floor(bar / 8))), big = phraseEnd && sec.at % 16 === 15, gap = !(real || song.modern) || drop || !song.evolve ? null : phraseEnd ? r8.pick(big ? [{ kick: [8, 16], hat: [12, 16], low: 8 }, { kick: [12, 16], snare: [14, 16], hat: [14, 16], low: 12 }, { kick: [6, 16], low: 8 }] : [{ kick: [12, 16] }, { hat: [8, 16] }, { kick: [10, 16], hat: [12, 16], low: 10 }, { kick: [14, 16], snare: [14, 16], hat: [14, 16], low: 14 }]) : sec.at % 8 === 3 && r8() < 0.5 ? { hat: [12, 16] } : null;
  if (plays("drums") && real) ev.push({ t: "drums", s: 0, o: 0, ms: 0, k: "brk", v: 1, bar: bar % real.bars, at: bar, gap, d: drop ? 8 : 16 });
  if (plays("drums")) {
    const half = (bar % 2) * 16, light = mix?.drums === 0.5, f = rng(hash(song.seeds.drums, 77, Math.floor(bar / 8))), roll = !real && !song.modern && S.fill && !GROOVES[song.groove] && song.evolve && phraseEnd && !drop, fill = !real && !song.modern && song.evolve && phraseEnd && !drop && !roll ? f.int(0, 3) : -1;
    if (roll) f.pick([[[12, "snare", 0.85], [13, "tomh", 0.6], [14, "tomh", 0.8], [15, "toml", 0.85]], [[8, "tomh", 0.8], [10, "tomh", 0.6], [11, "tomh", 0.75], [12, "toml", 0.9], [14, "snare", 0.8]], [[13, "snare", 0.5], [14, "snare", 0.7], [15, "snare", 0.95]]]).forEach(([s, k, v], i, a) => ev.push({ t: "drums", s, o: swing(s), ms: 0, k, v, rr: i, x: i === a.length - 1 }));
    if (!real && !song.modern && sec.at === 0 && bar > 0) ev.push({ t: "drums", s: 0, o: 0, ms: 0, k: "crash", v: 0.6 });
    const take = GROOVES[song.groove];
    if (take) { // the drummer's own timing, untouched; every eighth bar ends with a fill another take supplied
      const at = (bar % 4) * 16, pool = FILLS.filter((x) => (S.groove ?? [take.g]).includes(x.g)), fl = song.evolve && phraseEnd && !drop && pool.length ? hitsOf(f.pick(pool)) : null;
      const list = hitsOf(take).filter((h) => h.s >= at && h.s < at + 16).map((h) => ({ ...h, s: h.s - at }));
      for (const h of fl ? [...list.filter((h) => h.s < 8), ...fl.filter((h) => h.s >= 8)] : list) {
        if ((drop && h.s >= 8) || (light && (h.k === "kick" || h.k === "snare"))) continue;
        ev.push({ t: "drums", s: h.s, o: h.o, ms: 0, k: h.k, v: Math.min(1, h.v), rr: hash(bar, h.s, h.k.length), x: song.fx.echo > 0 && bar % 4 === 3 && h.s === 12 && (h.k === "rim" || h.k === "snare") });
      }
    } else Object.keys(LANES).forEach((lane, li) => {
      if (light && (lane === "kick" || lane === "snare")) return;
      for (let s = 0; s < 16; s++) {
        let v = song.drums[lane][half + s];
        if (drop && s >= 8) v = 0;
        if (gap && s >= (gap[lane] ?? gap[lane === "open" ? "hat" : lane === "rim" || lane === "ghost" ? "snare" : ""])?.[0]) v = 0;
        const many = ROLL[lane === "hat" && song.rolls?.[half + s]]; if (many && v) { // a roll: even little hits that grow or fade, and sometimes climb
          const [n, over] = many, up = hash(song.seeds.drums, half + s) % 3; for (let j = 0; j < n; j++) ev.push({ t: "drums", s, o: swing(s) + (j * over) / n, ms: 0, k: lane, v: Math.min(1, v * (up === 1 ? 1 - (0.5 * j) / n : 0.55 + (0.5 * j) / n)), rr: 0, p: up === 2 ? j * 0.7 : 0 }); continue;
        }
        if (fill >= 0 && s >= 12) {
          if (fill === 1 && lane === "kick") v = 0;
          if (fill === 2 && lane === "snare") v = [0.9, 0.35, 0.6, 0.8][s - 12];
          if (fill === 3 && lane === "snare") v = [1, 0, 0.55, 0.45][s - 12];
          if (fill === 0 && lane === "kick" && s === 14) v = 0.75;
        }
        if (roll && s >= 12 && (lane === "snare" || lane === "rim" || lane === "ghost")) v = 0;
        if (!v) continue;
        // the pocket: snares lean back, hats sit a hair ahead, kicks wander
        const lean = lane === "snare" || lane === "rim" ? 14 * L : lane === "hat" || lane === "shaker" ? -5 * L : lane === "ghost" ? 8 * L : (s % 8 ? 16 : 0) * L * L;
        const human = 1 + jit(li * 40 + s + 9, 0.18) - (lane === "hat" && s % 4 === 2 ? 0.08 : 0);
        ev.push({ t: "drums", s, o: swing(s), ms: lean + jit(li * 40 + s, 9), k: lane, v: Math.min(1, v * human), rr: hash(bar, s, li), x: song.fx.echo > 0 && bar % 4 === 3 && s === 12 && (lane === "rim" || lane === "snare") });
      }
    });
  }

  const hands = MODERN[song.modern]?.hand; // the hand drums and the clapping have their own pulse, so they are not on the step grid
  if (plays("drums") && hands) {
    const q = rng(song.hand ?? 0), play = (bank, lane) => { const two = bank.split("|"), line = two[bar % two.length], u = 16 / line.length; [...line].forEach((c, i) => { if (c === "." || (drop && i * u >= 8)) return; const s = Math.floor(i * u + 0.001), z = "DTkS".indexOf(c), v = { D: 0.9, T: 0.72, k: 0.42, S: 0.9, c: 0.62 }[c]; ev.push({ t: "drums", s, o: i * u - s, ms: jit(1500 + i, 7), k: lane, v: Math.min(1, v * (1 + jit(1600 + i, 0.25))), rr: z < 0 ? hash(bar, i) : z }); }); };
    const a = q.pick(hands), b = q.pick(MODERN[song.modern].clap); if (sec.at % 8 === 7 && song.evolve) play(hands[(hands.indexOf(a) + 1) % hands.length], "perc"); else play(a, "perc"); play(b, "rim");
  }
  const ci = chordIndex(song, bar), chord = song.chords[ci], next = song.chords[chordIndex(song, bar + 1)], Q = QUALITIES[chord.q];
  const root = chordRoot(song, chord), late = 10 * L;
  if (plays("bass") && song.sub) { // the line drawn on the bass grid
    const half = (bar % 2) * 16, on = song.sub.map((r, i) => (r ? i : -1)).filter((i) => i >= 0);
    for (let s = 0; s < 16; s++) {
      const r = calm(song, song.sub[half + s]); if (!r || (drop && s >= 8) || (gap?.low && s >= gap.low)) continue;
      const after = on.find((i) => i > half + s) ?? (on[0] ?? 0) + 32, room = after - half - s;
      const lock = kicksIn(song, bar).find((k) => k[0] === s); ev.push({ t: "bass", s, o: lock ? 0 : swing(s), ms: lock?.[1] ?? 0, n: subNote(song, r, song.tracks.keys.on ? chord : null), v: s % 4 ? 0.86 : 0.95, d: Math.min(room, { short: 1.5, mid: 4, long: 16 }[song.sublen] ?? 4), ...(song.slide?.[half + s] ? { slide: song.slide[half + s] } : null) });
    }
  } else if (plays("bass")) {
    const r = rng(hash(song.seeds.bass, bar % (song.evolve ? 8 : 4))), bank = BASS[song.line], pat = S.riff && song.line in RIFFS ? bank[(hash(song.seeds.bass, 3) % (bank.length / 2)) * 2 + (bar % 2)] : bank[hash(song.seeds.bass, bar % 2, r() < 0.25 ? 1 : 0) % bank.length];
    const low = song.tracks.bass.inst === "sub" || song.tracks.bass.inst === "eight" ? 28 : 30;
    const R = low + mod12(root - low), nr = near(R, chordRoot(song, next)), tail = song.rate === 2 && bar % 2 === 0;
    const up = (i) => { const n = R + i; return n > low + 17 ? n - 12 : n; };
    const has = (list) => Q.v.map(mod12).find((x) => list.includes(x));
    for (const [s, role, d, v] of pat) {
      if (drop && s >= 12) continue;
      let n = { R, 5: up(has([6, 7]) ?? 7), 8: R + 12 > 50 ? R : R + 12, 7: R + (has([9, 10, 11]) ?? 10) - (R > 36 ? 12 : 0), 3: up(has([3, 4]) ?? 5), 2: up(2), 4: up(5), L5: R - 5 >= 28 ? R - 5 : up(7), L7: R - 2 >= 28 ? R - 2 : up(10) }[role];
      if (role === "A") { const way = r() < 0.6 ? 1 : -1; n = tail ? up(7) : inKey(song, nr + way) ? nr + way : nr + 2 * way; } // walk into the next chord by a step of the key
      n = tidy(song, chord, n);
      if (n < 26) n += 12;
      ev.push({ t: "bass", s, o: swing(s), ms: late + jit(700 + s, 6), n, v: v * (0.94 + r() * 0.1), d });
    }
  }

  const voices = voicings(song);
  if (plays("keys")) {
    const r = rng(hash(song.seeds.keys, bar % 4)), bank = COMP[song.comp] ?? COMP.hold;
    let pat = S.riff && bank.length % 2 === 0 ? bank[(hash(song.seeds.keys, 3) % (bank.length / 2)) * 2 + (bar % 2)] : bank[hash(song.seeds.keys, bar % (song.evolve ? 4 : 2)) % bank.length];
    if (song.rate === 2 && !S.riff && bar % 2 === 1 && pat.length === 1) pat = [[8, 7, 0.5, 1]];
    const lead = song.comp === "beat" ? kicksIn(song, bar) : null;
    if (lead) { // on the kicks that matter: the first of the bar, and up to two more with room around them, never on top of the snare
      const pickd = []; for (const [s, ms, v] of [[0, lead.find((k) => k[0] === 0)?.[1] ?? 0, 1], ...lead]) if (!pickd.length || (s - pickd.at(-1)[0] >= 5 && s !== 12 && v > 0.5 && pickd.length < 3)) pickd.push([s, ms]);
      pat = pickd.map(([s, ms], i) => [s, (pickd[i + 1]?.[0] ?? 16) - s - (i === pickd.length - 1 ? 0.4 : 0.8), i ? 0.66 : 0.84, 0, undefined, ms]);
    }
    for (const [s, d, v, rollBy, one, on] of pat) {
      if (drop && s >= 8) continue;
      const all = voices[ci], notes = one === undefined ? all : [all[(one % 10) % all.length] + (one >= 10 ? 12 : 0)];
      if (song.tracks.keys.inst.startsWith("skank")) { // up-stroke: three high strings, top one first
        const top = [...new Set(all.map((n) => (n < 55 ? n + 12 : n > 78 ? n - 12 : n)))].sort((a, b) => b - a).slice(0, 3);
        top.forEach((n, i) => ev.push({ t: "keys", s, o: swing(s), ms: late * 0.5 + i * 7 + jit(800 + s, 6), n, v: v * (0.94 + r() * 0.1), d: Math.min(d, 2), rr: s >> 2 })); continue;
      }
      notes.forEach((n, i) => ev.push({ t: "keys", s, o: on === undefined ? swing(s) : 0, ms: (on ?? late) + (rollBy ? i * 14 * rollBy : i * 3) + jit(800 + s, 8), n, v: v * (i === notes.length - 1 ? 1 : 0.82) * (0.93 + r() * 0.12), d }));
    }
  }
  if (plays("pad") && /eggae/.test(S.group) && song.tracks.pad.inst === "organ") { // the bubble: left, right, left, and rest on the beat
    if (!drop) for (let q = 0; q < 4; q++) [[1, 0.5, 0], [2, 0.8, 1], [3, 0.55, 0]].forEach(([k, v, right]) => (right ? voices[ci] : voices[ci].slice(0, 2).map((n) => (n >= 60 ? n - 12 : n))).forEach((n) => ev.push({ t: "pad", s: q * 4 + k, o: swing(k), ms: 6 * L, n, v, d: right ? 1.1 : 0.7 })));
  } else if (plays("pad") && bar % song.rate === 0)
    voices[ci].slice(-3).forEach((n, i) => ev.push({ t: "pad", s: 0, o: 0, ms: 0, n: n + (i === 2 && n < 69 ? 12 : 0), v: 0.6, d: 16 * song.rate - 0.5 }));

  if (plays("lead") && !drop) {
    const quiet = mix && mix.lead < 1, block = Math.floor(bar / 4), dens = quiet ? 0 : song.dens;
    if (song.five) for (const e of sudanTune(song, bar)) { const s = Math.floor(e.s + 0.001); ev.push({ t: "lead", s, o: e.s - s, ms: 4 + jit(900 + Math.round(e.s * 3), 7), n: e.n, v: e.v, d: e.d }); }
    else if (S.hook) { if (mix ? !quiet : song.dens || block % 2 === 0) for (const e of hookPhrase(song, bar)) ev.push({ t: "lead", s: e.s, o: swing(e.s), ms: 8 * L, n: e.n, v: e.v, d: e.d }); }
    else if (!quiet || block % 2 === 1) for (const e of leadPhrase(song, block * 4, dens)) if (e.bar === bar % 4) ev.push({ t: "lead", s: e.s, o: e.g ? swing(e.s) - 0.35 : swing(e.s), ms: 18 * L + 4 + jit(900 + e.s, 8), n: e.n, v: e.v, d: e.d });
  }
  for (const [k, inst] of Object.entries(song.layer ?? {})) { // a second sound that plays exactly what the first one plays
    if (!inst) continue;
    if (fromLoop(song, k) && plays("drums")) { const from = loopOf(song, k), at = (bar % from.bars) * 16; for (let s = 0; s < (drop ? 8 : 16); s++) if (from.all[k][at + s] && !(gap?.[k] && s >= gap[k][0])) ev.push({ t: "drums", s, o: 0, ms: (from.ms[k][at + s] * from.bpm) / song.bpm, k, v: from.all[k][at + s], rr: s, lay: true }); }
    else ev.push(...ev.filter((e) => !e.lay && (e.k ?? e.t) === k).map((e) => ({ ...e, lay: true })));
  }
  return ev.filter((e) => e.t !== "drums" || heard(e.k));
}
const SCALES = { minor: [0, 3, 5, 7, 10], dorian: [0, 3, 5, 7, 10], major: [0, 2, 4, 7, 9] };
function hookPhrase(song, bar) {
  const r = rng(hash(song.seeds.lead, 21)), cell = r.pick(HOOKS), turn = r.pick(TURNS), half = bar % 2, answer = bar % 4 >= 2, [lo, hi] = LEAD_RANGE[song.tracks.lead.inst];
  const scale = []; for (let n = lo; n <= hi; n++) if (SCALES[song.mode].includes(mod12(n - song.key))) scale.push(n);
  let at = Math.floor(scale.length * 0.55) + r.int(0, 2); const out = [], extra = song.dens === 2 && answer;
  cell.forEach(([s, d], i) => {
    if (i) at = Math.max(1, Math.min(scale.length - 2, at + turn[(i - 1) % turn.length] + (answer && i === cell.length - 1 ? 1 : 0)));
    if (s >> 4 !== half) return;
    const c = song.chords[chordIndex(song, bar)], root = chordRoot(song, c), tones = QUALITIES[c.q].v.map((x) => mod12(root + x)).concat(root); let n = scale[at];
    if (d >= 4 && !tones.includes(mod12(n))) n = tones.map((p) => near(n, p)).reduce((a, x) => (Math.abs(x - n) < Math.abs(a - n) ? x : a)); // long notes rest inside the chord
    out.push({ s: s % 16, n, v: d >= 4 ? 0.8 : 0.7, d: d * 0.92 });
    if (extra && d >= 6) out.push({ s: (s % 16) + 4, n: near(n + 4, tones[0]) > hi ? near(n - 5, tones[0]) : near(n + 4, tones[0]), v: 0.6, d: 1.8 });
  });
  return out.filter((e) => e.s < 16).sort((a, b) => a.s - b.s);
}
const phraseCache = new Map();
function leadPhrase(song, start, dens) {
  const variant = song.evolve ? start / 4 : (start / 4) % 2;
  const id = [song.seeds.lead, song.key, variant, dens, song.rate, song.tracks.lead.inst, start % (4 * song.rate), JSON.stringify(song.chords)].join();
  if (phraseCache.has(id)) return phraseCache.get(id);
  // the motif belongs to the song; every other phrase restates it so the ear has a hook
  const m = rng(song.seeds.lead), motif = m.pick(CELLS), shape = m.pick(CONTOURS), r = rng(hash(song.seeds.lead, variant, 5));
  const [lo, hi] = LEAD_RANGE[song.tracks.lead.inst], bars = [[1, 0, 1, 0], [1, 1, 0, 1], [1, 1, 1, 1]][dens], out = [];
  let cur = Math.round((lo + hi) / 2) + m.int(-3, 4);
  for (let b = 0; b < 4; b++) {
    if (!bars[b] || (dens === 0 && b === 2 && r() < 0.35)) continue;
    const c = song.chords[chordIndex(song, start + b)], root = chordRoot(song, c), Q = QUALITIES[c.q];
    const scale = [], strong = [];
    for (let n = lo; n <= hi; n++) { const i = mod12(n - root); if (Q.s.includes(i) && inKey(song, n)) scale.push(n); if (Q.v.some((x) => mod12(x) === i)) strong.push(n); }
    const closest = (list, n) => list.reduce((a, x) => (Math.abs(x - n) < Math.abs(a - n) ? x : a));
    const cell = b === 0 && variant % 2 === 0 ? motif : r() < 0.4 ? motif : r.pick(CELLS), line = r() < 0.6 ? shape : r.pick(CONTOURS);
    if (cur > hi - 4) cur -= 7; if (cur < lo + 3) cur += 7;
    cell.forEach(([s, d], i) => {
      let at = scale.indexOf(closest(scale, cur)) + (i ? line[(i - 1) % line.length] : 0);
      let n = scale[Math.max(0, Math.min(scale.length - 1, at))];
      if (s % 8 === 0 || d >= 4) n = closest(strong, n);
      out.push({ bar: b, s, n, v: (d >= 4 ? 0.8 : 0.66) + r() * 0.16, d: Math.min(d, 9) * (d <= 1 ? 0.95 : 0.9) });
      cur = n;
    });
  }
  if (phraseCache.size > 60) phraseCache.clear();
  phraseCache.set(id, out);
  return out;
}

/* ---------- MIDI file ---------- */
const GM = { kick: 36, snare: 38, ghost: 40, rim: 37, hat: 42, open: 46, ride: 51, crash: 49, shaker: 70, perc: 63, tomh: 48, toml: 45 };
// only: one sound ("kick", "bass"…) for a file of its own. A slide is written as a second note that takes over from the first.
export function toMidi(song, bars, only = null) {
  const PPQ = 480, T = PPQ / 4, msT = (song.bpm * PPQ) / 60000, vlq = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
  const str = (s) => [...new TextEncoder().encode(s)], u32 = (n) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255], chunk = (id, d) => [...str(id), ...u32(d.length), ...d];
  const tempo = Math.round(6e7 / song.bpm), tracks = [chunk("MTrk", [0, 255, 81, 3, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255, 0, 255, 88, 4, 4, 2, 24, 8, 0, 255, 47, 0])];
  const notes = (b) => renderBar(song, b).filter((e) => !e.lay).flatMap((e) => { // the loop is written out as its kick, snare and hats; a second sound is the same note, so it is left out
    if (e.k !== "brk") return [e]; const only = Object.keys(DRUM_PARTS).filter((k) => song.solo?.[k]), out = [];
    for (const k of LOOP_PARTS) if (fromLoop(song, k) && !song.mute?.[k] && (!only.length || only.includes(k))) for (let s = 0; s < e.d; s++) { const from = loopOf(song, k), at = (e.at % from.bars) * 16 + s, v = from.all[k][at]; if (v && !(e.gap?.[k] && s >= e.gap[k][0])) out.push({ t: "drums", s, o: 0, ms: (from.ms[k][at] * from.bpm) / song.bpm, k, v }); } return out; });
  const all = []; for (let b = 0; b < bars; b++) for (const e of notes(b)) if (!only || (e.k ? partOf(e.k) : e.t) === only) { const at = Math.max(0, Math.round((b * 16 + e.s + e.o) * T + e.ms * msT)), len = Math.round((e.d ?? 0.9) * T);
    if (e.slide) { const a = Math.round(Math.min(len * 0.45, 2.2 * T)); all.push({ ...e, at, len: a + Math.round(T / 8) }, { ...e, n: e.n + e.slide, v: e.v * 0.9, at: at + a, len: len - a }); } else all.push({ ...e, at, len }); }
  // the same note never overlaps itself: a hit that comes early ends the one before it
  const open = new Map(); for (const e of [...all].sort((a, b) => a.at - b.at)) { const id = e.t + (e.k ? GM[e.k] : e.n), was = open.get(id); if (was && was.at + was.len > e.at) was.len = Math.max(1, e.at - was.at); open.set(id, e); }
  TRACKS.forEach((t, i) => {
    const ch = t === "drums" ? 9 : i, m = [];
    for (const e of all) if (e.t === t) { const n = e.k ? GM[e.k] : e.n, v = Math.max(1, Math.round(e.v * 112)); m.push([e.at, 1, 0x90 | ch, n, v], [e.at + e.len, 0, 0x80 | ch, n, 0]); }
    if (!m.length) return;
    m.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const called = only && DRUM_PARTS[only] ? DRUM_PARTS[only] : TRACK_NAMES[t], d = [0, 255, 3, called.length, ...str(called)]; let last = 0;
    for (const [at, , ...bytes] of m) { d.push(...vlq(at - last), ...bytes); last = at; }
    tracks.push(chunk("MTrk", [...d, 0, 255, 47, 0]));
  });
  return new Uint8Array([...chunk("MThd", [0, 1, 0, tracks.length, PPQ >> 8, PPQ & 255]), ...tracks.flat()]);
}
