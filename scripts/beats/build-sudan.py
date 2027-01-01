# The Sudanese kit and the oud, tanbur and accordion sounds. Sources are CC0: VCSL (darbuka, frame drum, claps, folk harp, harmonica) and oud notes from Freesound, see CREDITS.md.
# Usage: build-sudan.py <folder with VCSL files> <folder with Freesound mp3>
import json, subprocess, sys, numpy as np
from pathlib import Path
from scipy.signal import butter, sosfilt
V, F = Path(sys.argv[1]), Path(sys.argv[2]); OUT = Path(__file__).resolve().parents[2] / "public/beats/audio"; SR = 44100
def dec(p): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
def f(x, kind, hz, n=2): return sosfilt(butter(n, hz, kind, fs=SR, output="sos"), x, axis=0)
def cut(x, dur, fade, pre=.0007):
    m = np.abs(x).max(1); a = max(0, int(np.argmax(m > m.max() * .05)) - int(pre * SR)); x = x[a:a + int(dur * SR)].copy(); n = min(len(x), int(fade * SR)); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None] ** 2; x[:20] *= np.linspace(0, 1, 20)[:, None]; return x / np.abs(x).max()
def shift(x, semis): r = 2 ** (semis / 12); t = np.arange(0, len(x) - 1, r); return np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def add(*xs):
    y = np.zeros((max(len(x) for x, _ in xs), 2))
    for x, g in xs: y[:len(x)] += x * g
    return y / np.abs(y).max()
def pitch(x, near=None): # autocorrelation on the steady part, close to the written note
    s = x.mean(1)[int(.08 * SR):int(.6 * SR)]; s = s - s.mean(); n = 1 << 17; A = np.fft.irfft(np.abs(np.fft.rfft(s, n)) ** 2); lo, hi = (int(SR / 900), int(SR / 60)) if near is None else (int(SR / (440 * 2 ** ((near + .8 - 69) / 12))), int(SR / (440 * 2 ** ((near - .8 - 69) / 12))) + 2); k = lo + int(A[lo:hi].argmax()); a, b, c = A[k - 1], A[k], A[k + 1]; k += .5 * (a - c) / (a - 2 * b + c); return 69 + 12 * np.log2(SR / k / 440)
