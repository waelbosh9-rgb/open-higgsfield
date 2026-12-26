"""Builds public/beats/audio/*.mp3 + pack.json from free sample libraries.

Sample files that the maps below call A#1 may sound an octave up (VCSL writes middle C as C3).

Usage: python3 scripts/beats/build-audio.py <dir holding the cloned libraries>
Needs numpy, scipy, ffmpeg. Sources and licences: public/beats/CREDITS.md

Each instrument becomes ONE mp3 "sprite". It starts with a click so the player
can find sample zero exactly, whatever padding the mp3 decoder leaves in.
"""
import json, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

SRC, OUT, SR = Path(sys.argv[1]), Path(__file__).parents[2] / "public/beats/audio", 44100
PCS = {"c":0,"c#":1,"db":1,"d":2,"d#":3,"eb":3,"e":4,"f":5,"f#":6,"gb":6,"g":7,"g#":8,"ab":8,"a":9,"a#":10,"bb":10,"b":11}
GAP, HEAD = 0.06, 0.25

def load(p):
    raw = subprocess.run(["ffmpeg","-v","error","-i",str(p),"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True,check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x)

def onset(x, rel=0.03):
    i = int(np.argmax(np.abs(x) > rel * np.abs(x).max()))
    return max(0, i - int(.001 * SR))

def shape(x, dur, fade):
    x = x[onset(x):][: int(dur * SR)].copy()
    n = min(len(x), int(fade * SR)); x[-n:] *= np.linspace(1, 0, n) ** 1.5
    k = int(.0008 * SR); x[:k] *= np.linspace(0, 1, k)
    return x

def pitch(x, note):
    """Exact pitch (midi, fractional) of a take known to be `note`: finds how far out of tune it is."""
    s = x[onset(x) + int(.12*SR):][: int(.4*SR)]; s = s - s.mean()
    n = 1 << int(np.ceil(np.log2(len(s) * 2)))
    ac = np.fft.irfft(np.abs(np.fft.rfft(s, n)) ** 2)[: len(s)]; ac /= ac[0]
    c = SR / (440 * 2 ** ((note - 69) / 12)); k = max(1, int(1200 // c))   # k periods: finer
    lo, hi = int(k * c * .97), int(k * c * 1.03) + 2
    i = lo + int(np.argmax(ac[lo:hi]))
    a, b, d = ac[i-1], ac[i], ac[i+1]; lag = (i + .5 * (a - d) / (a - 2*b + d - 1e-12)) / k
    m = 69 + 12 * np.log2(SR / lag / 440)
    return m if b > .3 and abs(m - note) < .45 else note

def sprite(name, items, rate="96k"):
    click = np.zeros(int(HEAD * SR), np.float32); click[: 40] = .9
    parts, zones, t = [click], [], HEAD
    for meta, x in items:
        zones.append({**meta, "o": round(t, 5), "d": round(len(x) / SR, 4)})
        pad = np.zeros(int(GAP * SR)); parts += [x, pad]; t += (len(x) + len(pad)) / SR
    y = np.concatenate(parts).astype(np.float32)
    subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","1","-i","-","-c:a","libmp3lame","-b:a",rate,str(OUT/f"{name}.mp3")],input=y.tobytes(),check=True)
    return name, zones

def tonal(name, files, dur, fade=.4, level=.5, shift=0):
    items = []
    for f, note, octv in files:
        g = PCS[note.lower()] + 12 * (int(octv) + 1) + shift
        x = load(f); m = pitch(x, g)
        x = shape(x, dur, fade); r = np.sqrt(np.mean(x[: int(.5*SR)] ** 2)); x = x * (level * .32 / r)
        p = np.abs(x).max(); x = x * min(1, .89 / p)
        items.append(({"n": round(float(m), 3), "f": f"{note}{octv}"}, x))
    items.sort(key=lambda z: z[0]["n"])
    print(name, [(i[0]["f"], i[0]["n"]) for i in items], flush=True)
    return sprite(name, items)

def rx(folder, pat):
    return [(p, *m.groups()) for p in sorted((SRC / folder).rglob("*")) if (m := re.search(pat, str(p)))]

# ---------- drums: blend the close, overhead and room-ish mics of the same hit ----------
VD = SRC / "virtuosity_drums/Samples"
def hit(rel, mics):
    xs = []
    for mic, g in mics.items():
        d, f = rel.split("/"); p = VD / mic / d / f"{mic}_{f}.flac"
        xs.append(load(p) * g)
    n = max(map(len, xs)); return sum(np.pad(x, (0, n - len(x))) for x in xs)
def norm(x, p=.9): return x / np.abs(x).max() * p
def crunch(x, drive=2.5, bits=12, sr=26040):
    x = np.tanh(norm(x, 1) * drive) / np.tanh(drive)
    idx = (np.floor(np.arange(len(x)) * sr / SR) * SR / sr).astype(int)
    return np.round(x[np.minimum(idx, len(x)-1)] * 2**(bits-1)) / 2**(bits-1)
def repitch(x, semis):
    r = 2 ** (semis / 12); return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def sine_kick(dur=.42, f0=125, f1=48, sweep=.035, decay=.16):
    t = np.arange(int(dur*SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t / sweep)
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t / decay)
def add(a, b):
    n = max(len(a), len(b)); return np.pad(a, (0, n-len(a))) + np.pad(b, (0, n-len(b)))

KM, SM, HM = {"kickmic":1,"mid":.5,"oh":.25}, {"snaremic":1,"mid":.6,"oh":.5}, {"mid":.7,"oh":1}
def take(rel, mics, dur, fade): return shape(hit(rel, mics), dur, fade)

def raw_kit():
    k = {"kick":[take(f"kick/kick_snoff_vl{v}_rr{r}", KM, .5, .25) for v, r in ((3,1),(3,2),(4,1))],
         "snare":[take(f"snare/snare_center_vl{v}", SM, .55, .3) for v in (28,29,30)],
         "ghost":[take(f"snare/snare_center_vl{v}", SM, .25, .15) for v in (3,4,6)],
         "rim":[take(f"snare/snare_crossstick_vl{v}", SM, .3, .2) for v in (10,14)],
         "hat":[take(f"hh/hh_closed_vl{v}_rr{r}", HM, .22, .12) for v, r in ((2,1),(2,2),(3,1),(3,2))],
         "open":[take(f"hh/hh_half_vl3_rr{r}", HM, .7, .4) for r in (1,2)],
         "ride":[take(f"ride/ride_ride_vl2_rr{r}", HM, 1.8, 1.2) for r in (1,2,3)],
         "crash":[take("crash/crash_crash_vl2_rr1", HM, 3.0, 2.2)]}
    P = VD / "perc/mid"
    k["shaker"] = [shape(filt(load(P/f"shaker/LShaker_Shake1{d}_rr{r}_Mid.wav"),"highpass",900), .22, .1) for d, r in (("D",1),("U",1),("D",2))]
    k["perc"] = [shape(load(P/f"conga/{f}_Mid.wav"), .45, .25) for f in ("Conga_22_HitN_51_100_rr1","Conga_17_HitHM1_71_127_rr1","Conga_22_HitN_51_100_rr2")]
    return k

LV = {"kick":.95,"snare":.85,"ghost":.6,"rim":.7,"hat":.55,"open":.55,"ride":.55,"crash":.6,"shaker":.5,"perc":.7}
def kits():
    base = raw_kit()
    jazz = {k: [x.copy() for x in v] for k, v in base.items()}
    jazz["kick"] = [add(norm(filt(x,"lowpass",5000)), .35 * sine_kick(.3, 95, 55, .03, .1)) for x in base["kick"]]
    dusty = {k: [crunch(repitch(x, {"snare":-1.5,"ghost":-1.5,"hat":-1,"open":-1}.get(k, 0)), 1.7 if k in ("hat","open","ride","crash","shaker") else 2.6) for x in v] for k, v in base.items()}
    dusty["kick"] = [crunch(add(norm(filt(x,"lowpass",3500)), .9 * sine_kick(.34, 120, 52, .03, .13)), 2.4) for x in base["kick"]]
    dusty["snare"] = [filt(add(x, .35 * crunch(base["rim"][0], 3)), "highpass", 110) for x in dusty["snare"]]
    lofi = {k: [filt(crunch(repitch(x, -2), 1.6, 10, 18000), "lowpass", 5200 if k not in ("kick",) else 2200, 2) for x in v] for k, v in base.items()}
    lofi["kick"] = [filt(add(norm(filt(x,"lowpass",900)), 1.1 * sine_kick(.36, 90, 47, .04, .16)), "lowpass", 2500) for x in base["kick"]]
    lofi["snare"] = [filt(add(.7*norm(a), .8*norm(crunch(repitch(b,-2),1.5,10,18000))), "lowpass", 4800) for a, b in zip(lofi["snare"], base["rim"]*2)]
    # modern: synthesised body, real cymbals. No third-party samples in the synth part.
    rng = np.random.default_rng(7); t = np.arange(int(.32*SR))/SR
    def clap():
        n = filt(filt(rng.standard_normal(len(t)),"highpass",900),"lowpass",7500); e = np.exp(-t/.075)
        for d in (0,.011,.022): e = np.maximum(e*.75, np.where(t>=d, np.exp(-(t-d)/.006), 0)) if d else e
        return norm(n*e)
    mod = {k: [x.copy() for x in v] for k, v in base.items()}
    mod["kick"] = [np.tanh(1.8*sine_kick(.5, 210, 46, .022, .2))]
    mod["snare"] = [shape(add(.9*clap(), .55*norm(b)), .4, .2) for b in base["snare"][:2]]
    def tick(d, dur):
        u = np.arange(int(dur*SR))/SR; m = sum(np.sign(np.sin(2*np.pi*f*u)) for f in (3520.,4186.,5274.,6271.,7902.,8870.))
        return norm(filt(m + 1.5*rng.standard_normal(len(u)),"highpass",7200,4)*np.exp(-u/d))
    mod["hat"] = [tick(.022,.12), tick(.026,.12)]; mod["open"] = [tick(.14,.5)]
    out = []
    for name, kit in (("kit-jazz",jazz),("kit-dusty",dusty),("kit-lofi",lofi),("kit-modern",mod)):
        items = [({"k": k}, shape(norm(x, LV[k]), 9, .05)) for k, v in kit.items() for x in v]
        out.append(sprite(name, items, "128k"))
    return out

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    G = lambda n: rx("midi-js-soundfonts/FluidR3_GM/" + n + "-mp3", r"/(C|Eb|Gb|A)(\d)\.mp3$")
    rng = lambda fs, lo, hi: [f for f in fs if lo <= PCS[f[1].lower()] + 12*(int(f[2])+1) <= hi]
    jobs = [
      lambda: tonal("rhodes", rng(rx("jlearman.jrhodes3d", r"A_\d+__([A-G])(\d)_4\."), 34, 90), 4.0, 1.2),
      lambda: tonal("piano", rx("vcsl", r"Steinway B/Sus/.*Close_(C|E|G#)(\d)_vl3"), 4.0, 1.2),
      lambda: tonal("vibes", rx("vcsl", r"Vibes_soft_([A-G])(\d)_v2"), 3.2, 1.2, shift=12),
      lambda: tonal("sax", rx("vcsl", r"BrettTenor_Vib_Main_([A-G]#?)(\d)_"), 2.6, .3, shift=12),
      lambda: tonal("upright", rx("karoryfer.meatbass", r"pizz/(a|c|eb|gb)([1-3])_vl3_rr1"), 1.9, .5, .6),
      lambda: tonal("ebass", rng(G("electric_bass_finger"), 24, 58), 2.2, .5, .6),
      lambda: tonal("guitar", rng(G("electric_guitar_jazz"), 40, 86), 2.6, .8),
      lambda: tonal("nylon", rng(G("acoustic_guitar_nylon"), 40, 86), 2.4, .8),
      lambda: tonal("mutetrumpet", rng(G("muted_trumpet"), 52, 86), 2.2, .3),
      lambda: tonal("trumpet", rng(G("trumpet"), 52, 86), 2.2, .3),
      lambda: tonal("flute", rng(G("flute"), 58, 93), 2.2, .3),
      lambda: tonal("organ", rng(G("drawbar_organ"), 40, 86), 2.8, .2),
      lambda: tonal("strings", rng(G("string_ensemble_1"), 40, 86), 2.9, .3),
      kits]
    pack = {}
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(lambda j: j(), jobs):
            for name, z in (r if isinstance(r, list) else [r]): pack[name] = z
    for z in pack.values():
        for i in z: i.pop("f", None)
    (OUT / "pack.json").write_text(json.dumps(pack, separators=(",", ":")))
