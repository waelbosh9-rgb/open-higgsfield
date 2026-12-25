// The teacher: a voice that explains, an ear that listens while you practise, and a place to ask questions.
globalThis.Teacher = A => {
const M = Music, {T, both, sol} = School, {S, $, $$, esc, save, halt, own, where, low} = A;
const use = n => window.claude?.use?.(n)?.catch?.(() => null) ?? Promise.resolve(null);

/* ---------- voice ---------- */
const LOC = {en:'en-US', fr:'fr-FR', ar:'ar-SA'}, ACC = {en:{'#':' sharp', b:' flat', '½♭':' half flat', '½♯':' half sharp'}, fr:{'#':' dièse', b:' bémol', '½♭':' demi-bémol', '½♯':' demi-dièse'}, ar:{'#':' دييز', b:' بيمول', '½♭':' نصف بيمول', '½♯':' نصف دييز'}};
const lang = () => School.lang, name = n => (lang() === 'en' && S.names !== 'sol' ? n[0] : sol(n[0])) + (ACC[lang()][n.slice(1)] || '');
const clean = s => String(s).replace(/[\u2066-\u2069]/g, '').replace(/\b([A-G])(#|b|½♭|½♯)(?![a-z0-9])/g, (_, l, a) => l + ACC[lang()][a]).replace(/[♪·|→]/g, ' ').replace(/\s+/g, ' ').trim();
let tts = null, turn = 0, busyTill = 0, quiet = 0; use('tts').then(t => { tts = t; });
const synth = window.speechSynthesis, LCL = v => v.lang.replace('_', '-').toLowerCase();
// The best voice of the device first: natural ones before the old robot voices.
const GOOD = /natural|neural|enhanced|premium|siri|google|wavenet|améliorée|محسّن/i, BAD = /espeak|compact|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley/i;
const voices = () => { const l = lang(), home = LOC[l].toLowerCase(), pt = v => (GOOD.test(v.name) ? 4 : 0) - (BAD.test(v.name) ? 8 : 0) + (LCL(v) === home ? 2 : 0) + (l === 'en' && LCL(v) === 'en-gb' ? 1 : 0) + (v.default ? .5 : 0); return (synth?.getVoices?.() || []).filter(v => LCL(v).startsWith(l)).map((v, i) => [v, pt(v), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]); };
const local = () => { const l = voices(); return l.find(v => v.voiceURI && v.voiceURI === S.voice.pick[lang()]) || l[0]; };
// Long texts are spoken sentence by sentence: it breathes better, and no browser cuts it off.
const breaths = t => { const out = []; for (const x of t.match(/[^.!?؟:]+[.!?؟:]*\s*/g) || [t]) { if (out.length && out.at(-1).length + x.length < 90) out[out.length - 1] += x; else out.push(x); } return out; };
const hush = () => { turn++; busyTill = 0; quiet = Date.now(); try { tts?.stop(); } catch {} try { synth?.cancel(); } catch {} };
const busy = () => Date.now() < busyTill || Date.now() - quiet < 280;
// quick: short words while playing. The voice of the device answers at once, so it goes first there.
const say = async (text, {quick = false} = {}) => {
  hush(); text = clean(text).slice(0, 1900); if (!text) return true; const me = ++turn; busyTill = Date.now() + 2500 + text.length * (S.voice.rate === 'slow' ? 125 : 95); const end = ok => { if (me === turn) { busyTill = 0; quiet = Date.now(); } return ok; };
  const slow = S.voice.rate === 'slow', one = text => new Promise(ok => { if (!synth || !window.SpeechSynthesisUtterance) return ok(false); const u = new SpeechSynthesisUtterance(text), v = local(); if (!v && lang() !== 'en' && synth.getVoices().length) return ok(false); u.lang = LOC[lang()]; if (v) u.voice = v; u.rate = slow ? .75 : .92; let began = false; u.onstart = () => { began = true; }; u.onend = () => ok(true); u.onerror = () => ok(me !== turn); synth.speak(u); setTimeout(() => { if (!began && me === turn) { ok(false); } }, 2500); });
  const device = async () => { for (const x of breaths(text)) { if (me !== turn) return true; if (!await one(x.trim())) return false; } return true; };
  const cloud = async () => { if (!tts) return false; try { await tts.speak(text, {language: lang()}); return true; } catch (e) { if (e?.code === 'not_granted') tts = null; return me !== turn; } };
  for (const f of (quick || slow || S.voice.pick[lang()]) && local() ? [device, cloud] : [cloud, device]) if (me === turn && await f()) return end(true);
  return end(me !== turn);
};
// Spoken only when the student has the practice voice on.
const tell = t => { if (S.coach.say) say(t, {quick: true}); };
const reader = (host, text) => { // a button that reads the explanation
  const b = document.createElement('button'); b.className = 'rd'; const off = () => { b.textContent = T('Read it to me'); b.setAttribute('aria-pressed', false); }; off();
  const go = async () => { b.textContent = T('Stop reading'); b.setAttribute('aria-pressed', true); const ok = await say(text()); if (!b.isConnected) return; off(); if (!ok) { b.textContent = T('No voice for this language on this device'); b.disabled = true; } };
  b.onclick = () => b.getAttribute('aria-pressed') === 'true' ? (hush(), off()) : go(); host.append(b); return go;
};

/* ---------- ear ---------- */
const openMic = async () => { const ctx = Sound.init(), stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}}), node = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(), fq = ctx.createAnalyser(); an.fftSize = 4096; fq.fftSize = 16384; fq.smoothingTimeConstant = 0; node.connect(an); node.connect(fq); return {ctx, an, fq, off: () => { stream.getTracks().forEach(t => t.stop()); node.disconnect(); }}; };
// Which of the twelve notes sound, from the peaks of the spectrum. Each peak also lends a little to notes whose overtone it could be.
const chroma = (fq, sr) => { const n = fq.frequencyBinCount, d = new Float32Array(n), out = Array(12).fill(0), hz = sr / fq.fftSize; fq.getFloatFrequencyData(d); for (let i = Math.floor(70 / hz); i < 1100 / hz; i++) if (d[i] > d[i-1] && d[i] >= d[i+1] && d[i] > -75) { const off = .5 * (d[i-1] - d[i+1]) / (d[i-1] - 2 * d[i] + d[i+1] || 1), p = 69 + 12 * Math.log2((i + off) * hz / 440), r = Math.round(p); if (Math.abs(p - r) < .35) out[M.mod(r)] += 10 ** (d[i] / 20) * ((i * hz) < 700 ? 1 : .5); } const m = Math.max(...out); return m > 0 ? out.map(x => x / m) : null; };
/* listen({target(), right(), wrong(midi, missing), fail(text)}): target returns the midi notes to play now. Returns a stop function. */
const listen = async ({target, right, wrong, fail}) => {
  let mic; try { mic = await openMic(); } catch (e) { fail(e?.name === 'NotFoundError' ? T('No microphone was found.') : T('The microphone is not available here. Allow it in the browser, then try again.')); return () => {}; }
  const buf = new Float32Array(4096), sr = mic.ctx.sampleRate; let hist = [], rms = [], ok = null, last = null, fresh = true, wait = 0, t0 = 0, dead = false; const tol = S.inst === 'oud' ? .32 : .42;
  const tick = () => {
    if (dead) return; if (busy()) { hist = []; rms = []; fresh = false; last = null; t0 = 0; wait = 3; return; }
    mic.an.getFloatTimeDomainData(buf); let e = 0; for (let i = 2048; i < 4096; i++) e += buf[i] ** 2; const r = Math.sqrt(e / 2048), floor = Math.min(...rms, 1);
    if (wait && wait--) { rms.push(r); return; }
    if (r > .008 && r > floor * 1.55 + .003 && Date.now() - t0 > 130) { fresh = true; hist = []; t0 = Date.now(); rms = [r]; return; } rms.push(r); if (rms.length > 5) rms.shift();
    const want = target(); if (!want) return;
    if (want.length > 1) { if (!fresh || !t0 || Date.now() - t0 < 330) return; fresh = false; if (ok && t0 - ok.t < 150) return; const c = chroma(mic.fq, sr); if (!c) return; const pcs = [...new Set(want.map(m => M.mod(Math.round(m))))], miss = pcs.filter(p => c[p] < .07), alien = c.findIndex((x, p) => x > .55 && !pcs.includes(p)); if (!miss.length && alien < 0) { ok = {p: -99, t: Date.now()}; right(); } else wrong(alien >= 0 ? alien : null, miss.length ? miss[0] : null); return; }
    const f = Sound.detect(buf, sr, Math.max(30, M.freq(Math.min(want[0] - 13, 45))), Math.max(700, M.freq(want[0] + 8))); if (!f) return; const p = 69 + 12 * Math.log2(f / 440); hist.push(p); if (hist.length > 4) hist.shift();
    if (!fresh && last != null && Math.abs(p - last) < .45) return;
    const d = p - want[0], oct = Math.abs(M.mod(d + 6) - 6), steady = k => hist.length >= k && hist.slice(-k).every(x => Math.abs(x - p) < .3);
    if (oct < tol) { if (steady(2)) { last = p; ok = {p, t: Date.now()}; fresh = false; hist = []; right(Math.abs(d) > 6); } } else if (ok && Math.abs(p - ok.p) < .45 && Date.now() - ok.t < 1300) hist = [];   // the note before is still ringing
    else if (steady(4)) { last = p; fresh = false; hist = []; wrong(S.inst === 'oud' ? Math.round(p * 2) / 2 : Math.round(p), null, d); }
  };
  const iv = setInterval(tick, 45); return () => { if (dead) return; dead = true; clearInterval(iv); mic.off(); };
};
// What was wrong and what is right: once to read, once to hear.
const verdict = (it, h, miss, d) => {
  const at = it.at ? ': ' + where(it.at, true) : '', far = it.at ? ', ' + where(it.at, true) : '';
  if (it.ms.length > 1) { const t = miss != null ? T('I cannot hear {n}. Check that finger and play all the strings.', {n: both(M.noteName(miss, true))}) : T('One note does not belong. The notes are {n}.', {n: it.names.map(both).join(' · ')}); return [t, t]; }
  const hn = M.noteName(h, it.names[0].includes('b') || it.names[0].includes('♭')), near = Math.abs(d) < 1 && S.inst === 'oud' ? ' ' + T(d > 0 ? 'A little too high.' : 'A little too low.') : '';
  return [T('That was {a}. Play {b}.', {a: both(hn), b: both(it.names[0]) + at}) + near, T('That was {a}. Play {b}.', {a: name(hn), b: name(it.names[0]) + far}) + near];
};
/* coach(host, {items(), show(item, state)}): waits for each note, says what was wrong and what is right. items: [{ms, names, at:{s,f}, bar}] */
const coach = (host, o) => {
  let stop = null, on = false; host.className = 'coach';
  host.innerHTML = `<div class="row"><button class="cb">${T('Play it to me')}</button><label class="fld"><input type="checkbox" class="sw1"${S.coach.say ? ' checked' : ''}> ${T('Speak to me')}</label></div><p class="cm" role="status">${T('I listen, wait for each note, and tell you when one is wrong.')}</p>`;
  const b = $('.cb', host), m = $('.cm', host), say2 = $('input', host); say2.onchange = () => { S.coach.say = say2.checked; save(); if (!say2.checked) hush(); };
  const put = (t, cls = '') => { m.textContent = t; m.className = 'cm ' + cls; };
  const word = it => it.names.map(both).join(' + ') + (it.at ? ': ' + where(it.at, true) : ''), loud = it => it.names.map(name).join(', ') + (it.at ? ', ' + where(it.at, true) : '');
  b.onclick = async () => {
    if (on) return halt(); const items = o.items(); if (!items.length) return; halt(); own(() => { on = false; stop?.(); stop = null; hush(); o.show(null); b.textContent = T('Play it to me'); b.classList.remove('on'); });
    on = true; b.textContent = T('Stop listening'); b.classList.add('on'); let k = 0, slip = false, clean = 0; const bad = {}, begun = Date.now(); put(T('Allow the microphone, then play.'));
    const now = () => { o.show(items[k], ''); if (!items[k].quiet) put(T('{a} of {b}. Play {n}', {a: k + 1, b: items.length, n: word(items[k])})); };
    const finish = () => { S.coach.right += clean; S.coach.total += items.length; save(); const worst = Object.entries(bad).sort((x, y) => y[1] - x[1])[0], t = T('You played {a} notes. {b} were right the first time.', {a: items.length, b: clean}) + ' ' + (worst ? T('Repeat bar {n} slowly.', {n: worst[0]}) : T('Beautiful. Now play it with the tempo.')); halt(); put(t, 'ok'); tell(t); };
    const s = await listen({target: () => on ? items[k].ms : null,
      right: () => { if (!slip) clean++; slip = false; k++; if (k >= items.length) return finish(); now(); m.classList.add('ok'); },
      wrong: (h, miss, d) => { const it = items[k]; if (!slip) bad[it.bar] = (bad[it.bar] || 0) + 1; slip = true; o.show(it, 'bad');
        const [a, c] = verdict(it, h, miss, d); put(a, 'no'); tell(c); },
      fail: t => { halt(); put(t, 'no'); }});
    if (!on) return s(); stop = s; now(); tell(T('Play {n}', {n: loud(items[0])}));
  };
};

