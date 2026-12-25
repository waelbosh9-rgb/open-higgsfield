// Joins the page to the phone app: the store's purchase system and, on Android, the voice of the phone.
// `App` is the object made in MainActivity.java (Android) and SchoolApp.swift (iPhone). The app calls the functions in `Native`.
(() => {
  // ---- purchase ----
  const Shop = window.Shop = {full: App.full(), ready: false, offers: [], terms: App.store === 'apple' ? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/' : '', buy: id => App.buy(id), restore: () => App.refresh()};
  const tell = note => window.dispatchEvent(new CustomEvent('shop', {detail: note || ''}));

  // ---- voice: Android pages have no speechSynthesis, so the phone's own voice stands in for it ----
  const talks = {}; let last = 0, voices = [];
  if (App.speak) window.SpeechSynthesisUtterance = function (text) { this.text = text; this.lang = 'en-US'; this.rate = 1; this.voice = null; };
  const synth = {
    getVoices: () => voices,
    speak(u) { const id = String(++last); talks[id] = u; App.speak(id, u.text, u.lang, u.rate); },
    cancel() { App.hush(); for (const id in talks) { const u = talks[id]; delete talks[id]; u.onerror?.(); } }
  };
  if (App.speak) Object.defineProperty(window, 'speechSynthesis', {value: synth, configurable: true});

  window.Native = {
    shop(full, offers, note) { const was = Shop.full; Shop.full = full; if (offers) { Shop.offers = offers; Shop.ready = true; } tell(note || (full && !was ? 'bought' : '')); },
    voices(langs) { voices = langs.map(lang => ({lang, name: lang})); },
    talk(id, what) { const u = talks[id]; if (!u) return; if (what === 'start') return u.onstart?.(); delete talks[id]; what === 'end' ? u.onend?.() : u.onerror?.(); },
    pause() { window.dispatchEvent(new Event('apppause')); }
  };
  // The screen stays on while something plays.
  let on = false; setInterval(() => { const now = !!Sound.playing; if (now !== on) App.awake(on = now); }, 1000);
  App.ready();
})();