pack = json.loads((OUT / "pack.json").read_text())
def clickat(r): d = np.abs(r[:int(.2 * SR)]).max(1); return int(np.argmax(d > d.max() * .5))
def old(kit, k, n=0): r = dec(OUT / f"{kit}.mp3"); z = [z for z in pack[kit] if z["k"] == k][n]; a = clickat(r) + int(z["o"] * SR); return r[a:a + int(z["d"] * SR)].copy()
power = lambda x: np.sqrt((f(x, "highpass", 70)[:int(.25 * SR)] ** 2).sum())
def write(name, items, stereo=True, rate="160k"):
    gap = int(.06 * SR); body = [np.zeros((int(.05 * SR), 2)), np.r_[np.full((22, 2), .95), np.zeros((int(.25 * SR) - 22, 2))]]; at = .25; z = []
    for meta, x in items: z.append({**meta, "o": round(at, 4), "d": round(len(x) / SR, 3)}); body += [x, np.zeros((gap, 2))]; at += (len(x) + gap) / SR
    y = np.concatenate(body); y = y if stereo else y.mean(1, keepdims=True); subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(y.shape[1]), "-i", "-", "-c:a", "libmp3lame", "-b:a", rate, str(OUT / f"{name}.mp3")], input=y.astype(np.float32).tobytes(), check=True); pack[name] = z; print(name, len(z), f"{len(y)/SR:.1f}s", (OUT / f"{name}.mp3").stat().st_size // 1024, "KB")
# which darbuka strokes are low and which are bright
C = []
for n in range(1, 6):
    x = cut(dec(V / f"Darbuka_{n}_hit_vl2_rr1.wav"), .5, .2); S = np.abs(np.fft.rfft(x.mean(1))) ** 2; h = np.fft.rfftfreq(len(x), 1 / SR); C.append(((S * h).sum() / S.sum(), n)); print("darbuka", n, "centre", round(C[-1][0]), "Hz")
C.sort(); low, high, mid = C[0][1], C[-1][1], C[len(C) // 2][1]
D = lambda n, v=2, r=1, dur=.4: cut(dec(V / f"Darbuka_{n}_hit_vl{v}_rr{r}.wav"), dur, dur * .5)
frame, framem = cut(dec(V / "HDrumL_Hit_v3_rr1_Sum.wav"), .7, .4), cut(dec(V / "HDrumL_HitMuted_v3_rr1_Sum.wav"), .3, .15); claps = [cut(dec(V / f"Clap_rr{n}.wav"), .35, .2) for n in range(1, 7)]; solo = [cut(dec(V / f"SoloClap_vl{n}.wav"), .2, .1) for n in (3, 4)]; tamb = cut(dec(V / "Tamb1_Hit_v2_rr1_Mid.wav"), .3, .2)
dum, tek, ka, slap = add((f(frame, "lowpass", 1800), 1), (D(low), .5)), D(high), D(mid, 1, 2, .22), add((D(high, 2, 2), 1), (D(mid), .6))
K = dict(kick=[add((old("kit-trap", "kick"), 1), (f(dum, "lowpass", 400)[:int(.35 * SR)], .35))], snare=[add((old("kit-modern", "snare"), 1), (claps[0], .7), (claps[3], .5))], ghost=[D(mid, 1, 1, .25)], rim=[add((claps[1], 1), (solo[0], .6)), add((claps[2], 1), (solo[1], .6)), add((claps[4], 1), (solo[0], .5)), add((claps[5], 1), (solo[1], .5))], shaker=[tamb], perc=[dum, tek, ka, slap])
items = []
for k in ("kick", "snare", "ghost", "rim", "hat", "open", "ride", "crash", "shaker", "perc", "tomh", "toml"):
    want = power(old("kit-modern", k)) if k != "perc" else power(old("kit-modern", "snare")) * .62
    for n, x in enumerate(K.get(k) or [old("kit-modern", k)]): g = want * ({0: 1.25, 1: .95, 2: .5, 3: 1}[n] if k == "perc" else .8 if k == "rim" else 1) / max(1e-9, power(x)); items.append(({"k": k}, x * min(g, .97 / np.abs(x).max())))
write("kit-sudan", items)
def tones(name, rows, rate="112k"): # rows: (note, sound), every one at the same loudness
    out = []
    for n, x in rows: p = pitch(x, n); g = .11 / np.sqrt((x[:int(.5 * SR)] ** 2).mean()); out.append(({"n": round(float(p), 3)}, x * min(g, .95 / np.abs(x).max()))); print("  ", name, "written", n, "is", round(float(p), 2))
    write(name, sorted(out, key=lambda t: t[0]["n"]), stereo=False, rate=rate)
# oud: four real notes, and the same strings stopped higher, so no note is stretched far
O = [cut(dec(F / f"{i}.mp3"), 1.5, .7) for i in (172682, 172683, 172684)]; base = [round(pitch(x)) for x in O]; print("oud", base)
tones("oud", [(n + s, x if not s else shift(x, s)) for n, x in zip(base, O) for s in (0, 5, 10, 15)])
# tanbur: the Sudanese lyre. Plucked gut-string harp, damped short and a little nasal
NOTE = {"C": 0, "E": 4, "Gs": 8}; H = [(NOTE[k[:-1]] + 12 * (int(k[-1]) + 1), cut(dec(V / f"EWHarp_Normal_{k}_v3_RR1.wav"), 1.1, .8)) for k in ("E2", "Gs2", "C3", "E3", "Gs3", "C4", "E4")]
body = lambda x: add((f(x, "highpass", 140), 1), (f(x, "bandpass", [700, 2600]), .9)) * np.exp(-np.arange(len(x)) / SR / .42)[:, None]
tones("tanbur", [(n, body(x)) for n, x in H])
# accordion: two rows of reeds a hair apart, which is what makes an accordion shimmer
R = [(NOTE.get(k[0], 7) + 12 * (int(k[1]) + 1), cut(dec(V / f"Hohner-Special20_Normal_{k}.wav"), 2.2, .25, .004)) for k in ("C4", "E4", "G4", "C5", "E5")]
tones("accordion", [(n, add((x, 1), (shift(x, .13), .85), (shift(x, -12)[:len(x)], .35))) for n, x in R])
(OUT / "pack.json").write_text(json.dumps(pack, separators=(",", ":")))
