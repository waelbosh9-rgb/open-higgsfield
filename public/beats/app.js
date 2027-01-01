import * as M from "./music.js";
import { READY } from "./ready.js";
import { arabic, ARABIC, plainAr, rhymeAr, syllablesAr, tr, understand } from "./ar.js";
import { Engine, toMp3, toWav, toWav24, toZip } from "./engine.js";

const $ = (id) => document.getElementById(id), KEY = "sixteens:v1", clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } } };
const SAMPLE = "Late train humming with the rain on the glass\nGot a pocket full of pages and a dream built to last\nBassline walking while I'm chasing the past\nEvery quiet little minute put a flame to the match";
const SAMPLE_AR = "ماشي بالليل والنيل قدامي\nكاتب حروفي وشايل أحلامي\nالبيت شغّال والدنيا أمامي\nمن أول بار لآخر كلامي", isSample = (t) => t === SAMPLE || t === SAMPLE_AR;
const eng = new Engine();
let song, hist = [], at = -1, ui = { lyrics: SAMPLE, perline: 1, follow: true, colour: true, drill: 0, metro: false, countin: false, vol: 85, saved: [], tab: "beat", simple: true, only: true, front: "write", genre: "", real: true, chords: false, recent: [], heard: [], lent: [], keepsounds: false, lang: "", kind: "", want: ["mix", "stems", "midi", "midis"] }, half = 0, sel = -1, saveTimer;

/* ---------- themes ---------- */
// A theme is a set of colours (in style.css) and the picture at the top. The colours change at once, on every page.
const THEMES = {
  legends: { n: "2Pac and Biggie", bar: "#e7b23c" },
  sudan: { n: "Sudan", bar: "#1c0f08", pic: "meroe" }, studio: { n: "Record studio", bar: "#1a120c", pic: "split" }, club: { n: "Night club", bar: "#070f15", pic: "beat" }, york: { n: "New York night", bar: "#0b0d10", pic: "write" }, purple: { n: "Purple tape", bar: "#110a1c", pic: "save" }, west: { n: "West coast", bar: "#170c10", pic: "time" }, machine: { n: "Drum machine", bar: "#dcd7ca", pic: "drums" },
};
function dress(k) {
  if (!THEMES[k]) k = "legends"; const t = THEMES[k], at = (SHOT[t.pic]?.[1] ?? "50% 30%"); ui.theme = k; document.body.dataset.theme = k; document.querySelector("meta[name=theme-color]").content = t.bar;
  $("hero").style.cssText = t.pic ? `--pic:url(photos/${t.pic}.webp);--at:${at};--aty:${at.split(" ")[1]}` : ""; for (const b of $("looks").children) press(b, b.dataset.look === k);
}
/* ---------- state ---------- */
const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => store.set({ song, ui }), 250); };
addEventListener("pagehide", () => { if (song) store.set({ song, ui }); });
const say = (t) => { $("tagline").textContent = t; };
// A beat can come from a code somebody sent, so nothing in it is trusted: only names the app knows, and numbers inside their limits.
const own = (o, k) => (typeof k === "string" || typeof k === "number" ? Object.hasOwn(o, k) : false), num = (x, a, b) => typeof x === "number" && x >= a && x <= b, whole = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, steps = (l, a, b) => Array.isArray(l) && l.length === 32 && l.every((x) => num(x, a, b));
const FIELDS = ["v", "style", "groove", "parts", "mute", "ctl", "solo", "seeds", "key", "mode", "bpm", "swing", "loose", "jazz", "rate", "comp", "line", "dens", "form", "evolve", "drops", "fx", "lock", "tracks", "drums", "chords", "only", "brk", "swap", "mix", "sub", "sublen", "mine", "layer", "loops", "modern", "rolls", "slide", "five", "hand", "title"];
function validSong(s) {
  try {
    if (!s || typeof s !== "object" || Object.keys(s).some((k) => !FIELDS.includes(k))) return false;
    if (!own(M.STYLES, s.style) || !own(M.FORMS, s.form) || !own(M.MODES, s.mode) || !whole(s.key, 0, 11) || !num(s.bpm, 50, 190) || !Array.isArray(s.chords) || !s.chords.length || s.chords.length > 8) return false;
    if (s.chords.some((c) => !own(M.QUALITIES, c.q) || !whole(c.r, 0, 11)) || M.TRACKS.some((t) => !own(M.INSTRUMENTS[t], s.tracks[t].inst) || !num(s.tracks[t].vol, 0, 150)) || Object.keys(s.tracks).some((t) => !M.TRACKS.includes(t)) || Object.keys(M.LANES).some((l) => !steps(s.drums[l], 0, 1)) || Object.keys(s.drums).some((l) => !own(M.LANES, l))) return false;
    const base = M.newSong({ seed: 1, style: s.style }); for (const k in base.fx) if (!num(s.fx[k], 0, 100)) return false;
    if (![1, 2].includes(s.rate) || ![0, 1, 2, 3].includes(s.jazz) || !num(s.swing, 50, 75) || !num(s.loose, 0, 100) || ![0, 1, 2].includes(s.dens) || !own(M.COMP_NAMES, s.comp) || !own(M.LINE_NAMES, s.line) || Object.values(s.seeds).some((x) => !Number.isFinite(x))) return false;
    if (s.title != null && (typeof s.title !== "string" || s.title.length > 80)) return false; if (s.sublen != null && !["short", "mid", "long"].includes(s.sublen)) return false;
    if ((s.groove != null && !whole(s.groove, 0, M.GROOVES.length - 1)) || Object.values(s.parts ?? {}).some((k) => !own(M.INSTRUMENTS.drums, k))) return false;
    if (Object.entries(s.layer ?? {}).some(([k, i]) => !own(M.TRACKS.includes(k) ? M.INSTRUMENTS[k] : M.INSTRUMENTS.drums, i))) return false;
    if ((s.brk != null && !own(M.LOOPS, s.brk) && !/^(lofi[56]|boomb6)$/.test(s.brk)) || Object.values(s.mix ?? {}).some((id) => !own(M.LOOPS, id)) || (s.sub != null && !steps(s.sub, 0, M.SUB_ROWS)) || (s.modern != null && !own(M.MODERN, s.modern)) || (s.rolls != null && !steps(s.rolls, 0, 9)) || (s.slide != null && !steps(s.slide, -12, 12))) return false;
    if (s.five != null && !(Array.isArray(s.five) && s.five.length === 5 && s.five.every((x) => whole(x, 0, 11)))) return false; if (Object.values(s.ctl ?? {}).some((c) => Object.entries(c ?? {}).some(([k, v]) => !own(M.CONTROLS, k) || !Number.isFinite(v)))) return false;
    M.renderBar(s, 0); M.renderBar(s, 1); return true;
  } catch { return false; }
}
// Show the change now; if a new instrument is still downloading, its old one covers until it lands.
async function commit(next, { history = true, hush = false } = {}) {
  if (next.mute?.brk) { next = { ...next, mute: { ...next.mute } }; delete next.mute.brk; }
  if (next.brk && !M.LOOPS[next.brk]) next = { ...next, brk: "lofi4" }; // a loop that was taken out
  const old = song; song = next = M.forgetLoaded(next, songKeys()); // settings for a loaded song mean nothing once it is gone
  if (history) { hist = hist.slice(0, at + 1); hist.push(JSON.stringify(song)); if (hist.length > 80) hist.shift(); at = hist.length - 1; }
  draw(); persist();
  const land = () => { eng.setSong(next); if (hush && eng.playing) eng.fromTop(); }; // a new beat starts on its first beat, straight after the old one
  const ready = (i) => i === "sub" || i === "eight" || eng.bank[i];
  if (M.needs(next).every(ready)) { land(); return; }
  const cover = structuredClone(next); for (const t of M.TRACKS) if (!ready(cover.tracks[t].inst) && old && ready(old.tracks[t].inst)) { cover.tracks[t].inst = old.tracks[t].inst; }
  if (cover.brk && !M.needs(cover).filter((i) => i.startsWith("loops/")).every(ready) && eng.song?.brk && ready("loops/" + eng.song.brk)) { cover.brk = eng.song.brk; cover.mix = eng.song.mix; } // the loop you hear goes on until the new one is here
  for (const p in cover.parts) if (!ready(cover.parts[p])) cover.parts[p] = cover.tracks.drums.inst;
  if (!hush || !eng.playing) eng.setSong(cover);
  try { await eng.loadSong(next); } catch { say("An instrument did not load. Check your connection and pick it again."); }
  if (song === next) land();
}
const edit = (fn, o) => { const s = structuredClone(song); fn(s); return commit(s, o); };
const go = (i) => { if (i < 0 || i >= hist.length) return; at = i; commit(JSON.parse(hist[i]), { history: false }); };
const mixed = (s) => Object.values(s.mix ?? {}).map((id) => M.LOOPS[id]?.n.match(/\d+$/)?.[0]).filter(Boolean).map((n) => ` + ${n}`).join("");
const title = (s) => `${s.title ? s.title : M.LOOPS[s.brk] ? M.LOOPS[s.brk].n + mixed(s) : s.modern ? M.MODERN[s.modern].n : M.STYLES[s.style].name}, ${M.KEYS[s.key].replace("b", "♭")} ${M.MODES[s.mode].toLowerCase()}, ${s.bpm} BPM`;
// Drums and bass only: the room is yours. A player you ask for by name ("with piano") still joins.
const TUNES = ["keys", "lead", "pad"], EXTRA = { keys: "chords", lead: "tune", pad: "layer" }; // the ones you switched on stay on for the next beats
function bare(s, only, inst = {}) { s.only = only && !TUNES.some((t) => inst[t]); if (only) for (const t of TUNES) Object.assign(s.tracks[t], { on: !!inst[t] || (!!ui[EXTRA[t]] && (song?.tracks[t].on ?? true)), solo: false }); return s; }
const wanted = (t) => { if (t in EXTRA) { ui[EXTRA[t]] = true; persist(); } }; // you switched this player on yourself
function setOnly(only) { ui.only = only; if (only) for (const t of TUNES) ui[EXTRA[t]] = false; edit((s) => { bare(s, only); if (!only) s.tracks.keys.on = s.tracks.lead.on = true; }); say(only ? "Drums and bass only" : "Chords and melody are back"); }
// Every hip hop style draws from its own shelf of real loops; words like "drill" or "lo-fi" pick the shelf.
const GENRES = [...new Set(Object.values(M.LOOPS).map((l) => l.g))], LOOK = { "Boom bap": "bbraw", "Old school": "golden", "Lo-fi": "lofi", "Slow and heavy": "nyslow", Trap: "trap", Drill: "trap" };
const SHELF = { bbraw: "Boom bap", bbsoul: "Boom bap", boombap: "Boom bap", nystreet: "Boom bap", nyanthem: "Old school", nyslow: "Slow and heavy", golden: "Old school", lofi: "Lo-fi", drunk: "Lo-fi", trap: "Trap" };
const heardModern = (t) => [[/khartoum|sudani? boom/, "khartoum"], [/tum ?tum/, "tumtum"], [/zan+i?g/, "zanig"], [/nile|nubi/, "nile"], [/sudan/, "sudani"], [/drill/, "drill"], [/rage|hyper/, "rage"], [/plug/, "plugg"], [/jersey|club/, "jersey"], [/detroit|flint/, "detroit"], [/melodic|guitar trap|emo/, "melodic"], [/cloud|ethereal/, "cloud"], [/south|crunk|bounce|atl/, "south"], [/west|cali|hyphy|g.?funk/, "west"], [/dark street|grimy|gritty/, "street"], [/memphis|phonk|cowbell/, "memphis"], [/trap|atlanta|808|modern|new school/, "trap"]].find(([re]) => re.test(t.toLowerCase()))?.[1];
const heardGenre = (t) => [[/drill/, "Drill"], [/trap|atlanta|808/, "Trap"], [/lo-?fi|chill/, "Lo-fi"], [/old.?school|80s|golden/, "Old school"], [/slow|south|memphis|gangsta|west/, "Slow and heavy"], [/boom.?bap|90s|new york|hip.?hop|rap/, "Boom bap"]].find(([re]) => re.test(t.toLowerCase()))?.[1];
let nextUp = null; // the next beat is chosen and loaded while this one plays, so it starts at once: { id, mix }
// A loop does not come back until most of the others have had their turn. Two beats in three borrow the kick or the hats of another real loop.
const some = (l) => l[Math.floor(Math.random() * l.length)];
// Modern styles are written fresh every time: the style, a seed, and nothing to repeat.
const modernOf = (g) => (g?.startsWith("m:") ? g.slice(2) : { Trap: "trap", Drill: "drill" }[g]);
function draw1(g, bpm, not) {
  const m = g?.startsWith("m:") ? g.slice(2) : null; if (m || (!g && !bpm && Math.random() < 0.55)) { const all = Object.keys(M.MODERN), last = (k) => ui.lent.lastIndexOf(k), name = m ?? some(all.sort((a, b) => last(a) - last(b)).slice(0, 4)); return { modern: name, seed: (Math.random() * 2 ** 31) | 0, mix: {} }; }
  let l = Object.keys(M.LOOPS).filter((id) => (!g || M.LOOPS[id].g === g) && id !== not); if (bpm) l = l.sort((a, b) => Math.abs(Math.log(M.LOOPS[a].bpm / bpm)) - Math.abs(Math.log(M.LOOPS[b].bpm / bpm))).slice(0, 6);
  const last = (id) => ui.heard.lastIndexOf(id); l.sort((a, b) => last(a) - last(b)); const id = some(l.slice(0, Math.max(1, Math.ceil(l.length * 0.4)))), mix = {}, r = Math.random();
  const ask = (k) => { const from = M.lenders(id, k).sort((a, b) => ui.lent.lastIndexOf(k + a) - ui.lent.lastIndexOf(k + b)); if (from.length) mix[k] = some(from.slice(0, Math.ceil(from.length / 2))); }; if (r > 0.34) ask("hat"); if (r > 0.67 || (r > 0.34 && !mix.hat)) ask("kick"); return { id, mix };
}
function pickLoop(g, bpm, not) {
  const n = nextUp; nextUp = null; if (n?.modern && !bpm && (!g || g === "m:" + n.modern)) { ui.lent = [...ui.lent, n.modern].slice(-90); return n; } const p = n && !n.modern && !bpm && (!g || M.LOOPS[n.id].g === g) && n.id !== not ? n : draw1(g, bpm, not); if (p.modern) { ui.lent = [...ui.lent, p.modern].slice(-90); return p; }
  ui.heard = [...ui.heard, p.id].slice(-60); ui.lent = [...ui.lent, ...Object.entries(p.mix).map(([k, i]) => k + i)].slice(-90); return p;
}
function hiphop(opts, words = "", song = window.studio.song) { // a real loop with a sub bass that lands on its kicks
  const typed = opts.style, reggae = typed && M.isReggae(typed); if (reggae || !ui.real) return bare(M.newSong(opts, song), true, opts.inst);
  const now = heardModern(words), ask = (now && now !== "trap" && now !== "drill" ? "m:" + now : undefined) ?? heardGenre(words) ?? SHELF[typed] ?? ui.genre, want = opts.bpm ?? (song.lock.bpm ? song.bpm : 0), bpm = want > 112 ? Math.round(want / 2) : want, held = song.lock.drums, pick = held ? { id: song.brk, mix: song.mix } : pickLoop(ask, bpm, song.brk), { id, mix } = pick, g = M.LOOPS[id]?.g;
  if (!held && pick.modern) { const fast = opts.bpm && opts.bpm < 90 && M.MODERN[pick.modern].bpm[1] > 110 ? opts.bpm * 2 : opts.bpm ?? (song.lock.bpm ? song.bpm : undefined), s = bare(M.newSong({ ...opts, style: "trap", mode: opts.mode ?? (song.lock.key ? undefined : "minor"), bpm: fast }, song), true, opts.inst), line = song.lock.bass && song.sub;
    M.useModern(s, pick.modern, pick.seed, { bpm: !!fast, bass: !!opts.inst?.bass || song.lock.bass }); for (const [t, i] of Object.entries(opts.inst ?? {})) s.tracks[t].inst = i; if (ui.keepsounds) { s.parts = { ...song.parts }; s.layer = { ...song.layer }; } else s.parts = {}; if (line) { s.sub = [...line]; s.sublen = song.sublen; s.mine = song.mine; s.slide = song.slide; } setTimeout(getReady, 900); return s; }
  if (held && !M.LOOPS[id]) { const s = bare(M.newSong(opts, song), true, opts.inst); if (song.modern) Object.assign(s, { modern: song.modern, rolls: song.rolls, groove: null }); return s; } // you asked to keep drums that are your own pattern
  const s = bare(M.newSong({ ...opts, style: typed ?? LOOK[g], mode: opts.mode ?? (song.lock.key ? undefined : "minor"), bpm: bpm || (held ? song.bpm : Math.round(M.LOOPS[id].bpm)) }, song), true, opts.inst), line = song.lock.bass && song.sub;
  if (ui.keepsounds || held) { s.parts = { ...song.parts }; s.layer = { ...song.layer }; } else s.parts = {}; if (!opts.inst?.bass && !song.lock.bass) s.tracks.bass.inst = /Trap|Drill|Slow/.test(g) ? "eight" : "sub";
  setTimeout(getReady, 900); M.useLoop(s, id, undefined, mix); for (const k of M.LOOP_PARTS) if (s.parts[k]) M.own(s, k); if (held) { s.swap = { ...song.swap }; s.drums = structuredClone(song.drums); } if (line) { s.sub = [...line]; s.sublen = song.sublen; s.mine = song.mine; } return s; // the sounds you chose play the pattern of the new loop
}
function getReady() { nextUp ??= draw1(ui.genre, 0, song?.brk); if (nextUp.modern) { const s = M.useModern(M.newSong({ style: "trap", seed: 1 }), nextUp.modern, nextUp.seed); for (const i of [s.tracks.drums.inst, s.tracks.bass.inst]) eng.load(i).catch(() => {}); } else for (const id of [nextUp.id, ...Object.values(nextUp.mix)]) eng.load("loops/" + id).catch(() => {}); for (const i of ["sub", "eight"]) eng.load(i); }
// A new beat starts clean: its own drums, its own sounds, nothing muted. "Keep my sounds" carries yours over instead.
function fresh(opts = {}, words) {
  remember(song); const lock = { ...song.lock }; if (ui.simple) delete lock.drums, delete lock.bass, delete lock.lead; // "Keep" for a player lives in More options, so it only counts there
  const from = { ...song, lock }, s = ui.only ? hiphop(opts, words, from) : M.newSong(opts, from);
  if (!ui.keepsounds) { const base = M.newSong({ seed: 1, style: s.style }); s.ctl = {}; s.mute = {}; s.solo = {}; s.layer = {}; if (!lock.drums) s.parts = {}; for (const t of M.TRACKS) { s.tracks[t].vol = base.tracks[t].vol; s.tracks[t].solo = false; } for (const t of ["drums", "bass"]) if (!opts.off?.includes(t)) s.tracks[t].on = true; }
  commit(s, { hush: true }); say(title(song)); sel = -1; $("chordedit").hidden = true; }