/* ---------- questions ---------- */
let sampling = null; const ask = use('sample'); const panel = document.createElement('aside'); panel.id = 'ask'; panel.hidden = true; panel.setAttribute('role', 'dialog'); document.body.append(panel);
const IDEAS = ['How should I practise ten minutes a day?', 'Why do my fingers hurt, and what can I do?', 'What should I learn next?', 'Explain this lesson in an easier way'];
const lessonsOf = () => ALL.flatMap(u => u.l), INM = {guitar:'guitar', bass:'bass guitar', piano:'piano', oud:'oud'};
const brief = () => { const c = A.context(), LN = {en:'English', fr:'French', ar:'Arabic'}; return `You are the teacher inside a music school app called Fretwise. A student is asking you a question.
Student: plays ${INM[S.inst]}; level: ${c.level} (use only things a student of this level knows, or explain them); the app is in ${LN[lang()]}; lessons finished on this instrument: ${c.done} of ${c.of}.${c.lesson ? `\nOpen lesson: "${c.lesson}" (goal: ${c.goal}).\nStep on screen: ${c.step}` : `\nOpen page: ${c.page}`}
How to answer:
- Answer in the language of the question. Use simple, short sentences and a warm tone. Many students are beginners or read a second language.
- Answer any question. Music questions get exact, practical help: which string, fret, finger, key or note, a tempo, and how long to practise. For other subjects, answer briefly and honestly.
- About 120 words or fewer unless the student asks for more. Plain text only: no markdown, no tables, no emoji. Put steps on separate lines starting with 1. 2. 3.
- You cannot hear or see the student. If you are not sure of a fact, say so.
- If a lesson of this app fits, put its code on the last line like [[code]], two at most. Lessons for this student: ${COURSES[S.inst].concat(COURSES.read).flatMap(u => u.l).map(l => `${l.id}=${(l.en?.t || l.t)}`).join('; ')}`; };
const render = () => {
  const ms = S.chat.m; panel.setAttribute('aria-label', T('Ask the teacher'));
  panel.innerHTML = `<header><img class="face" src="img/teacher.webp" alt="" width="44" height="44"><h2>${T('Ask the teacher')}</h2><button class="x">${T('Close')}</button></header><div class="log" role="log">${ms.length ? '' : `<p>${T('Ask anything: a chord, a sore finger, a song, a word you do not know. The answers come from Claude, an AI. It can make mistakes.')}</p>`}</div><div class="idea">${ms.length ? '' : IDEAS.map((q, i) => `<button data-q="${i}">${T(q)}</button>`).join('')}</div><form><textarea rows="2" maxlength="1500" dir="auto" aria-label="${T('Your question')}" placeholder="${T('Write your question')}"></textarea><button class="go">${T('Send')}</button></form>${ms.length ? `<button class="clr">${T('Start a new conversation')}</button>` : ''}`;
  const log = $('.log', panel); ms.forEach(m => bubble(log, m)); log.scrollTop = 1e6;
  $('.x', panel).onclick = close; $('.idea', panel).onclick = e => { const b = e.target.closest('button'); if (b) send(T(IDEAS[b.dataset.q])); }; const ta = $('textarea', panel); $('form', panel).onsubmit = e => { e.preventDefault(); const q = ta.value.trim(); if (sampling) return sampling.abort(); if (q) { ta.value = ''; send(q); } };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && innerWidth > 760) { e.preventDefault(); $('form', panel).requestSubmit(); } }; const c = $('.clr', panel); if (c) c.onclick = () => { sampling?.abort(); hush(); S.chat.m = []; save(); render(); };
};
const bubble = (log, m) => {
  const d = document.createElement('div'); d.className = 'bb ' + m.r; const p = document.createElement('p'); p.dir = 'auto'; d.append(p); log.append(d);
  const fill = (t, end) => { p.textContent = t.replace(/\[\[[^\]]*\]?\]?/g, '').replace(/\*\*|^#+ /gm, '').trim(); if (!end || m.r !== 'a') return; const row = document.createElement('div'); row.className = 'row'; reader(row, () => p.textContent); for (const id of new Set([...t.matchAll(/\[\[([\w-]+)\]\]/g)].map(x => x[1]))) { const l = lessonsOf().find(x => x.id === id); if (l) { const a = document.createElement('a'); a.className = 'btn'; a.href = '#l-' + id; a.textContent = l.t; a.onclick = close; row.append(a); } } d.append(row); };
  fill(m.t, !m.live); return fill;
};
const send = async q => {
  if (sampling) return; const ms = S.chat.m; ms.push({r:'u', t:q}); render(); const log = $('.log', panel), fill = bubble(log, {r:'a', t:T('One moment.'), live: 1}), btn = $('form .go', panel); log.scrollTop = 1e6; const ctl = sampling = new AbortController(); btn.textContent = T('Stop');
  let text = '', err = ''; try {
    const s = await ask; if (!s) throw {code: 'none'};
    const hist = ms.slice(-9), first = hist.findIndex(m => m.r === 'u'), list = hist.slice(first).map((m, i) => ({role: m.r === 'u' ? 'user' : 'assistant', content: i ? m.t : `${brief()}\n\nThe student asks:\n${m.t}`}));
    const r = await s(list, {signal: ctl.signal, cache: false, onText: x => { const near = log.scrollHeight - log.scrollTop - log.clientHeight < 80; text = x.text; fill(text); if (near) log.scrollTop = 1e6; }}); text = r.text || text;
  } catch (e) { text = e?.text || text; err = ctl.signal.aborted ? '' : e?.code === 'none' ? T('The AI teacher works in the online version of this school, when you are signed in to Claude. Your lessons work without it.') : e?.code === 'rate_limited' ? T('Too many questions at once. Wait a minute, then ask again.') : e?.code === 'not_granted' ? T('You did not allow the AI teacher. Open the page again and allow it to ask questions.') : T('No answer came. Check your connection and ask again.'); }
  sampling = null; if (text) ms.push({r:'a', t:text}); else ms.pop(); S.chat.m = ms.slice(-20); save(); const back = !text && q; render(); if (err) { const p = document.createElement('p'); p.className = 'err'; p.textContent = err; $('.log', panel).append(p); $('.log', panel).scrollTop = 1e6; } if (back) $('textarea', panel).value = q;
};
let from = null; const open = () => { from = document.activeElement; panel.hidden = false; render(); $('textarea', panel).focus({preventScroll: true}); }, close = () => { panel.hidden = true; hush(); from?.isConnected && from.focus({preventScroll: true}); };
panel.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
return {voices, say, tell, hush, reader, listen, coach, verdict, open, close, get shown() { return !panel.hidden; }, IDEAS, name, chroma};
};
