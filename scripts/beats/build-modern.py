# The modern kits and the two sampled 808 basses. All sources are CC0 one-shots from Freesound, see CREDITS.md.
# Usage: build-modern.py <folder with <id>.mp3>   (needs numpy, scipy, ffmpeg)
import json, subprocess, sys, numpy as np
from pathlib import Path
from scipy.signal import butter, sosfilt
SRC = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[2] / "public/beats/audio"; SR = 44100
def dec(p): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
def f(x, kind, hz, n=2): return sosfilt(butter(n, hz, kind, fs=SR, output="sos"), x, axis=0)
def one(i, dur, fade=None, hp=0, semis=0, drive=0):
    x = dec(SRC / f"{i}.mp3"); m = np.abs(x).max(1); a = max(0, int(np.argmax(m > m.max() * .04)) - 30); x = x[a:]
    if semis: r = 2 ** (semis / 12); t = np.arange(0, len(x) - 1, r); x = np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    if hp: x = f(x, "highpass", hp)
    x = x[:int(dur * SR)].copy(); n = min(len(x), int((fade or dur * .35) * SR)); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None] ** 2
    x /= np.abs(x).max(); x = np.tanh(x * (1 + drive)) / np.tanh(1 + drive) if drive else x; x[:20] *= np.linspace(0, 1, 20)[:, None]; return x
def add(*xs):
    y = np.zeros((max(len(x) for x, _ in xs), 2))
    for x, g in xs: y[:len(x)] += x * g
    return y / np.abs(y).max()
pack = json.loads((OUT / "pack.json").read_text()); ref = dec(OUT / "kit-modern.mp3"); d = np.abs(ref[:int(.2 * SR)]).max(1); base = int(np.argmax(d > d.max() * .5)) / SR
ref8 = dec(OUT / "kit-808.mp3"); d8 = np.abs(ref8[:int(.2 * SR)]).max(1); base8 = int(np.argmax(d8 > d8.max() * .5)) / SR
def old(k, n=0, kit="kit-modern"): z = [z for z in pack[kit] if z["k"] == k][n]; r, b = (ref, base) if kit == "kit-modern" else (ref8, base8); a = int((b + z["o"]) * SR); return r[a:a + int(z["d"] * SR)].copy()
def cowbell(semis=0, dur=.32): # the two square waves of the old drum machine
    t = np.arange(int(dur * SR)) / SR; y = sum(np.sign(np.sin(2 * np.pi * h * 2 ** (semis / 12) * t)) for h in (540, 800)); y = f(y[:, None], "bandpass", [480, 5200])[:, 0] * (.7 * np.exp(-t / .016) + .5 * np.exp(-t / .11)); y[-800:] *= np.linspace(1, 0, 800); return np.stack([y, y], 1) / np.abs(y).max()
power = lambda x: np.sqrt((f(x, "highpass", 70)[:int(.25 * SR)] ** 2).sum())
def write(name, items, stereo=True, rate="160k"):
    gap = int(.06 * SR); body = [np.zeros((int(.05 * SR), 2)), np.r_[np.full((22, 2), .95), np.zeros((int(.25 * SR) - 22, 2))]]; at = .25; zones = []
    for meta, x in items: zones.append({**meta, "o": round(at, 4), "d": round(len(x) / SR, 3)}); body += [x, np.zeros((gap, 2))]; at += (len(x) + gap) / SR
    y = np.concatenate(body); y = y if stereo else y.mean(1, keepdims=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(y.shape[1]), "-i", "-", "-c:a", "libmp3lame", "-b:a", rate, str(OUT / f"{name}.mp3")], input=y.astype(np.float32).tobytes(), check=True); pack[name] = zones; print(name, len(zones), f"{len(y)/SR:.1f}s", (OUT / f"{name}.mp3").stat().st_size // 1024, "KB")
def kit(name, parts):
    items = []
    for k in ("kick", "snare", "ghost", "rim", "hat", "open", "ride", "crash", "shaker", "perc", "tomh", "toml"):
        loud = (lambda x: np.sqrt((x[:int(.25 * SR)] ** 2).sum())) if k == "kick" else power # a kick is mostly sub, so it is judged on all of it
        want = loud(old(k)) * {"kick": .9, "snare": 1.12}.get(k, 1)
        for x in parts.get(k) or [old(k)]: g = want / max(1e-9, loud(x)); items.append(({"k": k}, x * min(g, .97 / np.abs(x).max())))
    write(name, items)
clap = one(612833, .4, hp=180); fat = one(239906, .4, hp=150)
kit("kit-trap", dict(kick=[one(508909, .3, .12, drive=.6)], snare=[add((one(697491, .45, hp=90), 1), (clap, .55))], ghost=[one(399747, .2, hp=200)], rim=[one(842881, .15)], hat=[one(441056, .09, .05, hp=3500)], open=[one(455638, .45, .25, hp=3000)], perc=[one(611501, .28), one(611501, .25, semis=-4)]))
kit("kit-drill", dict(kick=[one(410149, .34, .16, drive=.8)], snare=[add((one(582403, .32, hp=140), 1), (one(493966, .25, hp=200), .7))], ghost=[one(493966, .18, hp=250)], rim=[one(823191, .14)], hat=[one(504929, .1, .06, hp=4000)], open=[one(858000, .3, .16, hp=2500)], perc=[one(860386, .2, hp=200), one(858022, .15)]))
kit("kit-rage", dict(kick=[one(265324, .3, .15, hp=42, drive=2.2)], snare=[add((one(387186, .35, hp=160), 1), (fat, .8))], ghost=[one(387186, .16, hp=400)], rim=[one(858022, .15)], hat=[one(441056, .08, .05, hp=5000, semis=3)], open=[one(731551, .4, .22, hp=3000)], perc=[one(823191, .14, semis=-5), one(611501, .2, semis=5)]))
kit("kit-memphis", dict(kick=[one(410149, .3, .14, hp=38, drive=1.2)], snare=[add((old("snare", kit="kit-808"), 1), (clap, .8))], hat=[old("hat", kit="kit-808")[:int(.1 * SR)]], open=[old("open", kit="kit-808")[:int(.45 * SR)]], rim=[cowbell(), cowbell(-3)], perc=[cowbell(4), cowbell(7)]))
# the 808s: one long note each, tuned by ear of the machine, played at every pitch
def bass(name, i, dur, drive):
    x = one(i, dur, .25, drive=drive); m = x.mean(1); s = m[int(.25 * SR):int(1.0 * SR)]; G = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 19)); hz = np.fft.rfftfreq(1 << 19, 1 / SR); w = (hz > 25) & (hz < 75); n = 69 + 12 * np.log2(hz[w][G[w].argmax()] / 440); print(name, "note", round(n, 2)); write(name, [({"n": round(float(n), 3)}, np.stack([m, m], 1) / np.abs(m).max() * .8)], stereo=False, rate="96k")
bass("hard808", 47928, 1.9, .3); bass("drill808", 679775, 1.95, 0)
(OUT / "pack.json").write_text(json.dumps(pack, separators=(",", ":")))