/* ---------- ready-made beats ---------- */
const kindOf = (b) => M.MODERN[b[1]]?.n ?? M.LOOPS[b[1]].g, KINDS = [...new Set(READY.map(kindOf))];
function drawReady() {
  $("kinds").innerHTML = ["", ...KINDS].map((k) => `<button data-kind="${esc(k)}" aria-pressed="${k === ui.kind}">${k || "All"}</button>`).join("");
  $("ready").innerHTML = READY.map((b, i) => [b, i]).filter(([b]) => !ui.kind || kindOf(b) === ui.kind).map(([b, i]) => `<button data-beat="${i}"><b>${esc(b[0])}</b><small>${kindOf(b)}, ${b[6]}${M.MODERN[b[1]]?.group ? ", melody" : b[3] ? ", chords" : " BPM"}</small></button>`).join(""); markReady();
}
const markReady = () => { for (const b of $("ready").children) { const on = READY[b.dataset.beat][0] === song?.title; if ((b.getAttribute("aria-pressed") === "true") !== on) press(b, on); } };
// The very same beat every time. Everything can still be changed afterwards.
function playReady(i) {
  const s = M.readyBeat(READY[i]); s.lock = { ...song.lock }; remember(song); commit(s, { hush: true }); say(title(song)); if (!eng.playing) toggle();
  const list = [...$("ready").children].map((b) => +b.dataset.beat), next = READY[list[(list.indexOf(i) + 1) % list.length]]; if (next) setTimeout(() => { const n = M.readyBeat(next); eng.loadSong(n).catch(() => {}); }, 1200);
}

/* ---------- drawing ---------- */
const press = (id, v) => (id.nodeType ? id : $(id)).setAttribute("aria-pressed", !!v);
function build() {
  $("looks").innerHTML = Object.entries(THEMES).map(([k, t]) => `<button data-look="${k}" data-theme="${k}"><span class="pic"${t.pic ? ` style="--pic:url(photos/${t.pic}.webp);--at:${SHOT[t.pic][1]}"` : ""}>${t.pic ? "" : "<i></i><i></i>"}</span><b>${t.n}</b></button>`).join("");
  $("styles").innerHTML = [...new Set(Object.values(M.STYLES).map((s) => s.group))].map((g) => `<div role="group" aria-label="${g}"><h2>${g}</h2>${Object.entries(M.STYLES).filter(([, s]) => s.group === g && !s.retired).map(([k, s]) => `<button data-style="${k}">${s.name}</button>`).join("")}</div>`).join("");
  $("key").innerHTML = M.KEYS.map((k, i) => `<option value="${i}">${k.replace("b", "♭")}</option>`).join("");
  $("mode").innerHTML = Object.entries(M.MODES).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  $("form").innerHTML = Object.entries(M.FORMS).map(([k, f]) => `<option value="${k}">${f.name}</option>`).join("");
  $("players").innerHTML = M.TRACKS.map((t) => `<div data-t="${t}"><button data-a="on"><b>${M.TRACK_NAMES[t]}</b><span></span></button><select data-a="inst" aria-label="${M.TRACK_NAMES[t]} sound"></select></div>`).join("");
  $("parts2").innerHTML = Object.entries(M.PARTS).map(([p, x]) => `<label>${x.n}<select data-p="${p}"></select></label>`).join("");
  $("mixer").innerHTML = M.TRACKS.map((t) => { const n = M.TRACK_NAMES[t]; return `<div data-t="${t}"><h3>${n}</h3><select hidden id="inst-${t}" data-a="inst"></select><span class="sound"></span><input id="vol-${t}" data-a="vol" type="range" min="0" max="150" aria-label="${n} volume"><div class="row"><button data-a="on">Mute</button><button data-a="solo">Solo</button>${t === "pad" ? "" : `<button data-a="roll">New part</button><button data-a="lock">Keep</button>`}${t === "lead" ? `<select hidden id="dens"><option value="0">Plays a little</option><option value="1">Plays some</option><option value="2">Plays a lot</option></select>` : ""}</div></div>`; }).join("");
  const sl = (host, defs, get) => { $(host).innerHTML = defs.map(([k, n, a, b]) => `<label for="s-${k}">${n}<output id="o-${k}"></output><input id="s-${k}" data-k="${k}" type="range" min="${a}" max="${b}"></label>`).join(""); };
  sl("feel", [["swing", "Swing", 50, 70], ["loose", "Looseness", 0, 100]]);
  sl("fx", [["tone", "Brightness", 0, 100], ["warmth", "Tape warmth", 0, 100], ["wobble", "Tape wobble", 0, 100], ["vinyl", "Vinyl crackle", 0, 100], ["space", "Room", 0, 100], ["echo", "Dub echo", 0, 100], ["duck", "Kick pump", 0, 100]]);
  const steps = (at) => Array.from({ length: 16 }, (_, i) => `<button ${at(i)} data-i="${i}" class="${i % 4 ? "" : "q"}"></button>`).join("");
  $("grid").innerHTML = Object.entries(M.LANES).map(([k, n]) => `<div class="ln" data-ln="${k}"><button class="lane" data-lane="${k}" aria-pressed="true">${n}</button><div class="pick"><button data-flip="-1" aria-label="Previous ${n} sound">‹</button><select data-lk="${k}" aria-label="${n} sound"></select><button data-flip="1" aria-label="Next ${n} sound">›</button></div><div class="vol" data-vk="${k}"><button data-step="-1" aria-label="${n} quieter">−</button><output></output><button data-step="1" aria-label="${n} louder">+</button></div><button data-adj="${k}" aria-expanded="false">Adjust</button><div class="st">${steps(() => `data-l="${k}"`)}</div><div data-panel="${k}" hidden></div></div>`).join("");
  $("subgrid").innerHTML = Array.from({ length: M.SUB_ROWS }, (_, i) => M.SUB_ROWS - i).map((r) => `<div class="sr"><b data-note="${r}"></b><div class="st">${steps(() => `data-r="${r}"`)}</div></div>`).join("");
  $("brk").innerHTML = `<option value="">None, only my pattern</option>` + GENRES.map((g) => `<optgroup label="${g}">${Object.entries(M.LOOPS).filter(([, l]) => l.g === g).map(([id, l]) => `<option value="${id}">${l.n}, ${Math.round(l.bpm)} BPM</option>`).join("")}</optgroup>`).join("");
  $("genre").innerHTML = `<option value="">Any hip hop</option><optgroup label="Sudanese">${Object.entries(M.MODERN).filter(([, m]) => m.group).map(([k, m]) => `<option value="m:${k}">${m.n}</option>`).join("")}</optgroup><optgroup label="Modern">${Object.entries(M.MODERN).filter(([, m]) => !m.group).map(([k, m]) => `<option value="m:${k}">${m.n}</option>`).join("")}</optgroup><optgroup label="Classic">${GENRES.map((g) => `<option value="${g}">${g}${modernOf(g) ? " loops" : ""}</option>`).join("")}</optgroup>`;
  $("kitall").innerHTML = `<option value="">From the loop</option>` + Object.entries(M.INSTRUMENTS.drums).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  $("subinst").innerHTML = ["sub", "eight", "hard808", "drill808", ...Object.keys(M.INSTRUMENTS.bass).filter((k) => !["sub", "eight", "hard808", "drill808"].includes(k))].map((k) => `<option value="${k}">${M.INSTRUMENTS.bass[k]}</option>`).join("");
  eng.pack.then((p) => { packed = p; for (const el of $("grid").querySelectorAll("[data-lk]")) { const k = el.dataset.lk; el.innerHTML = `<option value="">Same as the kit</option>` + Object.entries(M.INSTRUMENTS.drums).filter(([id]) => p[id]?.some((z) => z.k === k)).map(([id, n]) => `<option value="${id}">${n}</option>`).join(""); } drawEdit(); }).catch(() => {});
  $("speeds").innerHTML = SPEEDS.map(([v, n]) => `<button data-bpm="${v}">${n}<small>${v} BPM</small></button>`).join("");
  cells = [...$("grid").querySelectorAll("[data-l]")]; subs = [...$("subgrid").querySelectorAll("[data-r]")];
}
let cells = [], subs = [];
const SPEEDS = [[66, "Slow motion"], [76, "Laid back"], [84, "Relaxed"], [90, "Classic boom bap"], [96, "Bouncy"], [104, "Up tempo"], [120, "Fast"], [144, "Trap, count it at half speed"]];
const barName = (s, b) => { const x = M.sectionAt(s, b); return x.at + 1; };
const total = () => (M.FORMS[song.form].parts ? M.formBars(song) : 16);
// Lists on the page show the same choices as the pickers that hold them.
function lists() {
  for (const box of document.querySelectorAll(".list[data-from]")) {
    const from = $(box.dataset.from), host = box.lastElementChild, item = (o) => `<button data-v="${o.value}">${esc(o.textContent)}</button>`, fresh = box.rev !== (from.rev ?? 0) + 1;
    if (fresh) { box.rev = (from.rev ?? 0) + 1; host.innerHTML = [...from.children].map((c) => (c.tagName === "OPTGROUP" ? `<h4>${esc(c.label)}</h4>${[...c.children].map(item).join("")}` : item(c))).join(""); box.now = undefined; }
    if (box.now !== from.value) { box.now = from.value; for (const b of host.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.v === from.value); reveal(host); }
  }
}
function reveal(host) { const b = host.querySelector("[aria-pressed=true]"); if (b && host.offsetParent && host.clientHeight) { const y = b.offsetTop - host.offsetTop; if (y < host.scrollTop || y + b.offsetHeight > host.scrollTop + host.clientHeight) host.scrollTop = y - host.clientHeight / 2; } }
// The front page is only for writing: make a beat, play, mute, tempo, loop. "More options" opens everything else.
function view(simple) {
  ui.simple = simple; document.body.classList.toggle("simple", simple); $("more").textContent = simple ? "More options" : "Back to writing"; if (simple) sheet(false, true);
  tab(simple ? ui.front : ui.tab); scrollTo(0, 0); persist();
}
function tab(k) {
  if (!document.querySelector(`[data-page="${k}"]`)) k = "beat"; const moved = ui.tab !== k; if (!ui.simple && k !== "credits") ui.tab = k;
  for (const p of document.querySelectorAll("[data-page]")) p.hidden = p.dataset.page !== k;
  document.body.dataset.at = k; for (const b of document.querySelectorAll("[data-front]")) press(b, b.dataset.front === k);
  for (const b of $("tabs").children) { if (b.dataset.tab === k) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
  for (const l of document.querySelectorAll(`[data-page="${k}"] .list>div`)) reveal(l);
  $("club").style.setProperty("--art", `url(photos/${SHOT[k] ? k : THEMES[ui.theme]?.pic ?? "beat"}.webp)`); $("club").style.setProperty("--ty", (SHOT[k]?.[1] ?? "50% 30%").split(" ")[1]); $("shot").textContent = SHOT[SHOT[k] ? k : THEMES[ui.theme]?.pic ?? "beat"][0]; if (k === "write") drawPad(); if (k === "split") drawSheet(); if (k === "levels" && song) drawLevels(); if (k === "beats") drawReady(); if (k === "get" && song) drawGet(); if (moved && !ui.simple) { scrollTo(0, 0); persist(); }
}
// What the listener is hearing, in words: this chord, its notes, the next one.
function showChord(i) {
  const n = song.chords.length; i = Math.min(i, n - 1); const c = song.chords[i], notes = M.chordNotes(song, c);
  $("nowchord").textContent = M.chordName(song, c); $("nownotes").textContent = notes.join(" "); $("nextchord").textContent = M.chordName(song, song.chords[(i + 1) % n]);
  const lit = new Set(M.voicings(song)[i]), key = (m) => `<i class="${lit.has(m) ? "lit" : ""}">${lit.has(m) ? M.KEYS[m % 12].replace("b", "♭") : ""}</i>`, black = [1, 3, 6, 8, 10]; let h = "";
  for (let m = 48; m <= 84; m++) if (!black.includes(m % 12)) h += `<div>${key(m)}${black.includes((m + 1) % 12) && m < 84 ? key(m + 1) : ""}</div>`;
  $("piano").innerHTML = h;
}
function drawBars() {
  const n = total(), r = eng.region; let last = null;
  $("measures").innerHTML = Array.from({ length: n }, (_, b) => { const s = M.sectionAt(song, b), t = M.FORMS[song.form].parts && s.i !== last ? `<h3>${s.name}</h3>` : ""; last = s.i; return `${t}<button data-b="${b}" class="${r && b >= r.from && b < r.from + r.len ? "in" : ""}">${s.at + 1}<small>${M.chordName(song, song.chords[M.chordIndex(song, b)])}</small></button>`; }).join("");
  for (const b of $("region").children) b.setAttribute("aria-pressed", +b.dataset.len === (r?.len ?? 0));
  $("nowloop").textContent = r ? (r.len === 1 ? `bar ${barName(song, r.from)}` : `bars ${barName(song, r.from)}–${barName(song, r.from + r.len - 1)}`) : ""; $("qloop").value = r?.len ?? 0; shown.mb = undefined;
}
// The mute panel: one row for every sound in the track, whatever page you are on.
const isDrum = (k) => k in M.DRUM_PARTS, isTrack = (k) => M.TRACKS.includes(k);
const muted = (s, k) => (isTrack(k) ? !s.tracks[k].on : !!s.mute?.[k]), soloed = (s, k) => (isTrack(k) ? s.tracks[k].solo && !(k === "drums" && Object.keys(M.DRUM_PARTS).some((p) => s.solo?.[p])) : !!s.solo?.[k]);
const audible = (s, k) => { if (muted(s, k) || (isDrum(k) && !s.tracks.drums.on)) return false; if (!M.anySolo(s)) return true; if (isDrum(k)) return s.tracks.drums.solo && (soloed(s, k) || soloed(s, "drums")); return isTrack(k) ? s.tracks[k].solo : soloed(s, k); };
const syncSolo = (s) => { s.tracks.drums.solo = Object.keys(M.DRUM_PARTS).some((p) => s.solo?.[p]); };
const songKeys = () => (eng.loop?.parts ? eng.loop.parts.map(([k]) => k) : eng.loop ? ["loop"] : []), isSong = (k) => M.LOADED.includes(k);
const soundKeys = () => ["drums", ...Object.keys(M.DRUM_PARTS).filter((k) => k !== "brk"), "bass", "keys", "lead", "pad", ...songKeys(), "vinyl"];
const soundName = (k) => (k === "drums" ? "All drums" : isDrum(k) ? M.DRUM_PARTS[k] : isTrack(k) ? M.TRACK_NAMES[k] : k in M.SONG_PARTS ? M.SONG_PARTS[k] : k === "loop" ? "Your own loop" : "Vinyl crackle");
function setMute(k) { edit((s) => { if (isTrack(k)) s.tracks[k].on = !s.tracks[k].on; else s.mute = { ...s.mute, [k]: !s.mute?.[k] }; }); say(`${soundName(k)} ${muted(song, k) ? "muted" : "on"}`); }
// One kit for every drum. Over a real loop, the kit plays the loop's own kick, snare and hat pattern.
function setKit(v) {
  edit((s) => { if (v) s.tracks.drums.inst = v; s.parts = {}; s.tracks.drums.on = true; if (!M.LOOPS[s.brk]) return;
    for (const k of M.LOOP_PARTS) if (!v) { if (s.swap?.[k]) { s.swap = { ...s.swap, [k]: false }; s.drums[k].fill(0); } } else if (packed?.[v]?.some((z) => z.k === k)) { s.parts[k] = v; M.own(s, k); } });
  say(v ? M.INSTRUMENTS.drums[v] : "Drums from the loop");
}
function setTrackLoop(k, len) {
  const at = Math.max(0, eng.heard()?.bar ?? eng.region?.from ?? 0);
  edit((s) => { s.loops = { ...s.loops }; if (k === "drums") for (const p in M.DRUM_PARTS) delete s.loops[p]; if (len) s.loops[k] = { from: Math.floor(at / len) * len, len }; else if (isDrum(k) && s.loops.drums) s.loops[k] = null; else delete s.loops[k]; });
  say(len ? `${soundName(k)} repeats ${len} ${len === 1 ? "bar" : "bars"}` : `${soundName(k)} loop off`);
}
const trackLoop = (s, k) => (s.loops?.[k] === undefined && isDrum(k) ? s.loops?.drums : s.loops?.[k])?.len ?? 0;
function setSolo(k) {
  edit((s) => {
    const on = !soloed(s, k); s.solo = { ...s.solo };
    if (isTrack(k)) { if (k === "drums") s.solo = s.solo.loop ? { loop: true } : {}; s.tracks[k].solo = on; if (on) s.tracks[k].on = true; }
    else { if (isDrum(k) && soloed(s, "drums")) s.tracks.drums.solo = false; s.solo[k] = on; if (on) s.mute = { ...s.mute, [k]: false }; if (isDrum(k)) { syncSolo(s); if (on) s.tracks.drums.on = true; } }
  }); say(soloed(song, k) ? `Only ${soundName(k).toLowerCase()} is playing` : "Solo off");
}
const plain = () => { const s = structuredClone(song); s.mute = {}; s.solo = {}; for (const t of M.TRACKS) Object.assign(s.tracks[t], { on: true, solo: false }); return s; };
// Volume lives in a different place for a player, a drum, your own loop and the crackle.
const getCtl = (k, c) => (c !== "vol" || isDrum(k) || k in M.SONG_PARTS ? M.control(song, k, c) : isTrack(k) ? song.tracks[k].vol : k === "loop" ? eng.loop.vol : song.fx.vinyl);
function setCtl(k, c, v) {
  if (k === "loop" && c === "vol") { eng.loop.vol = v; eng.loopVoice?.set(v); $("loopvol").value = v; return; }
  edit((s) => { if (c === "vol" && isTrack(k)) s.tracks[k].vol = v; else if (k === "vinyl") s.fx.vinyl = v; else s.ctl = { ...s.ctl, [k]: { ...s.ctl?.[k], [c]: v } }; }, { history: false });
}
const ctlText = (c, v) => (c === "pan" ? (v ? `${v < 0 ? "Left" : "Right"} ${Math.abs(v)}` : "Middle") : c === "tone" ? (v ? `${v < 0 ? "Dark" : "Bright"} ${Math.abs(v)}` : "Normal") : ["low", "mid", "high", "punch"].includes(c) ? (v ? (v > 0 ? "+" : "") + v : "Normal") : c === "tune" ? (v > 0 ? "+" + v : String(v)) : c === "vol" ? Math.round((v / 80) * 100) + "%" : v + "%");
const ctlHtml = (k, c) => { const [n, lo, hi] = M.CONTROLS[c], v = getCtl(k, c); return `<label class="ctl ${c}">${n}<output>${ctlText(c, v)}</output><input type="range" data-a="c-${c}" data-c="${c}" min="${lo}" max="${hi}" value="${v}" aria-label="${n}, ${soundName(k)}"></label>`; };
const changed = (k) => Object.keys(M.CONTROLS).some((c) => (c !== "vol" || isDrum(k) || k in M.SONG_PARTS) && M.control(song, k, c) !== M.CONTROLS[c][3]);
let openRow = null, dragging = false;
// One tap mutes, on every page. Only the sounds this beat really uses are shown; keys 1 to 9 do the same.
let quick = [];
const SHORT = { drums: "Drums", pad: "Layer", loop: "Your loop", vinyl: "Vinyl" };
function drawQuick(used) {
  const s = song.tracks, keys = ["drums", "bass", ...(song.only ? TUNES.filter((t) => s[t].on || ui[EXTRA[t]]) : ["keys", "lead", ...(s.pad.on || padWas ? ["pad"] : [])]), ...songKeys(), ...Object.keys(M.DRUM_PARTS).filter((k) => used.has(k)), ...(song.fx.vinyl ? ["vinyl"] : [])];
  if (keys.join() !== quick.join()) { quick = keys; $("quick").innerHTML = keys.map((k, i) => `<button data-q="${k}"${i < 9 ? ` title="Key ${i + 1}"` : ""}>${SHORT[k] ?? soundName(k)}</button>`).join(""); }
  for (const b of $("quick").children) { const k = b.dataset.q, off = !audible(song, k); b.setAttribute("aria-pressed", !off); b.setAttribute("aria-label", `${soundName(k)}, ${muted(song, k) ? "muted" : off ? "silent" : "on"}`); b.classList.toggle("off", off); }
}
// A tap always changes what you hear: a drum brought back also brings back the drummer.
function tapQuick(k) {
  if (M.anySolo(song)) { edit((s) => { s.solo = {}; for (const t of M.TRACKS) s.tracks[t].solo = false; if (isTrack(k)) s.tracks[k].on = true; else s.mute = { ...s.mute, [k]: false }; if (isDrum(k)) s.tracks.drums.on = true; }); say("Solo off"); return; }
  if (isDrum(k) && !song.tracks.drums.on) { edit((s) => { s.tracks.drums.on = true; s.mute = { ...s.mute }; for (const p in M.DRUM_PARTS) s.mute[p] = p !== k; }); say(`Only ${soundName(k).toLowerCase()} from the drums`); return; }
  setMute(k);
}
function drawSheet() {
  const keys = soundKeys(), off = keys.filter((k) => muted(song, k) && !(song.only && TUNES.includes(k)) && !(k === "pad" && !padWas)).length, some = M.anySolo(song);
  $("sounds").textContent = some ? "Solo on" : off ? `${off} muted` : "Tracks"; $("sounds").classList.toggle("some", some || off > 0);
  const s = plain(), used = new Set(); for (let b = 0; b < 16; b++) for (const e of M.renderBar(s, b)) if (e.k === "brk") { for (const k of M.LOOP_PARTS) if (M.fromLoop(song, k)) used.add(k); } else if (e.k) used.add(M.partOf(e.k));
  drawQuick(used);
  if (dragging || ($("sheet").hidden && !(ui.tab === "split" && eng.loop?.parts))) return;
  const focus = document.activeElement?.closest?.("[data-k] button,[data-k] select,[data-k] input"), box = focus?.closest("#splitrows") ? "splitrows" : "rows", key = focus && focus.closest("#rows,#splitrows") && [focus.closest("[data-k]").dataset.k, focus.dataset.a];
  const row = (k) => { const n = soundName(k), quiet = isDrum(k) ? !used.has(k) : k === "vinyl" && !song.fx.vinyl, note = quiet ? "Not used in this beat" : isTrack(k) ? M.INSTRUMENTS[k][song.tracks[k].inst] : isSong(k) ? eng.loop.name : "";
    return `<div data-k="${k}" class="${audible(song, k) ? "" : "off"}${isDrum(k) ? " part" : ""}"><span><b>${n}</b>${note ? `<small>${esc(note)}</small>` : ""}</span>${ctlHtml(k, "vol")}<div class="acts"><button data-a="mute" aria-pressed="${muted(song, k)}" aria-label="Mute ${n}">${muted(song, k) ? "Muted" : "Mute"}</button>${k === "vinyl" ? "" : `<button data-a="solo" aria-pressed="${soloed(song, k)}" aria-label="Solo ${n}">Solo</button>${isSong(k) ? "" : `<select data-a="loop" aria-label="Loop ${n}" class="${trackLoop(song, k) ? "in" : ""}">${[0, 1, 2, 4, 8].map((x) => `<option value="${x}" ${x === trackLoop(song, k) ? "selected" : ""}>${x ? `${x} ${x === 1 ? "bar" : "bars"}` : "Loop"}</option>`).join("")}</select>`}<button data-a="save" aria-label="Save ${n} as WAV" ${quiet || saving ? "disabled" : ""}>Save</button><button data-a="adjust" aria-expanded="${openRow === k}" class="${changed(k) ? "in" : ""}" aria-label="Adjust ${n}">Adjust</button>`}</div>${openRow === k ? `<div class="more">${["pan", "tone", "room", "echo", ...(isDrum(k) ? ["tune"] : [])].map((c) => ctlHtml(k, c)).join("")}<button data-a="reset">Reset this sound</button></div>` : ""}</div>`; };
  $("rows").innerHTML = keys.map(row).join(""); $("splitrows").innerHTML = eng.loop?.parts ? songKeys().map(row).join("") : "";
  if (key) $(box).querySelector(`[data-k=${key[0]}] [data-a=${key[1]}]`)?.focus();
}
let saving = false, padWas = false;
function sheet(open, quiet) { $("sheet").hidden = !open; $("sounds").setAttribute("aria-expanded", open); drawSheet(); if (!open && !quiet) $("sounds").focus(); }
const songFile = () => eng.loop.name.replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 50) || "song";
async function saveSound(k) {
  const s = plain(), msg = (t) => { $("sheetmsg").textContent = t; if (isSong(k)) $("splitmsg").textContent = t; }, n = eng.region?.len ?? 8, name = soundName(k); if (isDrum(k)) s.solo = { [k]: true }, s.tracks.drums.solo = true;
  const own = eng.loop?.parts?.find(([p]) => p === k);
  if (own) { try { await saveFile(`${songFile()}-${k.slice(2)}.wav`, new Blob([toWav(own[1])], { type: "audio/wav" })); msg(`${name} saved.`); } catch (e) { msg(e?.code === "declined" ? "Not saved." : `${name} was not saved. Try again.`); } return; }
  saving = true; drawSheet();
  try { const buf = await eng.render(s, n, { only: isDrum(k) ? "drums" : k, onProgress: (p) => msg(`Making ${name.toLowerCase()}, ${Math.round(p * 100)}%`) }); await saveFile(`${fileName()}-${name.toLowerCase().replace(/\W+/g, "-")}.wav`, new Blob([toWav(buf)], { type: "audio/wav" })); msg(`${name} saved, ${n} ${n === 1 ? "bar" : "bars"}.`); }
  catch (e) { msg(e?.code === "declined" ? "Not saved." : e?.message ? `${name} was not saved. ${e.message}` : `${name} was not saved. Try again.`); } finally { saving = false; drawSheet(); }
}
const SHOT = {"meroe": ["Pyramids of Meroë, Sudan, 2005. Photo: Fabrizio Demartis, CC BY-SA 2.0", "50% 62%"], "beat": ["Grandmaster Flash, Meltdown Festival, 2014. Photo: Victor Frankowski / Southbank Centre, CC BY 2.0", "50% 24%"], "time": ["DJ Gruff on the decks. Photo: Cecily bang, CC BY-SA 4.0", "50% 50%"], "drums": ["J Dilla's Akai MPC3000, Smithsonian. Photo: Smithsonian Institution, CC0", "50% 42%"], "bass": ["Damian Marley, Boardmasters, 2022. Photo: Raph_PH, CC BY 2.0", "50% 16%"], "chords": ["Grandmaster Flash, Positivus Festival, 2017. Photo: Krists Luhaers, CC BY 2.0", "50% 60%"], "melody": ["Wu-Tang Clan, Glastonbury, 2019. Photo: Simoncromptonreid, CC BY-SA 4.0", "50% 22%"], "write": ["Nas, 80/35 festival, 2016. Photo: Max Goldberg, CC BY 2.0", "50% 30%"], "split": ["Radio studio, Overpelt, 1985. Photo: Xpeditionevents, CC BY-SA 4.0", "50% 40%"], "mix": ["Grandmaster Flash, Positivus Festival, 2017. Photo: Krists Luhaers, CC BY 2.0", "50% 24%"], "save": ["RZA, Øyafestivalen, 2013. Photo: Jørund Føreland Pedersen, CC BY-SA 3.0", "50% 22%"]};
/* splitting a finished song into its parts */
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, spell = (s) => (s < 50 ? `about ${Math.max(5, Math.ceil(s / 5) * 5)} seconds` : `about ${Math.ceil(s / 60)} ${Math.ceil(s / 60) === 1 ? "minute" : "minutes"}`);
const small = /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)) || (navigator.deviceMemory ?? 8) < 8;
let how = "quick", much = 0, busy = null;
function drawSplit() {
  const l = eng.loop, d = l?.dur ?? 0, part = much && much < d; $("splitname").textContent = l ? `${l.name}, ${clock(d)}` : ""; $("splitload").textContent = l ? "Load another song" : "Load a song"; $("splitload").classList.toggle("hot", !l); $("splitload").disabled = !!busy;
  $("splitset").hidden = !l || !!l.parts; $("splitdone").hidden = !l?.parts; $("splitgo").disabled = !!busy; $("splitstop").hidden = !busy; $("splitbar").hidden = !busy;
  for (const b of $("how").children) { b.setAttribute("aria-pressed", b.dataset.how === how); b.disabled = !!busy || (b.dataset.how === "best" && small); } for (const b of $("much").children) { b.setAttribute("aria-pressed", +b.dataset.secs === much); b.disabled = !!busy; }
  $("fromrow").hidden = !part; $("splitfrom").disabled = !!busy; $("splitfrom").max = Math.max(0, Math.floor(d - much)); $("splitat").value = clock(+$("splitfrom").value);
}
async function runSplit() {
  const l = eng.loop, msg = (t) => { $("splitmsg").textContent = t; }, part = much && much < l.dur, secs = part ? much : l.dur; let start = 0;
  const most = small ? 240 : how === "best" ? 360 : 600; if (secs > most) return msg(`That is a long song for ${small ? "this device" : how === "best" ? "Best quality" : "one go"}. Choose 2 minutes or less, or load a shorter file.`);
  msg("Getting the splitter ready."); $("splitbar").value = 0;
  busy = eng.split({ how, from: part ? +$("splitfrom").value : 0, secs: part ? much : Infinity, onProgress: (type, p) => {
    if (type === "load") { start = performance.now() / 1000; $("splitbar").value = p; return msg(p < 1 ? `Getting the splitter, ${Math.round(p * 100)}%` : `Splitting ${spell(secs)} of music. ${how === "best" ? "This takes longer than the song itself." : ""}`.trim()); }
    $("splitbar").value = p; const gone = performance.now() / 1000 - start; msg(`Splitting, ${Math.round(p * 100)}%. ${p < 1 ? spell((gone / p) * (1 - p)) + " left. You can keep using the other pages." : "Nearly done."}`.replace(". about", ". About")); } });
  drawSplit();
  try { await busy.done; busy = null; edit((s) => { for (const t of M.TRACKS) s.tracks[t].on = false; }); msg(`Done. The band is stopped so you hear only the song. ${eng.playing ? "" : "Press Play."}`.trim()); }
  catch (e) { busy = null; msg(e?.code === "stopped" ? "Stopped. Your song is still loaded." : e?.message || "The song could not be split. Try Quick, or a shorter part."); }
}
function setLoop(from, len) { from = Math.max(0, Math.min(from, total() - len)); eng.setRegion(len ? { from, len } : null); drawBars(); }
// Only sounds that suit the style are offered. One already in the beat stays in its list, so old beats still open right.
const filled = {};
function fill(el, key, html) { if (filled[key[0]] !== key.join()) { filled[key[0]] = key.join(); el.innerHTML = html(); el.rev = (el.rev ?? 0) + 1; } }
function pickers() {
  const reg = M.isReggae(song.style), ok = (kind, now) => (k) => k === now || M.fits(song.style, kind, k);
  const o = (l) => l.map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
  const opts = (t, now) => { const all = Object.entries(M.INSTRUMENTS[t]), f = ok(t, now); let i = 0; const own = ([k]) => f(k); return M.SHELVES[t] ? Object.entries(M.SHELVES[t]).map(([n, c]) => [n, all.slice(i, (i += c)).filter(own)]).filter(([, l]) => l.length).map(([n, l]) => `<optgroup label="${n}">${o(l)}</optgroup>`).join("") : o(all.filter(own)); };
  const odd = (kind, k) => (k == null || M.fits(song.style, kind, k) ? "" : k);
  for (const t of M.TRACKS) { const now = song.tracks[t].inst; for (const [id, el] of [["p-" + t, $("players").querySelector(`[data-t=${t}] select`)], ["m-" + t, $("inst-" + t)]]) fill(el, [id, reg, odd(t, now)], () => opts(t, now)); }
  for (const el of $("parts2").querySelectorAll("select")) { const now = song.parts?.[el.dataset.p]; fill(el, ["k-" + el.dataset.p, reg, odd("drums", now)], () => `<option value="">Same as the kit</option>${opts("drums", now)}`); }
  for (const [id, names] of [["line", M.LINE_NAMES], ["comp", M.COMP_NAMES]]) fill($(id), [id, reg, odd(id, song[id])], () => o(Object.entries(names).filter(([k]) => ok(id, song[id])(k))));
  const g = M.GROOVES[song.groove]?.g; fill($("beat"), ["beat", reg, odd("groove", g)], () => `<option value="">My step pattern</option>` + [...new Set(M.GROOVES.map((x) => x.g))].filter(ok("groove", g)).map((n) => `<optgroup label="${n}, real drummers">${o(M.GROOVES.map((x, i) => [i, x.g]).filter((x) => x[1] === n).map(([i]) => [i, M.grooveName(i)]))}</optgroup>`).join(""));
}
function draw() {
  if (sel >= song.chords.length) sel = -1; if (!$("chordedit").hidden || sel >= 0) { const now = JSON.stringify([sel, song.key, song.mode, song.chords]); if ($("chordedit").now !== now) { $("chordedit").now = now; editor(); } } // the open chord always shows what the beat really has
  $("undo").disabled = at <= 0; $("redo").disabled = at >= hist.length - 1;
  for (const b of $("styles").querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.style === song.style);
  $("chords").innerHTML = song.chords.map((c, i) => `<button data-i="${i}" class="${i === sel ? "sel" : ""}" aria-label="${M.chordName(song, c)}, hear and edit"><span>${song.rate === 2 ? `Bars ${i * 2 + 1}–${i * 2 + 2}` : `Bar ${i + 1}`}</span><b>${M.KEYS[M.chordRoot(song, c)].replace("b", "♭")}<small>${M.QUALITIES[c.q].n}</small></b></button>`).join("");
  shown = {};
  if (eng.region && eng.region.from + eng.region.len > total()) eng.setRegion(null);
  $("key").value = song.key; $("mode").value = song.mode; $("jazz").value = song.jazz; $("rate").value = song.rate; $("addchord").disabled = song.chords.length >= 8;
  if (document.activeElement !== $("bpm")) $("bpm").value = song.bpm;
  press("lockkey", song.lock.key); press("lockbpm", song.lock.bpm); press("evolve", song.evolve); press("drops", song.drops);
  pickers(); press("only", ui.only);
  for (const d of $("mixer").children) { const t = d.dataset.t, tr = song.tracks[t]; $("inst-" + t).value = tr.inst; $("vol-" + t).value = tr.vol; for (const b of d.querySelectorAll("button")) { const a = b.dataset.a; if (a === "on") { b.setAttribute("aria-pressed", !tr.on); b.textContent = tr.on ? "Mute" : "Muted"; } if (a === "solo") b.setAttribute("aria-pressed", soloed(song, t)); if (a === "lock") b.setAttribute("aria-pressed", !!song.lock[t]); } d.querySelector("h3").className = tr.on ? "" : "off"; }
  for (const d of $("players").children) { const tr = song.tracks[d.dataset.t], b = d.firstChild; b.setAttribute("aria-pressed", tr.on); b.lastChild.textContent = tr.on ? "Playing" : "Stopped"; d.lastChild.value = tr.inst; }
  $("beat").value = song.groove ?? ""; $("line").value = song.line; $("comp").value = song.comp; for (const x of $("parts2").querySelectorAll("select")) x.value = song.parts?.[x.dataset.p] ?? "";
  for (const b of $("grid").querySelectorAll(".lane")) b.setAttribute("aria-pressed", !song.mute?.[b.dataset.lane]);
  $("dens").value = song.dens;
  for (const i of document.querySelectorAll("input[data-k]")) { const v = song.fx[i.dataset.k] ?? song[i.dataset.k]; i.value = v; $("o-" + i.dataset.k).value = v + "%"; }
  for (const b of document.querySelectorAll(".switch")) { const tr = song.tracks[b.dataset.on]; b.setAttribute("aria-pressed", tr.on); b.innerHTML = `${M.TRACK_NAMES[b.dataset.on]}<span>${tr.on ? "Playing" : "Stopped"}</span>`; }
  for (const d of $("mixer").children) d.querySelector(".sound").textContent = M.INSTRUMENTS[d.dataset.t][song.tracks[d.dataset.t].inst];
  $("bpmslide").value = song.bpm; $("bpmout").value = song.bpm + " BPM"; $("barsecs").textContent = `One beat lasts ${(60 / song.bpm).toFixed(2)} seconds. One bar lasts ${(240 / song.bpm).toFixed(1)} seconds. A 16-bar verse lasts ${Math.round(3840 / song.bpm)} seconds.`;
  for (const b of $("speeds").children) b.setAttribute("aria-pressed", +b.dataset.bpm === song.bpm);
  $("keyinfo").textContent = `Notes in this key: ${M.keyNotes(song).join("  ")}. Sing or play any of these over the beat.`;
  const names = (l) => l.map((c) => M.chordName(song, c)).join(", "), mine = JSON.stringify(song.chords);
  $("progs").innerHTML = M.progressions(song).map((l) => `<button data-p='${JSON.stringify(l)}' aria-pressed="${JSON.stringify(l) === mine}">${names(l)}</button>`).join("");
  if (!document.querySelector("[data-page=beats]").hidden) markReady(); if (!document.querySelector("[data-page=get]").hidden && !getting) drawGet(); padWas ||= song.tracks.pad.on; drawSheet(); lists(); drawBars(); showChord(sel >= 0 ? sel : 0);
  drawGrid();
  $("form").value = song.form; const p = M.FORMS[song.form].parts;
  $("parts").innerHTML = p ? p.map(([id, n], i) => `<button data-i="${i}">${M.SECTIONS[id].name}<small>${n} bars</small></button>`).join("") : `<p>The loop runs until you stop it, counting in sixteens. Choose an order to practise verses and hooks.</p>`;
  $("len").lastElementChild.disabled = !p; if (!p && $("len").value === "song") $("len").value = "16";
}
const lvl = (v) => (!v ? 0 : v >= 0.6 ? 2 : 1);
function drawGrid() { for (const c of cells) { const v = lvl((M.fromLoop(song, c.dataset.l) ? M.loopOf(song, c.dataset.l).hits[c.dataset.l] : song.drums[c.dataset.l])[half * 16 + +c.dataset.i]); c.dataset.v = v; c.setAttribute("aria-label", `${M.LANES[c.dataset.l]} step ${+c.dataset.i + 1}, ${["off", "soft", "loud"][v]}`); } press("barA", !half); press("barB", half); drawEdit(); }
// What you can shape on each sound. In a real loop the same knobs find the kick, the snare and the hats inside it.
const KNOBS = { drum: ["tune", "len", "punch", "low", "mid", "high", "drive", "room", "echo", "pan"], loop: ["low", "mid", "high", "drive", "room", "echo", "pan"], bass: ["tune", "len", "punch", "low", "mid", "high", "drive"], drums: ["low", "mid", "high", "tone", "drive", "room"], keys: ["low", "mid", "high", "tone", "drive", "room", "echo", "pan"] };
const NAMED = { bass: { punch: "Punch at the start", low: "Deep sub", mid: "Middle, for small speakers" } };
let panel = null;
// Every track in one place: on or off, quieter or louder, and a second sound on top.
let packed = null;
function levelKeys() { const used = new Set(quick.filter(isDrum)); return ["drums", "kick", "snare", "hat", ...Object.keys(M.DRUM_PARTS).filter((k) => k !== "brk" && !["kick", "snare", "hat"].includes(k) && used.has(k)), "bass", "keys", "lead", "pad"]; }
function drawLevels() {
  for (const el of document.querySelectorAll("[data-vk]")) el.querySelector("output").textContent = ctlText("vol", getCtl(el.dataset.vk, "vol"));
  if ($("levels").closest("section").hidden) return; const keys = levelKeys(), sig = keys.join() + !!packed;
  if ($("levels").sig !== sig) { $("levels").sig = sig; const list = (k) => (k === "drums" ? null : isDrum(k) ? Object.entries(M.INSTRUMENTS.drums).filter(([id]) => packed?.[id]?.some((z) => z.k === k)) : Object.entries(M.INSTRUMENTS[k]));
    $("levels").innerHTML = keys.map((k) => { const n = soundName(k), l = list(k); return `<div class="lv${isDrum(k) ? " part" : ""}"><button class="lane" data-on="${k}">${n}</button><i class="vu" data-vu="${k}"></i><input type="range" min="0" max="150" data-lv="${k}" aria-label="${n} volume"><div class="vol" data-vk="${k}"><button data-step="-1" aria-label="${n} quieter">−</button><output></output><button data-step="1" aria-label="${n} louder">+</button></div>${l ? `<select data-second="${k}" aria-label="Second sound for ${n}"><option value="">+ Add a second sound</option>${l.map(([id, x]) => `<option value="${id}">+ ${x}</option>`).join("")}</select>` : ""}</div>`; }).join(""); return drawLevels(); }
  for (const b of $("levels").querySelectorAll("[data-on]")) b.setAttribute("aria-pressed", audible(song, b.dataset.on));
  for (const i of $("levels").querySelectorAll("[data-lv]")) if (document.activeElement !== i) i.value = getCtl(i.dataset.lv, "vol");
  for (const x of $("levels").querySelectorAll("[data-second]")) { x.value = song.layer?.[x.dataset.second] ?? ""; x.classList.toggle("in", !!x.value); }
}
function drawPanel() {
  for (const el of document.querySelectorAll("[data-panel]")) { const k = el.dataset.panel, open = k === panel; if (!open) { if (!el.hidden) { el.hidden = true; el.innerHTML = ""; } continue; }
    if (el.hidden || el.stamp !== k + M.fromLoop(song, k)) { el.hidden = false; el.stamp = k + M.fromLoop(song, k); el.dataset.k = k; el.innerHTML = `<p class="silent" hidden>You have not drawn this drum yet, so you will not hear a change. Tap some steps first.</p><div class="knobs">${(KNOBS[k] ?? (M.fromLoop(song, k) ? KNOBS.loop : KNOBS.drum)).map((c) => { const h = ctlHtml(k, c), n = NAMED[k]?.[c]; return n ? h.replace(M.CONTROLS[c][0], n) : h; }).join("")}</div><div class="row"><button data-reset="${k}">Reset this sound</button></div>`; }
    else for (const i of el.querySelectorAll("[data-c]")) if (document.activeElement !== i) { i.value = getCtl(k, i.dataset.c); i.previousElementSibling.value = ctlText(i.dataset.c, +i.value); } }
  const note = panel in M.LANES && document.querySelector(`[data-panel="${panel}"] .silent`); if (note) note.hidden = song.drums[panel].some(Boolean) || song.groove !== null || M.fromLoop(song, panel);
  for (const b of document.querySelectorAll("[data-adj]")) { b.setAttribute("aria-expanded", b.dataset.adj === panel); b.classList.toggle("in", changed(b.dataset.adj)); }
}
function drawEdit() { // sounds and volumes of every drum, the loop, and the bass grid
  if (!song) return; drawPanel(); $("chordhint").hidden = song.tracks.keys.on; press("bassname", song.tracks.bass.on); const many = (song.rolls ?? []).filter(Boolean).length; $("rolls").value = !many ? "0" : many > 5 ? "1.6" : "0.8"; $("slides").value = (song.slide ?? []).some(Boolean) ? "1" : "0"; for (const c of cells) if (c.dataset.l === "hat") { const n = song.rolls?.[half * 16 + +c.dataset.i]; c.textContent = n && +c.dataset.v ? { 2: "2", 3: "3", 4: "4", 5: "3", 6: "6", 8: "8" }[n] : ""; } for (const b of document.querySelectorAll("[data-keep]")) press(b, ui.keepsounds); press("morelanes", ui.lanes); for (const el of $("grid").children) el.hidden = !ui.lanes && ["ghost", "rim", "ride", "perc"].includes(el.dataset.ln) && !song.drums[el.dataset.ln].some(Boolean); press("keepchords", song.lock.keys && song.lock.key); $("brk").value = song.brk ?? ""; $("kitall").options[0].hidden = $("kitall").options[0].disabled = !M.LOOPS[song.brk]; $("kitall").value = M.LOOPS[song.brk] ? song.parts?.kick ?? song.parts?.snare ?? song.parts?.hat ?? "" : song.tracks.drums.inst; $("genre").value = ui.genre; $("subinst").value = song.tracks.bass.inst; $("sublen").value = song.sublen ?? "mid"; $("subvol").value = song.tracks.bass.vol;
  for (const el of $("grid").querySelectorAll("[data-lk]")) { el.value = song.parts?.[el.dataset.lk] ?? ""; const o = el.options[0]; if (o) o.textContent = song.brk && M.LOOP_PARTS.includes(el.dataset.lk) ? "From the loop" : "Same as the kit"; } drawLevels();
  const line = M.sketchBass(song); for (const c of subs) { const on = line[half * 16 + +c.dataset.i] === +c.dataset.r; c.dataset.v = on ? 2 : 0; c.setAttribute("aria-label", `Bass note ${c.dataset.r} step ${+c.dataset.i + 1}, ${on ? "on" : "off"}`); }
  for (const b of $("subgrid").querySelectorAll("[data-note]")) b.textContent = song.tracks.keys.on ? ["6", "7", "Root", "2", "3", "4", "5", "6"][+b.dataset.note - 1] : M.KEYS[M.subNote(song, +b.dataset.note) % 12].replace("b", "♭");
}

/* ---------- moving parts ---------- */
let shown = {}, lineNo = -1;
function frame() {
  requestAnimationFrame(frame);
  const h = eng.heard(); if (!$("levels").closest("section").hidden && !document.hidden) for (const m of document.querySelectorAll("[data-vu]")) { const v = eng.level(m.dataset.vu).toFixed(2); if (m.v !== v) { m.v = v; m.style.setProperty("--v", v); } }
  if (!h) { if (shown.live && !eng.playing) { for (const e of document.querySelectorAll(".now,.hit,#pos .on,#mirror .on")) e.classList.remove("now", "hit", "on"); shown = {}; lineNo = -1; } return; }
  shown.live = true;
  const b = Math.max(0, h.bar), step = h.beat * 4 + Math.min(3, Math.floor(h.frac * 4)), sec = M.sectionAt(song, b), ci = M.chordIndex(song, b), dots = $("pos").querySelectorAll("i");
  if (shown.beat !== h.beat || shown.bar !== h.bar) dots.forEach((d, i) => d.classList.toggle("on", i === h.beat));
  if (shown.bar !== h.bar || shown.count !== h.count) {
    $("barno").textContent = h.count ? "Get" : sec.at + 1; $("secname").textContent = h.count ? "ready" : `of ${sec.len}${sec.mix ? " " + sec.name : ""}`;
    if (!h.count) { markLine(b); for (const x of $("parts").children) x.classList?.toggle("now", +x.dataset.i === sec.i && !!sec.mix); if (ui.drill && b % ui.drill === 0) dropWord(); }
  }
  if (!h.count) {
    const el = $("chords").children; if (shown.ci !== ci) showChord(ci); const mb = b % total(); if (shown.mb !== mb) { shown.mb = mb; for (const x of $("measures").querySelectorAll("button")) x.classList.toggle("now", +x.dataset.b === mb); } if (shown.ci !== ci) for (let i = 0; i < el.length; i++) el[i].classList.toggle("now", i === ci);
    el[ci]?.style.setProperty("--p", ((b % song.rate) * 16 + h.beat * 4 + h.frac * 4) / (16 * song.rate));
    const col = b % 2 === half ? step : -1; if (shown.col !== col) for (const c of cells) c.classList.toggle("hit", +c.dataset.i === col), 0; if (shown.col !== col) for (const c of subs) c.classList.toggle("hit", +c.dataset.i === col);
    shown.col = col; shown.ci = ci;
  }
  shown.beat = h.beat; shown.bar = h.bar; shown.count = h.count;
}

/* ---------- words: rhymes, syllables, colour ---------- */
const dict = new Map(), perfect = new Map(), slant = new Map(), VOW = /[A-O]/;
const CODA = { m: "n", n: "n", p: "n", b: "s", d: "s", g: "s", k: "s", q: "s", u: "s", f: "f", v: "f", s: "f", t: "f", w: "f", z: "f", x: "f", "+": "f", c: "f", h: "f", l: "l", r: "r" };
function tail(code) { let i = code.lastIndexOf("'"); i = i > 0 ? i - 1 : code.search(/[A-O][^A-O]*$/); return i < 0 ? code : code.slice(i).replace(/'/g, ""); }
const loose = (t) => [...t].map((c) => (VOW.test(c) ? c : CODA[c] ?? "")).join("").replace(/([a-z])\1+/g, "$1");
let words = [];
const dictReady = fetch("rhymes.json").then((r) => r.json()).then((list) => {
  list.forEach((l, i) => { const [w, code] = l.split(" "), t = tail(code), e = { w, code, i, t, s: loose(t) }; dict.set(w, e); (perfect.get(t) ?? perfect.set(t, []).get(t)).push(e); (slant.get(e.s) ?? slant.set(e.s, []).get(e.s)).push(e); });
  words = list.slice(280, 4200).map((l) => l.split(" ")[0]).filter((w) => w.length > 3 && !/(ing|ed|ly|s)$/.test(w)); drawPad(); find();
}).catch(() => { $("rhymes").textContent = "The rhyme dictionary did not load. Reload the page to try again."; });
const norm = (w) => w.toLowerCase().replace(/’/g, "'").replace(/^'+|'+$/g, "");
// Arabic words make their own entry from their letters, so any word has a rhyme colour and a syllable count, in dialect too.
let arWords = [], arSame = new Map(), arClose = new Map(), arAsked = null;
const arabicWords = () => (arAsked ??= fetch("rhymes-ar.json").then((r) => r.json()).then((l) => { arWords = l; for (const w of l) { const k = rhymeAr(w); if (!k) continue; (arSame.get(k[0]) ?? arSame.set(k[0], []).get(k[0])).push(w); (arClose.get(k[1]) ?? arClose.set(k[1], []).get(k[1])).push(w); } find(true); }).catch(() => { arAsked = null; }));
const SMALL_AR = new Set("من في على الى عن مع ما لا يا و او ان هو هي انا انت نحن هم دا دي ده هذا هذه كل لو لم لن قد بس كان".split(" "));
function look(w) { if (ARABIC.test(w)) { const p = plainAr(w), k = rhymeAr(p); return k && p.length > 2 && !SMALL_AR.has(p) ? { w: p, s: "ar" + k[0] } : null; } w = norm(w); return dict.get(w) ?? (/in'?$/.test(w) ? dict.get(w.replace(/in'?$/, "ing")) : null) ?? dict.get(w.replace(/'s$/, "")) ?? null; }
function syll(w) { if (ARABIC.test(w)) return syllablesAr(w); const e = look(w); if (e) return (e.code.match(/[A-O]/g) ?? []).length; if (/^\d+$/.test(w)) return w.length; const m = w.toLowerCase().replace(/[^a-z]/g, "").replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").match(/[aeiouy]{1,2}/g); return m ? m.length : 1; }
const SMALL = new Set("the a an and or but of to in on at is it i i'm my me you your we he she they with for from that this so as be was are if up do no not its it's by".split(" "));
const TINT = ["#ff5a36", "#2f9bff", "#e8a800", "#c04be0", "#00a88f", "#ff7fae"], WORD = /[A-Za-z0-9’'\u0621-\u0652\u0670-\u06D3]+/g, HEAD = /^\s*(\[.*\])?\s*$/;
let bars = [];
function drawPad() {
  const lines = $("lyrics").value.split("\n"), fam = new Map(); let n = 0, total = 0; bars = [];
  if (ui.colour && (dict.size || ARABIC.test($("lyrics").value))) lines.forEach((l, i) => { for (const w of l.match(WORD) ?? []) { const e = look(w); if (!e || SMALL.has(norm(w))) continue; const f = fam.get(e.s) ?? fam.set(e.s, []).get(e.s); f.push([i, e.w]); } });
  const col = new Map(); let c = 0; for (const [k, l] of fam) if (l.some(([i, w]) => l.some(([j, x]) => x !== w && Math.abs(i - j) <= 4))) col.set(k, TINT[c++ % 6]);
  $("mirror").innerHTML = lines.map((l, i) => {
    const skip = HEAD.test(l); let s = 0; if (!skip) { bars.push(i); n++; }
    const html = l.replace(/[A-Za-z0-9’'\u0621-\u0652\u0670-\u06D3]+|[&<>"]/g, (w) => { if (w.length === 1 && /[&<>"]/.test(w)) return esc(w); if (!skip) s += syll(w); const e = !SMALL.has(norm(w)) && look(w), t = e && col.get(e.s); return t ? `<span style="--c:${t}">${esc(w)}</span>` : esc(w); });
    total += s; return `<div data-n="${skip ? "" : n}" data-s="${skip ? "" : s}">${html || "\u200b"}</div>`;
  }).join("");
  $("count").textContent = n ? `${n} ${n === 1 ? "line" : "lines"}, about ${Math.round(total / n)} syllables a line` : "One line per bar. The number on the right counts syllables.";
  lineNo = -1; if (shown.live && !shown.count) markLine(Math.max(0, shown.bar ?? 0));
}
function markLine(bar) {
  const i = ui.follow && bars.length ? bars[Math.floor(bar / ui.perline) % bars.length] : -1; if (i === lineNo) return;
  const d = $("mirror").children; d[lineNo]?.classList.remove("on"); d[i]?.classList.add("on"); lineNo = i;
}
function caretWord() { const t = $("lyrics"), l = t.value.slice(0, t.selectionStart).match(/[A-Za-z’'\u0621-\u0652\u0670-\u06D3]+(?=[^A-Za-z\u0621-\u0652\u0670-\u06D3]*$)/); return l ? norm(l[0]) : ""; }
let lastFind = "";
function find(force) {
  const typed = $("rword").value.trim(); if (ARABIC.test(typed)) {
    if (typed === lastFind && !force) return; lastFind = typed; arabicWords(); const box = $("rhymes"), p = plainAr(typed), k = rhymeAr(p), seen = new Set([p]), take = (l, n) => { const o = []; for (const x of l ?? []) { const y = plainAr(x).replace(/^(وال|بال|فال|ال|و|ب|ل|ف)(?=.{3})/, ""); if (!seen.has(y) && !p.endsWith(y) && o.length < n) { seen.add(y); o.push(x); } } return o; };
    if (!k) { box.innerHTML = ""; return; } const a = take(arSame.get(k[0]), 32), b = take(arClose.get(k[1]), 24);
    box.innerHTML = [["Perfect", a], ["Slant", b]].filter((g) => g[1].length).map(([n, l]) => `<section><h3>${n}</h3><div>${l.map((x) => `<button type="button">${esc(x)}</button>`).join("")}</div></section>`).join("") || `<p>Nothing close to “${esc(typed)}”. Try its last syllable as a word.</p>`; return;
  }
  const w = norm(typed); if (!dict.size || (w === lastFind && !force)) return; lastFind = w; const e = look(w), box = $("rhymes");
  if (!w) { box.innerHTML = `<p>Rhymes appear as you write. Tap one to drop it into your line.</p>`; return; }
  if (!e) { box.innerHTML = `<p>No pronunciation for “${esc(w)}”. Try a word that sounds the same.</p>`; return; }
  const seen = new Set([e.w, w]), take = (l, n, ok = () => true) => { const o = []; for (const x of l ?? []) if (!seen.has(x.w) && !x.w.includes("'") && x.code !== e.code && ok(x) && o.length < n) { seen.add(x.w); o.push(x.w); } return o; };
  const vs = (c) => c.replace(/[^A-O]/g, ""), v = vs(e.code), two = v.slice(-2), a = take(perfect.get(e.t), 24);
  const multi = v.length > 1 ? take([...dict.values()], 16, (x) => vs(x.code).endsWith(two) && loose(x.t).slice(-1) === e.s.slice(-1)) : [], b = take(slant.get(e.s), 20);
  box.innerHTML = [["Perfect", a], ["Multi-syllable", multi], ["Slant", b]].filter((g) => g[1].length).map(([n, l]) => `<section><h3>${n}</h3><div>${l.map((x) => `<button type="button">${x}</button>`).join("")}</div></section>`).join("") || `<p>Nothing close to “${esc(w)}”. Try its last syllable as a word.</p>`;
}
function dropWord() { if (ui.lang === "ar") { arabicWords().then(() => { const l = arWords.slice(300, 4500).filter((w) => w.length > 3 && w.length < 8); if (l.length) { $("word").textContent = l[(Math.random() * l.length) | 0]; $("word").classList.add("live"); } }); return; } if (words.length) { $("word").textContent = words[(Math.random() * words.length) | 0]; $("word").classList.add("live"); } }

/* ---------- transport ---------- */
let waking = false;
async function toggle() {
  if (eng.playing) return eng.stop(); if (waking) return; waking = true; // tapping again while it loads must not start it twice
  try { const p = eng.wake(); await p; $("play").textContent = "Loading"; let want; do { want = song; await eng.loadSong(want); } while (want !== song); eng.setSong(song); eng.g.out.gain.value = (ui.vol / 100) ** 1.5; await eng.play(eng.startAt ?? eng.region?.from ?? 0); eng.startAt = null; }
  catch { say("The sounds did not load. Check your connection, then press play again."); } finally { waking = false; eng.onState(); }
}
eng.onState = () => { $("play").textContent = eng.playing ? "Stop" : "Play"; if (!eng.playing) { $("barno").textContent = "1"; $("secname").textContent = "of " + M.sectionAt(song, 0).len; if (recording && !starting) endTake(); } };
eng.onLoad = () => { for (const d of $("mixer").children) d.querySelector("h3").textContent = M.TRACK_NAMES[d.dataset.t]; if (eng.loading && song) for (const t of M.TRACKS) if (eng.loading[song.tracks[t].inst]) $("mixer").querySelector(`[data-t=${t}] h3`).textContent = "Loading"; };
const setBpm = (v, o) => { v = clamp(Math.round(v) || song.bpm, 50, 190); if (v !== song.bpm) edit((s) => { s.bpm = v; }, o); $("bpm").value = v; };
let taps = [];
function tap() { const t = performance.now(); if (t - taps.at(-1) > 2000) taps = []; taps.push(t); taps = taps.slice(-6); if (taps.length > 2) { setBpm((60000 * (taps.length - 1)) / (taps.at(-1) - taps[0])); say(`Tapped ${song.bpm} BPM`); } else say("Keep tapping the beat"); }

/* ---------- files ---------- */
const inClaude = !!window.claude?.use, dl = inClaude ? window.claude.use("downloads").catch(() => null) : null;
async function saveFile(filename, blob) {
  if (inClaude) { const d = await dl; if (!d) throw Error("Saving files is not available in this view."); await d.save({ filename, data: blob }); return; }
  const ios = window.webkit?.messageHandlers?.sixteensSave;
  if (ios) { // the iPhone app takes the file a piece at a time, then opens the share sheet
    const b = new Uint8Array(await blob.arrayBuffer()), step = 393216; if (!b.length) throw new Error("There was nothing to save.");
    for (let i = 0; i < b.length; i += step) { let s = ""; const part = b.subarray(i, i + step); for (let k = 0; k < part.length; k += 32768) s += String.fromCharCode(...part.subarray(k, k + 32768)); await ios.postMessage({ name: filename, first: i === 0, last: i + step >= b.length, data: btoa(s) }); }
    return; }
  if (window.SixteensAndroid) { // the Android app writes the file itself, a piece at a time
    const id = window.SixteensAndroid.begin(filename, blob.type || "application/octet-stream"); if (!id) throw new Error("There is no room to save on this phone.");
    const b = new Uint8Array(await blob.arrayBuffer()); for (let i = 0; i < b.length; i += 393216) { let s = ""; const part = b.subarray(i, i + 393216); for (let k = 0; k < part.length; k += 32768) s += String.fromCharCode(...part.subarray(k, k + 32768)); if (!window.SixteensAndroid.write(id, btoa(s))) throw new Error("There is no room to save on this phone."); }
    window.SixteensAndroid.end(id); return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const fileName = () => `9hop-${song.style}-${M.KEYS[song.key]}-${song.mode}-${song.bpm}bpm`.toLowerCase();
async function exportAs() {
  const btn = $("mp3"), msg = (t) => { $("exmsg").textContent = t; }, s = structuredClone(song), n = $("len").value === "song" ? M.formBars(s) : +$("len").value, pct = (what) => (p) => msg(`${what}, ${Math.round(p * 100)}%`); btn.disabled = true;
  try { const blob = await toMp3(await eng.render(s, n, { onProgress: pct("Rendering the mix") }), pct("Encoding MP3")), file = fileName() + ".mp3"; msg("Ready to save."); await saveFile(file, blob); msg(`Saved ${file}`); }
  catch (e) { msg(e?.code === "declined" ? "Not saved." : e?.message || "The export failed. Try a shorter length."); } finally { btn.disabled = false; }
}
/* ---------- the download page ---------- */
const WANT = ["mix", "stems", "midi", "midis", "mp3", "words"];
// Every sound you really hear in this beat, in the order of a mixing desk. What you muted stays out.
function soundsIn(s, bars) {
  const used = new Set(); for (let b = 0; b < bars; b++) for (const e of M.renderBar(s, b)) if (e.k === "brk") { for (const k of M.LOOP_PARTS) if (M.fromLoop(s, k) && !s.mute?.[k]) used.add(k); } else used.add(e.k ? M.partOf(e.k) : e.t);
  return [...Object.keys(M.DRUM_PARTS).filter((k) => k !== "brk"), "bass", "keys", "lead", "pad"].filter((k) => used.has(k));
}
const clean = (t) => t.replace(/♭/g, "b").replace(/♯/g, "#").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim(), keyName = (s) => `${M.KEYS[s.key]} ${M.MODES[s.mode].toLowerCase()}`, nameOf = (s) => s.title ?? title(s).split(",")[0], beatName = (s) => clean(nameOf(s)) || "Beat";
let getting = null;
function drawGet() {
  const s = song, n = +$("getlen").value, list = soundsIn(s, Math.min(16, n)), w = ui.want, secs = (n * 240) / s.bpm, parts = []; for (const b of $("want").children) { press(b, w.includes(b.dataset.want)); b.disabled = !!getting; }
  if (document.activeElement !== $("getname")) $("getname").value = s.title ?? (ui.lang === "ar" ? tr(nameOf(s)) : null) ?? nameOf(s); $("getname").disabled = !!getting; $("getabout").textContent = `${s.bpm} BPM, ${keyName(s).replace("b ", "♭ ")}`; if (w.includes("mix")) parts.push("the full beat in WAV"); if (w.includes("mp3")) parts.push("an MP3"); if (w.includes("stems")) parts.push(`${list.length} instruments in WAV`); if (w.includes("midi")) parts.push("one MIDI with everything"); if (w.includes("midis")) parts.push(`${list.length} MIDI files`); if (w.includes("words")) parts.push("your lyrics");
  $("getlist").innerHTML = parts.length ? `You get ${parts.join(", ").replace(/, ([^,]*)$/, parts.length > 1 ? " and $1" : ", $1")}. ${clock(secs)} long.${w.includes("stems") || w.includes("midis") ? `<br>Instruments: ${list.map((k) => soundName(k)).join(", ")}.` : ""}` : "Choose at least one."; $("getgo").disabled = !parts.length || !!getting; $("getlen").disabled = $("allstudio").disabled = !!getting; $("getstop").hidden = $("getbar").hidden = !getting;
}
async function getFiles() {
  const s = structuredClone(song), n = +$("getlen").value, w = ui.want, list = soundsIn(s, n), top = `9HOP ${beatName(s)} ${s.bpm}bpm ${keyName(s)}`, files = [], text = (t) => new TextEncoder().encode(t), msg = (t) => { $("getmsg").textContent = t; }, me = (getting = { stop: false }), num = (i) => String(i + 1).padStart(2, "0");
  const jobs = (w.includes("mix") || w.includes("mp3") ? 1 : 0) + (w.includes("stems") ? list.length + (eng.loop && !s.mute?.loop ? 1 : 0) : 0) + (w.includes("mp3") ? 1 : 0); let done = 0; const on = (what) => (p) => { if (me.stop) throw Object.assign(new Error(), { code: "stopped" }); $("getbar").value = (done + p) / Math.max(1, jobs); msg(`${what}, ${Math.round(((done + p) / Math.max(1, jobs)) * 100)}%`); }, check = () => { if (me.stop) throw Object.assign(new Error(), { code: "stopped" }); };
  drawGet(); $("getbar").value = 0;
  try {
    const say1 = (what) => { const f = on(what); return (p) => { if (!me.stop) f(p); }; };
    if (w.includes("mix") || w.includes("mp3")) { const mix = await eng.render(s, n, { onProgress: say1("Mixing the full beat") }); check(); done++; if (w.includes("mix")) files.push([`${top}.wav`, toWav24(mix, 0.028)]); // the master is 18 thousandths of a second late, so that is cut off as well
      if (w.includes("mp3")) { const b = await toMp3(mix, on("Making the MP3")); files.push([`${top}.mp3`, new Uint8Array(await b.arrayBuffer())]); done++; } }
    if (w.includes("stems")) for (const [i, k] of list.entries()) { // each sound alone, all the same length and all starting on beat one, at the level it has in the mix
      const x = structuredClone(s), drum = isDrum(k); x.solo = drum ? { [k]: true } : {}; for (const t of M.TRACKS) x.tracks[t].solo = drum && t === "drums";
      const buf = await eng.render(x, n, { only: drum ? "drums" : k, onProgress: say1(`Making ${soundName(k)}`) }); check(); files.push([`${top}/WAV/${num(i)} ${soundName(k)}.wav`, toWav24(buf, drum || k === "bass" ? 0.016 : 0.01, 0.5)]); done++;
    }
    if (w.includes("stems") && eng.loop && !s.mute?.loop) { files.push([`${top}/WAV/Your own loop.wav`, toWav24(await eng.render(s, n, { only: "loop", onProgress: say1("Making your own loop") }), 0.01, 0.5)]); done++; }
    if (w.includes("midi")) files.push([`${top}.mid`, M.toMidi(s, n)]); if (w.includes("midis")) list.forEach((k, i) => files.push([`${top}/MIDI/${num(i)} ${soundName(k)}.mid`, M.toMidi(s, n, k)])); if (w.includes("words") && ui.lyrics.trim()) files.push(["Lyrics.txt", text(ui.lyrics.replace(/\n/g, "\r\n"))]);
    if (!files.length) { msg("There is nothing to put in the file. Turn a sound on, or write some lyrics first."); return; }
    let name, blob; if (files.length === 1) { const [f, d] = files[0]; name = f.split("/").pop(); if (f.includes("/")) name = `${top} ${name}`; blob = new Blob([d], { type: /wav$/.test(name) ? "audio/wav" : /mp3$/.test(name) ? "audio/mpeg" : /mid$/.test(name) ? "audio/midi" : "text/plain" }); }
    else {
      const info = [title(s).replace(/♭/g, "b"), "", `Tempo: ${s.bpm} BPM`, `Key: ${keyName(s)}`, `Length: ${n} bars`, ...(s.tracks.keys.on ? [`Chords: ${s.chords.map((c) => M.chordName(s, c).replace(/♭/g, "b")).join(" | ")}${s.rate === 2 ? " (two bars each)" : ""}`] : []), "", "In your studio program (FL Studio, Ableton, Logic, Pro Tools):", `1. Set the tempo to ${s.bpm}.`, "2. Drop all the WAV files at the very start, each on its own track. They line up by themselves.", "3. The WAV files are 24 bit, 44.1 kHz, and 6 dB quieter than in the app, so you have room to mix.", "4. In the MIDI files the drums use the General MIDI notes: kick 36, snare 38, hi-hat 42, open hat 46. Where the 808 slides, a second note takes over: turn on slide or portamento.", "", "The beat is yours to use. Please keep these credits with a release that uses the sounds:", "jRhodes3d by Jeff Learman (CC BY 4.0); DrumGizmo DRSKit (CC BY 4.0); electric grand and Wurlitzer by Greg Sullivan (CC BY 3.0); nylon guitar from FluidR3 GM by Frank Wen (CC BY 3.0); drum performances from the Groove MIDI Dataset by Google Magenta (CC BY 4.0). Everything else is CC0 or public domain.", "", `Beat code: ${encode(s)}`];
      files.push(["Read me.txt", text(info.join("\r\n"))]); blob = toZip(files.map(([f, d]) => [f.startsWith(top + "/") ? f : `${top}/${f}`, d])); name = `${top}.zip`;
    }
    msg("Ready. Saving the file."); await saveFile(name, blob); msg(`Saved: ${name}`);
  } catch (e) { msg(e?.code === "stopped" ? "Stopped. Nothing was saved." : e?.code === "declined" ? "Not saved." : /memory|alloc|length/i.test(e?.message ?? "") ? "This is too long for this device. Choose fewer bars." : e?.message || "It did not work. Try fewer bars."); } finally { getting = null; drawGet(); }
}
const encode = (s) => btoa(JSON.stringify({ ...s, drums: Object.fromEntries(Object.entries(s.drums).map(([k, v]) => [k, v.map((x) => Math.round(x * 20).toString(36).slice(-1)).join("")])) }));
const decode = (c) => { if (c.length > 60000) throw Error("too long"); const s = JSON.parse(atob(c.trim()), (k, v) => (k === "__proto__" || k === "constructor" ? undefined : v)); s.drums = Object.fromEntries(Object.entries(s.drums).map(([k, v]) => [k, [...v].map((x) => Math.min(1, parseInt(x, 36) / 20))])); return s; };
async function copy(text, id, ok) { try { await navigator.clipboard.writeText(text); $(id).textContent = ok; } catch { $(id).textContent = "Copying was blocked by the browser."; } }

/* ---------- takes ---------- */
let recording = false, starting = false, takeNo = 0;
async function record() {
  if (recording) return eng.stop();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { $("recmsg").textContent = "This browser view has no microphone access. Open the page in a desktop browser to record."; return; }
  starting = true; $("rec").disabled = true;
  try {
    if (eng.playing) eng.stop();
    await eng.armMic(); await eng.loadSong(song); eng.setSong(song);
    const was = eng.countIn; eng.countIn = true; eng.startRec(); await eng.play(0); eng.countIn = was;
    recording = true; $("rec").textContent = "Stop recording"; $("recmsg").textContent = "Recording. One bar of clicks, then you are in.";
  } catch (e) { eng.closeMic(); $("recmsg").textContent = e?.name === "NotAllowedError" ? "Microphone access is off. Allow it for this page, then try again." : e?.name === "NotFoundError" ? "No microphone found." : "Recording could not start."; }
  finally { starting = false; $("rec").disabled = false; }
}
async function endTake() {
  recording = false; $("rec").textContent = "Record a take"; const blob = await eng.stopRec(), n = ++takeNo, ext = blob.type.includes("mp4") ? "m4a" : "webm", d = document.createElement("div");
  $("recmsg").textContent = "Takes stay until you close the page. Save the ones you want.";
  d.innerHTML = `<strong></strong><audio controls></audio><div class="row"><button data-a="s">Save take</button><button data-a="x">Delete</button></div>`; d.firstChild.textContent = `Take ${n}, ${title(song)}`; const url = URL.createObjectURL(blob); d.querySelector("audio").src = url;
  d.onclick = async (e) => { const a = e.target.dataset.a; if (a === "x") { URL.revokeObjectURL(url); d.remove(); } if (a === "s") try { await saveFile(`take-${n}-${fileName()}.${ext}`, blob); } catch (er) { $("recmsg").textContent = er?.code === "declined" ? "Not saved." : "This take could not be saved here."; } };
  $("takes").prepend(d);
}

/* ---------- library ---------- */
// Every beat you leave behind is kept for a while, saved or not, so nothing good gets lost.
function remember(s, lyrics, name) {
  if (!s) return; const key = (x) => JSON.stringify([x.brk, x.sub, x.drums, x.seeds, x.bpm]), k = key(s); let n = 0, w = 0;
  if (!lyrics && ui.recent.some((b) => b.lyrics && key(b.song) === k)) return;
  ui.recent = [{ name: name ?? title(s), song: structuredClone(s), at: Date.now(), ...(lyrics ? { lyrics } : null) }, ...ui.recent.filter((b) => key(b.song) !== k || (b.lyrics && b.lyrics !== lyrics))].filter((b) => (b.lyrics ? w++ < 40 : n++ < 25)); drawMine(); // words are never pushed out by new beats
}
// Opens the words of a saved beat. What you were writing goes to "Beats you made lately", so nothing is lost.
function openWords(b) {
  const now = ui.lyrics; if (now.trim() && !isSample(now) && now !== b.lyrics && !ui.saved.some((x) => x.lyrics === now)) remember(song, now); $("lyrics").value = ui.lyrics = b.lyrics ?? ""; drawPad(); persist(); return now !== ui.lyrics && now.trim() && !isSample(now);
}
const when = (t) => { const m = Math.round((Date.now() - t) / 60000); return !t ? "" : m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString(); };
const wordsBtn = (b, i, kind) => (b.lyrics?.trim() && !isSample(b.lyrics) ? `<button data-m="${kind}" data-i="${i}" data-a="words" aria-label="Open the words of ${esc(b.name)}">Words</button>` : "");
function drawMine() {
  const about = (b) => (/BPM$/.test(b.name) ? "" : b.song ? `${b.song.bpm} BPM, ${M.KEYS[b.song.key]?.replace("b", "♭")} ${M.MODES[b.song.mode]?.toLowerCase()}` : "");
  const row = (b, i, kind) => { const btn = (a, t, more = "") => `<button data-m="${kind}" data-i="${i}" data-a="${a}"${more}>${t}</button>`; return `<div>${btn("play", "▶", ` aria-label="Play ${esc(b.name)}"`)}<span><b>${esc(b.name)}</b><small>${[about(b), when(b.at), b.lyrics?.trim().split("\n")[0].slice(0, 44)].filter(Boolean).map(esc).join(", ")}</small></span><div class="do">${kind === "saved" ? btn("name", "Rename") : btn("keep", "Save")}${btn("get", "Download", ` aria-label="Download ${esc(b.name)}"`)}${wordsBtn(b, i, kind)}${kind === "saved" ? btn("del", "Delete", ` aria-label="Delete ${esc(b.name)}"`) : ""}</div></div>`; };
  $("minesaved").innerHTML = ui.saved.map((b, i) => row(b, i, "saved")).join("") || `<p class="hint">Nothing saved yet. Press “Save this beat”, and it stays here with your lyrics.</p>`;
  $("minerecent").innerHTML = ui.recent.map((b, i) => row(b, i, "recent")).join("") || `<p class="hint">Beats you make will show up here.</p>`;
}
function drawLibrary() { drawMine(); $("library").innerHTML = ui.saved.length ? ui.saved.map((b, i) => `<div><span>${esc(b.name)}</span><button data-i="${i}" data-a="load">Load</button><button data-i="${i}" data-a="del" aria-label="Delete ${esc(b.name)}">Delete</button></div>`).join("") : `<p>Beats you save, with their lyrics, are kept in this browser.</p>`; }

/* ---------- wiring ---------- */
function wire() {
  const on = (id, ev, fn) => $(id).addEventListener(ev, fn), flip = (id, fn) => on(id, "click", () => fn());
  flip("play", toggle); flip("more", () => view(!ui.simple)); flip("new", () => { fresh(); if (!eng.playing) toggle(); }); flip("undo", () => go(at - 1)); flip("redo", () => go(at + 1));
  on("vibeform", "submit", (e) => { e.preventDefault(); $("vibe").blur(); const text = $("vibe").value.trim(), said = understand(text), { opts, got } = M.readVibe(said); const g = heardGenre(said); fresh(opts, said); if (g && !got.length) got.push(g.toLowerCase()); if (song.modern) got.splice(0, got.length, M.MODERN[song.modern].n, ...got.filter((x) => x !== M.STYLES.trap.name && !/^(trap|drill)$/.test(x))); if (text) say(got.length ? "Heard: " + got.join(", ") : "Nothing I know in there, so here is a fresh one. Try a style, tempo, key or instrument."); if (!eng.playing) toggle(); });
  on("styles", "click", (e) => { const s = e.target.dataset.style; if (s) fresh({ style: s }); });
  on("key", "change", (e) => edit((s) => { s.key = +e.target.value; })); on("mode", "change", (e) => { const s = structuredClone(song); s.mode = e.target.value; commit(M.newChords(s)); });
  on("jazz", "change", (e) => commit(M.setJazz(song, +e.target.value))); on("rate", "change", (e) => edit((s) => { s.rate = +e.target.value; }));
  flip("newchords", () => { sel = -1; $("chordedit").hidden = true; commit(M.newChords(song)); }); flip("addchord", () => edit((s) => { s.chords.push({ ...s.chords.at(-1) }); }));
  flip("lockkey", () => edit((s) => { s.lock.key = !s.lock.key; })); flip("lockbpm", () => edit((s) => { s.lock.bpm = !s.lock.bpm; }));
  on("chords", "click", (e) => { const b = e.target.closest("button"); if (!b) return; const i = +b.dataset.i; if (!eng.playing) eng.audition(M.voicings(song)[i]).catch(() => {}); sel = sel === i ? -1 : i; editor(); draw(); });
  on("chordedit", "change", (e) => { const k = e.target.dataset.c; if (!k) return; edit((s) => { if (k === "r") s.chords[sel].r = (+e.target.value - s.key + 12) % 12; else s.chords[sel].q = e.target.value; }); editor(); if (!eng.playing) eng.audition(M.voicings(song)[sel]).catch(() => {}); });
  on("chordedit", "click", (e) => { const a = e.target.dataset.a; if (!a) return; edit((s) => { if (a === "fit") s.chords[sel] = M.fitting(song)[e.target.dataset.i]; if (a === "del") s.chords.splice(sel, 1); }); if (a === "fit" && !eng.playing) eng.audition(M.voicings(song)[sel]).catch(() => {}); if (a === "del") sel = -1; editor(); draw(); });
  on("tabs", "click", (e) => { const k = e.target.dataset.tab; if (k) tab(k); });
  document.querySelector("main").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const box = b.closest(".list[data-from]");
    if (box && b.dataset.v !== undefined) { const s = $(box.dataset.from); s.value = b.dataset.v; s.dispatchEvent(new Event("change", { bubbles: true })); }
    if (b.dataset.on) { if (!song.tracks[b.dataset.on].on) wanted(b.dataset.on); } if (b.dataset.on) edit((s) => { s.tracks[b.dataset.on].on = !s.tracks[b.dataset.on].on; }); if (b.dataset.roll) commit(M.reroll(song, b.dataset.roll));
    if (b.dataset.p && b.closest("#progs")) { sel = -1; editor(); edit((s) => { s.chords = JSON.parse(b.dataset.p); }); }
  });
  // tempo and loop page
  on("bpmslide", "input", (e) => setBpm(+e.target.value, { history: false })); on("bpmslide", "change", () => edit(() => {})); on("speeds", "click", (e) => { const v = e.target.closest("button")?.dataset.bpm; if (v) setBpm(+v); });
  const loopLen = (len) => { const at = eng.heard()?.bar ?? eng.region?.from ?? 0; setLoop(Math.floor((Math.max(0, at) % total()) / Math.max(1, len)) * len, len); say(len ? `Repeating ${$("nowloop").textContent}` : "Loop off"); };
  on("region", "click", (e) => { const len = e.target.dataset.len; if (len !== undefined) loopLen(+len); }); on("qloop", "change", (e) => loopLen(+e.target.value));
  const toBar = (b) => { if (eng.playing) eng.jump(b); else { eng.startAt = b; toggle(); } };
  on("measures", "click", (e) => { const x = e.target.closest("button")?.dataset.b; if (x === undefined) return; if (eng.region) setLoop(+x, eng.region.len); toBar(eng.region?.from ?? +x); });
  // players
  on("players", "click", (e) => { const b = e.target.closest("button"); if (b) { const t = b.parentNode.dataset.t; if (!song.tracks[t].on) wanted(t); edit((s) => { s.tracks[t].on = !s.tracks[t].on; }); say(`${M.TRACK_NAMES[t]} ${song.tracks[t].on ? "playing" : "stopped"}`); } });
  on("players", "change", (e) => { const t = e.target.closest("[data-t]").dataset.t; if (t === "drums" && song.brk) return setKit(e.target.value); wanted(t); edit((s) => { s.tracks[t].inst = e.target.value; s.tracks[t].on = true; }); });
  const beat = (i) => { edit((s) => { M.useGroove(s, i); s.tracks.drums.on = true; }); if (i !== null) say(M.grooveName(i)); };
  on("beat", "change", (e) => beat(e.target.value === "" ? null : +e.target.value));
  const step = (d) => { const g = song.groove === null ? null : M.GROOVES[song.groove].g, l = M.GROOVES.map((x, i) => i).filter((i) => (g ? M.GROOVES[i].g === g : M.fits(song.style, "groove", M.GROOVES[i].g))); beat(l[(l.indexOf(song.groove) + d + l.length) % l.length]); }; flip("beatprev", () => step(-1)); flip("beatnext", () => step(1));
  on("line", "change", (e) => edit((s) => { s.line = e.target.value; })); on("comp", "change", (e) => edit((s) => { s.comp = e.target.value; }));
  on("parts2", "change", (e) => edit((s) => { s.parts ??= {}; if (e.target.value) s.parts[e.target.dataset.p] = e.target.value; else delete s.parts[e.target.dataset.p]; }));
  on("grid", "click", (e) => { const l = e.target.dataset.lane; if (l) edit((s) => { s.mute = { ...s.mute, [l]: !s.mute?.[l] }; }); });
  // the artist's own loop
  const showLoop = () => { drawSheet(); drawSplit(); const l = eng.loop; $("loopset").hidden = !l; $("loadloop").textContent = l ? "Load another" : "Load a loop or beat"; if (l) { $("loopname").textContent = l.name; $("loopbars").value = l.bars; $("loopvol").value = l.vol; } };
  flip("loadloop", () => $("loopfile").click());
  on("loopfile", "change", async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try {
    busy?.stop(); const l = await eng.setLoop(f), d = l.dur; commit(M.forgetLoaded(song), { history: false }); $("splitmsg").textContent = "";
    if (d < 45) { const fit = [1, 2, 4, 8, 16].map((b) => [b, (b * 240) / d]).filter(([, t]) => t >= 58 && t <= 130).sort((a, b) => Math.abs(Math.log(a[1] / song.bpm)) - Math.abs(Math.log(b[1] / song.bpm)))[0]; if (fit) { l.bars = fit[0]; edit((s) => { s.bpm = Math.round(fit[1]); }); } else l.bars = 4; }
    $("loopmsg").textContent = l.bars ? `Fitted as ${l.bars} ${l.bars === 1 ? "bar" : "bars"} at ${song.bpm} BPM. If it runs too fast or slow, change the bars.` : "Playing the whole song, then starting again. To repeat a part of it, choose a loop length at the top. Tap the tempo to line up the bar counter."; showLoop(); if (eng.playing) eng.jump(0); } catch { $("splitmsg").textContent = $("loopmsg").textContent = "That file could not be read as audio. Try MP3, WAV or M4A."; } });
  // splitting a song
  flip("splitload", () => $("loopfile").click());
  on("how", "click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) { how = b.dataset.how; drawSplit(); } }); on("much", "click", (e) => { const b = e.target.closest("button"); if (b) { much = +b.dataset.secs; drawSplit(); } });
  on("splitfrom", "input", () => { $("splitat").value = clock(+$("splitfrom").value); }); flip("splitstop", () => busy?.stop()); flip("splitgo", async () => { await runSplit(); showLoop(); }); flip("splitband", () => $("loopalone").click());
  flip("splitall", async () => { const p = $("splitmsg"); try { p.textContent = "Packing the four parts."; await new Promise((r) => setTimeout(r, 30)); const n = songFile(); await saveFile(`${n}-parts.zip`, toZip(eng.loop.parts.map(([k, b]) => [`${n}/${k.slice(2)}.wav`, toWav(b)]))); p.textContent = "Saved all four parts."; } catch (e) { p.textContent = e?.code === "declined" ? "Not saved." : "The parts were not saved. Try saving them one by one."; } });
  on("loopbars", "change", (e) => { eng.loop.bars = +e.target.value; eng.stale = true; }); on("loopvol", "input", (e) => { eng.loop.vol = +e.target.value; eng.loopVoice?.set(eng.loop.vol); });
  flip("loopoff", () => { eng.dropLoop(); eng.loop = null; commit(M.forgetLoaded(song), { history: false }); showLoop(); $("loopmsg").textContent = "Removed."; }); flip("loopalone", () => edit((s) => { const any = M.TRACKS.some((t) => s.tracks[t].on); for (const t of M.TRACKS) s.tracks[t].on = !any; }));
  // band
  const both = (ev, fn) => { on("rows", ev, fn); on("splitrows", ev, fn); };
  flip("sounds", () => sheet($("sheet").hidden)); flip("sheetx", () => sheet(false));
  flip("only", () => setOnly(!ui.only)); flip("allon", () => { edit((s) => { s.only = false; s.mute = {}; s.solo = {}; s.loops = {}; for (const t of M.TRACKS) { s.tracks[t].solo = false; if (t !== "pad" || padWas) s.tracks[t].on = true; } }); say("Every sound is on"); });
  both("change", (e) => { if (e.target.dataset.c) { dragging = false; edit(() => {}); drawSheet(); return; } if (e.target.dataset.a === "loop") setTrackLoop(e.target.closest("[data-k]").dataset.k, +e.target.value); });
  both("click", (e) => { const a = e.target.dataset.a, k = e.target.closest("[data-k]")?.dataset.k; if (a === "mute") setMute(k); if (a === "solo") setSolo(k); if (a === "save") saveSound(k); if (a === "adjust") { openRow = openRow === k ? null : k; drawSheet(); } if (a === "reset") edit((s) => { s.ctl = { ...s.ctl }; delete s.ctl[k]; }); });
  both("input", (e) => { const c = e.target.dataset.c; if (!c) return; dragging = true; const v = +e.target.value; e.target.previousElementSibling.value = ctlText(c, v); setCtl(e.target.closest("[data-k]").dataset.k, c, v); });
  on("mixer", "click", (e) => { const a = e.target.dataset.a, t = e.target.closest("[data-t]")?.dataset.t; if (a === "on" && !song.tracks[t].on) wanted(t); if (a === "on") edit((s) => { s.tracks[t].on = !s.tracks[t].on; }); if (a === "solo") setSolo(t); if (a === "lock") edit((s) => { s.lock[t] = !s.lock[t]; }); if (a === "roll") commit(M.reroll(song, t)); });
  on("mixer", "change", (e) => { const t = e.target.closest("[data-t]").dataset.t; if (e.target.id === "dens") edit((s) => { s.dens = +e.target.value; }); else if (e.target.dataset.a === "inst" && t === "drums" && song.brk) setKit(e.target.value); else if (e.target.dataset.a === "inst") wanted(t), edit((s) => { s.tracks[t].inst = e.target.value; s.tracks[t].on = true; }); else edit(() => {}); });
  on("quick", "click", (e) => { const k = e.target.dataset.q; if (k) tapQuick(k); });
  on("mixer", "input", (e) => { if (e.target.dataset.a === "vol") edit((s) => { s.tracks[e.target.closest("[data-t]").dataset.t].vol = +e.target.value; }, { history: false }); });
  for (const h of ["fx", "feel"]) { on(h, "input", (e) => edit((s) => { const k = e.target.dataset.k; (h === "fx" ? s.fx : s)[k] = +e.target.value; }, { history: false })); on(h, "change", () => edit(() => {})); }
  flip("evolve", () => edit((s) => { s.evolve = !s.evolve; })); flip("drops", () => edit((s) => { s.drops = !s.drops; }));
  // grid
  let paint = null; const setCell = (c, v) => { if (+c.dataset.v === v) return; const s = structuredClone(song); s.groove = null; M.own(s, c.dataset.l); s.drums[c.dataset.l][half * 16 + +c.dataset.i] = [0, 0.4, 0.95][v]; if (!v && c.dataset.l === "hat" && s.rolls) { s.rolls = [...s.rolls]; s.rolls[half * 16 + +c.dataset.i] = 0; } commit(s, { history: false }); if (v && !eng.playing) eng.hit(c.dataset.l, [0, 0.4, 0.95][v]).catch(() => {}); };
  const cyc = (c) => [2, 0, 1][+c.dataset.v];
  on("grid", "pointerdown", (e) => { const c = e.target.closest("[data-l]"); if (!c) return; if (c.hasPointerCapture?.(e.pointerId)) c.releasePointerCapture(e.pointerId); paint = { v: cyc(c), touch: e.pointerType === "touch", c }; if (!paint.touch) setCell(c, paint.v); });
  on("grid", "pointerover", (e) => { const c = e.target.closest("[data-l]"); if (paint && !paint.touch && c) setCell(c, paint.v); });
  addEventListener("pointerup", () => { if (paint) { if (paint.touch) setCell(paint.c, paint.v); paint = null; edit(() => {}); } }); addEventListener("pointercancel", () => { paint = null; });
  on("grid", "keydown", (e) => { const c = e.target.closest("[data-l]"); if (!c) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setCell(c, cyc(c)); edit(() => {}); } const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 16, ArrowUp: -16 }[e.key]; if (d) { e.preventDefault(); cells[cells.indexOf(c) + d]?.focus(); } });
  on("front", "click", (e) => { const k = e.target.dataset.front; if (k) { ui.front = k; tab(k); persist(); } });
  document.querySelector("main").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; if (b.dataset.adj) { panel = panel === b.dataset.adj ? null : b.dataset.adj; drawPanel(); }
    if (b.dataset.reset) { const k = b.dataset.reset; edit((s) => { s.ctl = { ...s.ctl }; delete s.ctl[k]; }); say(`${soundName(k)} is back to normal`); }
    if (b.dataset.flip) { const el = b.parentNode.querySelector("select"); el.selectedIndex = (el.selectedIndex + +b.dataset.flip + el.options.length) % el.options.length; el.dispatchEvent(new Event("change", { bubbles: true })); say(el.selectedOptions[0].textContent); }
  });
  document.querySelector("main").addEventListener("input", (e) => { const c = e.target.dataset.c, k = e.target.closest("[data-panel]")?.dataset.panel; if (!c || !k) return; const v = +e.target.value; e.target.previousElementSibling.value = ctlText(c, v); setCtl(k, c, v); });
  document.querySelector("main").addEventListener("change", (e) => { if (!e.target.dataset.c || !e.target.closest("[data-panel]")) return; const k = panel; edit(() => {}); if (!eng.playing && k in M.LANES) eng.hit(k, 0.9).catch(() => {}); });
  // Choosing any chord, sound or rhythm means you want to hear chords.
  const wantChords = (e) => { if (song.tracks.keys.on || !ui.simple || e.target.closest(".switch,[data-adj],[data-panel],#piano,#keepchords") || !e.target.closest("button,select")) return; if (e.type === "click" && e.target.closest("select")) return; ui.chords = true; edit((s) => { s.tracks.keys.on = true; }); say("Chords are on"); };
  for (const ev of ["click", "change"]) document.querySelector("[data-page=chords]").addEventListener(ev, wantChords);
  flip("keepchords", () => edit((s) => { const on = !(s.lock.keys && s.lock.key); s.lock.keys = s.lock.key = on; })); flip("resetall", () => { edit((s) => { s.ctl = {}; }); say("Every sound is back to normal"); });
  on("genre", "change", (e) => { ui.genre = e.target.value; persist(); fresh(); });
  const takeLoop = (id) => { ui.real = !!id; if (id) edit((s) => { M.useLoop(s, id); for (const k of M.LOOP_PARTS) if (s.parts?.[k]) M.own(s, k); if (!["sub", "eight", "hard808", "drill808"].includes(s.tracks.bass.inst)) s.tracks.bass.inst = "sub"; s.tracks.drums.on = true; if (!s.lock.bpm) s.bpm = Math.round(M.LOOPS[id].bpm); }); else commit({ ...M.reroll(song, "drums"), brk: null }); say(id ? M.LOOPS[id].n : "Your own pattern"); };
  const nextLoop = (d) => { const l = Object.keys(M.LOOPS).filter((id) => !ui.genre || ui.genre.startsWith("m:") || M.LOOPS[id].g === ui.genre), i = l.indexOf(song.brk); takeLoop(l[(i + d + l.length) % l.length] ?? l[0]); };
  on("brk", "change", (e) => takeLoop(e.target.value)); flip("brkprev", () => nextLoop(-1)); flip("brknext", () => nextLoop(1));
  on("kitall", "change", (e) => setKit(e.target.value));
  on("grid", "change", (e) => { const k = e.target.dataset.lk; if (!k) return; edit((s) => { s.parts = { ...s.parts }; if (e.target.value) { s.parts[k] = e.target.value; M.own(s, k); } else { delete s.parts[k]; if (s.swap?.[k]) { s.swap = { ...s.swap, [k]: false }; s.drums[k].fill(0); } } }).then(() => { if (!eng.playing) eng.hit(k, 0.9).catch(() => {}); }); });
  document.querySelector("main").addEventListener("click", (e) => { const b = e.target.closest("[data-step]"); if (!b) return; const k = b.parentNode.dataset.vk, v = Math.max(0, Math.min(150, getCtl(k, "vol") + b.dataset.step * 8)); setCtl(k, "vol", v); edit(() => {}); say(`${soundName(k)} ${ctlText("vol", v)}`); });
  $("levels").addEventListener("click", (e) => { const k = e.target.closest("[data-on]")?.dataset.on; if (!k) return; e.stopPropagation(); if (k in EXTRA && !song.tracks[k].on) wanted(k); setMute(k); });
  on("levels", "input", (e) => { if (e.target.dataset.lv) setCtl(e.target.dataset.lv, "vol", +e.target.value); });
  on("levels", "change", (e) => { const k = e.target.dataset.second; if (k) { const v = e.target.value; edit((s) => { s.layer = { ...s.layer }; if (v) { s.layer[k] = v; wanted(k); } else delete s.layer[k]; if (isTrack(k)) s.tracks[k].on = true; }); say(v ? `${soundName(k)} now has two sounds` : `${soundName(k)} has one sound`); } else if (e.target.dataset.lv) edit(() => {}); });
  flip("flat", () => { edit((s) => { s.ctl = Object.fromEntries(Object.entries(s.ctl ?? {}).map(([k, c]) => { const { vol, ...rest } = c; return [k, rest]; })); const base = M.newSong({ seed: 1, style: s.style }); for (const t of M.TRACKS) s.tracks[t].vol = base.tracks[t].vol; s.layer = {}; }); say("Levels are back to normal"); });
  on("subgrid", "click", (e) => { const c = e.target.closest("[data-r]"); if (!c) return; const r = +c.dataset.r, i = half * 16 + +c.dataset.i; let on; edit((s) => { s.sub = M.sketchBass(song); on = s.sub[i] !== r; s.sub[i] = on ? r : 0; s.sublen ??= "mid"; s.mine = true; s.tracks.bass.on = true; }); if (on && !eng.playing) eng.wake().then(() => eng.load(song.tracks.bass.inst)).then(() => eng.note({ t: "bass", n: M.subNote(song, r), v: 0.9, d: 4 }, eng.ctx.currentTime + 0.01, 0.12)).catch(() => {}); });
  flip("themes", () => { const k = ui.simple && ui.front === "look" ? "write" : "look"; if (ui.simple) ui.front = k; tab(k); persist(); }); on("looks", "click", (e) => { const k = e.target.closest("[data-look]")?.dataset.look; if (k) { dress(k); persist(); say(`Theme: ${THEMES[k].n}`); } });
  document.querySelector("main").addEventListener("click", (e) => { if (!e.target.closest("[data-keep]")) return; ui.keepsounds = !ui.keepsounds; persist(); drawEdit(); say(ui.keepsounds ? "New beats will use your sounds" : "New beats bring their own sounds"); });
  on("rolls", "change", (e) => { const much = +e.target.value; edit((s) => { M.own(s, "hat"); s.groove = null; s.rolls = much ? M.makeRolls(s, much) : null; }); say(much ? "Hi-hat rolls are on" : "No hi-hat rolls"); });
  on("slides", "change", (e) => { const yes = e.target.value === "1"; edit((s) => { s.sub = M.sketchBass(song); let n = 0; const notes = s.sub.map((r, i) => (r && i % 16 ? i : -1)).filter((i) => i >= 0); s.slide = yes ? s.sub.map((r, i) => (notes.includes(i) && (Math.random() < 0.45 || (notes.at(-1) === i && !n)) ? (n++, 12) : 0)) : null; }); say(yes ? "The bass slides" : "No slides"); });
  on("ready", "click", (e) => { const b = e.target.closest("[data-beat]"); if (b) playReady(+b.dataset.beat); }); flip("starbeat", () => keep());
  flip("anybeat", () => { const l = [...$("ready").children].filter((b) => READY[b.dataset.beat][0] !== song.title); some(l)?.click(); document.querySelector("#ready [aria-pressed=true]")?.scrollIntoView({ block: "center", behavior: "smooth" }); });
  on("kinds", "click", (e) => { const b = e.target.closest("[data-kind]"); if (b) { ui.kind = b.dataset.kind; persist(); drawReady(); } });
  flip("lang", () => speak(ui.lang === "ar" ? "en" : "ar"));
  flip("credits", () => { tab("credits"); scrollTo(0, 0); }); flip("creditsback", () => tab("look"));
  flip("morelanes", () => { ui.lanes = !ui.lanes; drawEdit(); persist(); }); flip("bassname", () => setMute("bass"));
  flip("subnew", () => edit((s) => { const kick = (M.fromLoop(s, "kick") ? M.loopOf(s, "kick").hits.kick : s.drums.kick).map((v, i) => (v ? i : -1)).filter((i) => i >= 0); s.mine = false; s.sub = M.subFor(kick, (Math.random() * 1e9) | 0); s.sublen ??= "mid"; s.tracks.bass.on = true; })); flip("subclear", () => edit((s) => { s.sub = Array(32).fill(0); }));
  on("sublen", "change", (e) => edit((s) => { s.sub = M.sketchBass(song); s.sublen = e.target.value; })); on("subinst", "change", (e) => edit((s) => { s.tracks.bass.inst = e.target.value; s.tracks.bass.on = true; })); on("subvol", "input", (e) => setCtl("bass", "vol", +e.target.value));
  flip("barA", () => { half = 0; drawGrid(); }); flip("barB", () => { half = 1; drawGrid(); });
  flip("copyAB", () => { edit((s) => { s.groove = null; for (const l in s.drums) M.own(s, l), s.drums[l] = [...s.drums[l].slice(0, 16), ...s.drums[l].slice(0, 16)]; }); }); flip("clearbar", () => edit((s) => { s.groove = null; for (const l in s.drums) M.own(s, l), s.drums[l].fill(0, half * 16, half * 16 + 16); }));
  // form
  on("form", "change", (e) => { edit((s) => { s.form = e.target.value; }); eng.setRegion(null); drawBars(); if (eng.playing) eng.jump(0); else eng.onState(); });
  on("parts", "click", (e) => { const b = e.target.closest("button"); if (!b) return; const bar = M.FORMS[song.form].parts.slice(0, +b.dataset.i).reduce((a, p) => a + p[1], 0); eng.setRegion(null); drawBars(); toBar(bar); });
  // tempo
  flip("slower", () => setBpm(song.bpm - 1)); flip("faster", () => setBpm(song.bpm + 1)); on("tap", "pointerdown", tap); on("tap", "click", (e) => { if (e.detail === 0) tap(); }); on("bpm", "change", (e) => setBpm(+e.target.value));
  flip("metro", () => { ui.metro = eng.metronome = !ui.metro; press("metro", ui.metro); persist(); }); flip("countin", () => { ui.countin = eng.countIn = !ui.countin; press("countin", ui.countin); persist(); });
  on("vol", "input", (e) => { ui.vol = +e.target.value; if (eng.g) eng.g.out.gain.setTargetAtTime((ui.vol / 100) ** 1.5, eng.ctx.currentTime, 0.02); persist(); });
  // writing
  const L = $("lyrics"); L.addEventListener("input", () => { ui.lyrics = L.value; drawPad(); persist(); const w = caretWord(); if (w && (dict.has(w) || (ARABIC.test(w) && w.length > 2))) { $("rword").value = w; find(); } }); L.addEventListener("click", () => { const w = caretWord(); if (w) { $("rword").value = w; find(); } });
  on("rword", "input", () => find()); let caret = null; L.addEventListener("blur", () => { caret = L.selectionStart; });
  on("rhymes", "click", (e) => { if (e.target.tagName !== "BUTTON") return; const i = caret ?? L.value.length, pre = L.value.slice(0, i), add = (pre && !/\s$/.test(pre) ? " " : "") + e.target.textContent; L.value = pre + add + L.value.slice(i); caret = i + add.length; ui.lyrics = L.value; L.focus({ preventScroll: true }); L.setSelectionRange(caret, caret); drawPad(); persist(); });
  flip("follow", () => { ui.follow = !ui.follow; press("follow", ui.follow); lineNo = -2; drawPad(); persist(); }); flip("colour", () => { ui.colour = !ui.colour; press("colour", ui.colour); drawPad(); persist(); }); on("perline", "change", (e) => { ui.perline = +e.target.value; persist(); });
  let wiped = null; flip("clearl", () => { if (wiped !== null) { L.value = wiped; wiped = null; } else { wiped = L.value; L.value = ""; } $("clearl").textContent = wiped !== null ? "Bring back" : "Clear"; ui.lyrics = L.value; drawPad(); persist(); }); L.addEventListener("input", () => { wiped = null; $("clearl").textContent = "Clear"; }); flip("copyl", () => copy(L.value, "count", "Lyrics copied"));
  on("drill", "change", (e) => { ui.drill = +e.target.value; persist(); if (ui.drill) dropWord(); else { $("word").classList.remove("live"); $("word").textContent = "Pick how often a word drops, press play, and work it into your next line."; } });
  // out
  flip("mp3", () => exportAs()); flip("zip", () => $("getit").click());
  const openGet = () => { if (ui.simple) ui.front = "get"; tab("get"); persist(); $("getmsg").textContent = ""; }; flip("getit", () => { if (ui.simple && ui.front === "get") { ui.front = "write"; tab("write"); persist(); } else openGet(); });
  on("getname", "change", (e) => { const n = e.target.value.trim().slice(0, 50); if (!n) return drawGet(); const was = title(song); edit((s) => { s.title = n; }); for (const b of ui.saved) if (title(b.song) === was) { b.name = n; b.song = { ...b.song, title: n }; } drawLibrary(); say(`This beat is now called ${n}`); }); flip("getgo", getFiles); flip("getstop", () => { if (getting) getting.stop = true; $("getmsg").textContent = "Stopping."; });
  on("want", "click", (e) => { const k = e.target.closest("[data-want]")?.dataset.want; if (!k || getting) return; ui.want = WANT.filter((x) => (x === k ? !ui.want.includes(k) : ui.want.includes(x))); persist(); drawGet(); }); on("getlen", "change", drawGet); flip("allstudio", () => { ui.want = [...WANT]; persist(); drawGet(); getFiles(); }); flip("rec", record);
  flip("save", () => { keep(); });
  const keep = (b = { name: title(song), song: structuredClone(song), lyrics: ui.lyrics }) => { ui.saved.unshift({ ...b, at: Date.now() }); ui.saved = ui.saved.slice(0, 60); drawLibrary(); clearTimeout(saveTimer); say(store.set({ song, ui }) ? "Saved in My beats" : "There is no room left to save on this device. Delete some old beats, or save this one as MP3."); };
  flip("keep", () => keep());
  $("mine").addEventListener("click", (e) => {
    const { m, a, i } = e.target.dataset; if (!m) return; const b = ui[m][+i];
    if (a === "del") { ui.saved.splice(+i, 1); remember(b.song, b.lyrics, b.name); drawLibrary(); persist(); say(`Deleted. ${b.name} is still under “Beats you made lately”`); }
    if (a === "words") { const kept = openWords(b); ui.front = "write"; tab("write"); say(kept ? "Words are open. The ones you had are in My beats" : "Words are open"); }
    if (a === "keep") keep({ name: b.name, song: b.song, lyrics: b.lyrics ?? ui.lyrics });
    if (a === "name") { // the new name goes with the beat, so a download carries it too
      const box = e.target.closest(".beats>div").querySelector("span"), f = document.createElement("input"); f.value = b.song.title ?? b.name.split(",")[0]; f.maxLength = 50; f.setAttribute("aria-label", "New name"); f.enterKeyHint = "done"; box.replaceChildren(f); e.target.textContent = "OK"; f.focus(); f.select(); let over = false;
      const done = (yes = true) => { if (over) return; over = true; const n = f.value.trim(); if (yes && n && n !== (b.song.title ?? b.name.split(",")[0])) { const was = title(b.song); b.name = n; b.song = { ...b.song, title: n }; if (title(song) === was) edit((s) => { s.title = n; }, { history: false }); say(`Renamed to ${n}`); } drawLibrary(); persist(); };
      f.addEventListener("blur", () => done()); f.addEventListener("keydown", (k) => { if (k.key === "Enter") { k.preventDefault(); done(); } if (k.key === "Escape") done(false); }); }
    if (a === "get") { if (!validSong(b.song)) return say("That beat could not be read."); if (title(song) !== title(b.song) || JSON.stringify(song.drums) !== JSON.stringify(b.song.drums)) { remember(song); commit({ ...structuredClone(b.song), lock: { ...song.lock } }, { hush: true }); } openGet(); say(`Ready to download ${b.name}`); }
    if (a === "play") { if (!validSong(b.song)) return say("That beat could not be read."); const was = song; commit({ ...structuredClone(b.song), lock: { ...song.lock } }, { hush: true }); remember(was); if (m === "saved" && b.lyrics && b.lyrics !== ui.lyrics && (!ui.lyrics.trim() || isSample(ui.lyrics))) { $("lyrics").value = ui.lyrics = b.lyrics; drawPad(); } say(`Playing ${b.name}`); if (!eng.playing) toggle(); }
  });
  on("library", "click", (e) => { const i = +e.target.dataset.i, a = e.target.dataset.a; if (a === "del") { const [b] = ui.saved.splice(i, 1); remember(b.song, b.lyrics, b.name); drawLibrary(); persist(); } if (a === "load") { const b = ui.saved[i]; if (!validSong(b.song)) return say("That beat could not be read."); const kept = b.lyrics && openWords(b); remember(song); commit({ ...structuredClone(b.song), lock: { ...song.lock } }, { hush: true }); say(`Loaded ${b.name}${kept ? ". The words you had are in My beats" : ""}`); } });
  flip("share", () => copy(encode(song), "sharemsg", "Copied. Anyone with this page can paste it to hear the same beat."));
  on("codeform", "submit", (e) => { e.preventDefault(); let s; try { s = M.upgrade(decode($("code").value)); } catch {} if (!validSong(s)) { $("sharemsg").textContent = "That code is not a complete beat. Copy it again and paste the whole thing."; return; } $("code").value = ""; commit(s, { hush: true }); $("sharemsg").textContent = "Loaded " + title(s); });
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); return toggle(); }
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== "range";
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) { e.preventDefault(); return go(at + (e.shiftKey ? 1 : -1)); }
    if (e.key === "Escape" && !$("sheet").hidden) return sheet(false);
    if (typing || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const k = e.key.toLowerCase();
    if (k === " ") { if (e.target.tagName === "AUDIO") return; e.preventDefault(); toggle(); } if (k === "n") $("new").click(); if (k === "t") tap(); if (k === "m") $("metro").click(); if (/^[1-9]$/.test(k) && quick[k - 1]) tapQuick(quick[k - 1]);
  });
  addEventListener("keyup", (e) => { if (e.key === " " && e.target.tagName === "BUTTON" && !e.target.closest("#grid")) e.preventDefault(); });
}
function editor() {
  const box = $("chordedit"); box.hidden = sel < 0; if (sel < 0) return; const c = song.chords[sel], root = M.chordRoot(song, c);
  const same = (x) => x.r === c.r && x.q === c.q, types = [...new Set([...M.CLEAN, c.q])];
  box.innerHTML = `<div><p>Chords that fit your key</p><div class="row">${M.fitting(song).map((x, i) => `<button data-a="fit" data-i="${i}" aria-pressed="${same(x)}">${M.chordName(song, x)}</button>`).join("")}</div></div><label>Any root<select id="croot" data-c="r">${M.KEYS.map((k, i) => `<option value="${i}" ${i === root ? "selected" : ""}>${k.replace("b", "♭")}</option>`).join("")}</select></label><label>Any type<select id="cq" data-c="q">${types.map((k) => `<option value="${k}" ${k === c.q ? "selected" : ""}>${M.QUALITIES[k].n || "major"}</option>`).join("")}</select></label><button data-a="del" ${song.chords.length < 2 ? "disabled" : ""}>Remove</button>`;
}
// English or Arabic. The beat, the words and the saved beats stay exactly as they are.
function speak(l, first) {
  ui.lang = l; const ar = l === "ar"; if (isSample(ui.lyrics)) { $("lyrics").value = ui.lyrics = ar ? SAMPLE_AR : SAMPLE; $("rword").value = (ui.lyrics.match(WORD) ?? [""]).at(-1); }
  arabic(false); if (!first) { for (const el of document.querySelectorAll("select")) el.rev = (el.rev ?? 0) + 1; lists(); } arabic(ar); if (ar) arabicWords();
  const b = $("lang"); b.textContent = ar ? "English" : "عربي"; b.lang = ar ? "en" : "ar"; drawPad(); find(true); if (!first) { persist(); say(title(song)); }
}
function start(d) {
  const s = { ...store.get(), ...(d?.song ? d : {}) }; Object.assign(ui, s.ui); s.song = M.upgrade(s.song); if (!s.ui?.heard && s.song?.lock) for (const k of ["drums", "bass", "keys", "lead"]) delete s.song.lock[k]; // old taps on "Keep" that never did anything must not freeze the beat now
  ui.saved = ui.saved.map((b) => ({ ...b, song: M.upgrade(b.song) })); build(); wire(); dress(ui.theme);
  $("lyrics").value = ui.lyrics; $("perline").value = ui.perline; $("drill").value = ui.drill; $("vol").value = ui.vol; press("follow", ui.follow); press("colour", ui.colour); press("metro", ui.metro); press("countin", ui.countin); eng.metronome = ui.metro; eng.countIn = ui.countin;
  const mine = validSong(s.song) ? s.song : M.useLoop(bare(M.newSong({ style: "bbraw", seed: 3, mode: "minor", bpm: 88, inst: { bass: "sub" } }), true), "boomb3", 5); commit(mine.only === undefined && ui.only ? bare(mine, true) : mine); drawPad(); $("rword").value = norm((ui.lyrics.match(WORD) ?? [""]).at(-1)); find(true); speak(ui.lang || (/^ar/i.test(navigator.language) ? "ar" : "en"), true); drawLibrary(); drawSplit(); eng.onState(); view(ui.simple !== false); setTimeout(getReady, 2500); requestAnimationFrame(frame);
}
window.studio = { eng, tab, get song() { return song; }, M, toWav };
window.claude?.hot?.snapshot?.(() => ({ song, ui }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});

// Opened inside Claude, the studio can be installed as an app with its own window and icon.
if (inClaude) window.claude.use("desktop").then(async (d) => {
  if ((await d?.install?.state?.()) !== "available") return; const b = $("install"); b.hidden = false;
  b.onclick = async () => { try { await d.install.request(); if ((await d.install.state()) === "installed") b.hidden = true; } catch { say("Not installed."); } };
}).catch(() => {});
// On its own web address the studio keeps itself on the phone, so it opens from the home screen with no internet.
if (!inClaude && !window.SixteensAndroid && location.protocol === "https:" && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
