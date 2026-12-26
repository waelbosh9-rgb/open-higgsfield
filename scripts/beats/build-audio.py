"""Builds public/beats/audio/*.mp3 + pack.json from free sample libraries.

Usage: python3 scripts/beats/build-audio.py <dir holding the cloned libraries> [instrument ...]
Needs numpy, scipy, ffmpeg. Sources and licences: public/beats/CREDITS.md

Each instrument becomes ONE mp3 "sprite". It starts with a click so the player
can find sample zero exactly, whatever padding the mp3 decoder leaves in.
Everything stays full bandwidth: no bit crushing, and saturation is oversampled.
Octave names differ between libraries; `shift` corrects them (checked by measuring pitch).
"""
import json, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import butter, resample_poly, sosfilt, tf2sos

SRC, OUT, SR = Path(sys.argv[1]), Path(__file__).parents[2] / "public/beats/audio", 44100
PCS = {"c":0,"c#":1,"db":1,"d":2,"d#":3,"eb":3,"e":4,"f":5,"f#":6,"gb":6,"g":7,"g#":8,"ab":8,"a":9,"a#":10,"bb":10,"b":11}
GAP, HEAD = 0.06, 0.25
SRC2 = SRC.parent / "src2"

def load(p, ch=2):
    raw = subprocess.run(["ffmpeg","-v","error","-i",str(p),"-ac",str(ch),"-ar",str(SR),"-f","f32le","-"],capture_output=True,check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float).reshape(-1, ch).copy()

def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x, axis=0)
def bell(x, f, gain, q=1.0):
    A = 10 ** (gain / 40); w = 2*np.pi*f/SR; al = np.sin(w) / (2*q); c = np.cos(w)
    b, a = [1+al*A, -2*c, 1-al*A], [1+al/A, -2*c, 1-al/A]
    return sosfilt(tf2sos(np.array(b)/a[0], np.array(a)/a[0]), x, axis=0)
def drive(x, k):
    """Warmth without aliasing: saturate at four times the sample rate."""
    m = np.abs(x).max(); return resample_poly(np.tanh(resample_poly(x / m, 4, 1, axis=0) * k), 1, 4, axis=0) / np.tanh(k) * m
def repitch(x, semis):
    if not semis: return x
    r = 2 ** (semis / 12); up = resample_poly(x, 4, 1, axis=0); at = np.arange(0, len(up) - 4, r * 4)
    return np.stack([np.interp(at, np.arange(len(up)), up[:, c]) for c in range(x.shape[1])], 1)
def peak(x): return np.abs(x).max()
def shelf(x, f, gain):
    """Lift everything above f."""
    return x + (10 ** (gain / 20) - 1) * filt(x, "highpass", f, 1)
def narrow(x, w):
    """Keep it wide on headphones, but nothing disappears when a phone plays it in mono."""
    m, d = x.mean(1), (x[:, 0] - x[:, 1]) / 2; return np.stack([m + d*w, m - d*w], 1)
def norm(x, p=.9): return x / peak(x) * p
def add(*xs):
    n = max(map(len, xs)); return sum(np.pad(x if x.ndim > 1 else np.stack([x, x], 1), ((0, n - len(x)), (0, 0))) for x in xs)

def onset(x, rel=0.03):
    m = np.abs(x).max(1); return max(0, int(np.argmax(m > rel * m.max())) - int(.001 * SR))
def shape(x, dur, fade, rel=.03):
    x = x[onset(x, rel):][: int(dur * SR)].copy()
    n = min(len(x), int(fade * SR)); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
    k = int(.0008 * SR); x[:k] *= np.linspace(0, 1, k)[:, None]
    return x

def pitch(x, note):
    """Exact pitch (midi, fractional) of a take known to be `note`: finds how far out of tune it is."""
    s = x.mean(1)[onset(x) + int(.12*SR):][: int(.4*SR)]; s = s - s.mean()
    if len(s) < 4000: return note
    n = 1 << int(np.ceil(np.log2(len(s) * 2)))
    ac = np.fft.irfft(np.abs(np.fft.rfft(s, n)) ** 2)[: len(s)]; ac /= ac[0]
    c = SR / (440 * 2 ** ((note - 69) / 12)); k = max(1, int(1200 // c))   # k periods: finer
    lo, hi = int(k * c * .97), int(k * c * 1.03) + 2
    i = lo + int(np.argmax(ac[lo:hi]))
    a, b, d = ac[i-1], ac[i], ac[i+1]; lag = (i + .5 * (a - d) / (a - 2*b + d - 1e-12)) / k
    m = 69 + 12 * np.log2(SR / lag / 440)
    return m if b > .3 and abs(m - note) < .45 else note

def sprite(name, items, stereo):
    ch = 2 if stereo else 1; click = np.zeros((int(HEAD * SR), ch)); click[: 40] = .9
    parts, zones, t = [click], [], HEAD
    for meta, x in items:
        x = x if stereo else x.mean(1, keepdims=True)
        zones.append({**meta, "o": round(t, 5), "d": round(len(x) / SR, 4)})
        pad = np.zeros((int(GAP * SR), ch)); parts += [x, pad]; t += (len(x) + len(pad)) / SR
    y = np.concatenate(parts).astype(np.float32)
    subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac",str(ch),"-i","-","-c:a","libmp3lame","-b:a","160k" if stereo else "128k","-compression_level","0",str(OUT/f"{name}.mp3")],input=y.tobytes(),check=True)
    return name, zones

def finish(name, takes, dur, fade, level, stereo, rel=.03):
    """takes: (midi note, audio). Evens out loudness from note to note."""
    items = []
    for m, x in sorted(takes, key=lambda t: t[0]):
        x = shape(x, dur, fade, rel); r = np.sqrt(np.mean(x[: int(.5*SR)] ** 2)); x = x * (level * .32 / r); x = x * min(1, .89 / peak(x))
        items.append(({"n": round(float(m), 3)}, x))
    print(name, [i[0]["n"] for i in items], flush=True)
    return sprite(name, items, stereo)

def notes(files, shift=0):
    for f, note, octv in files:
        g = PCS[note.lower()] + 12 * (int(octv) + 1) + shift; x = load(f); yield pitch(x, g), x
def layered(name, banks, dur, fade, level, stereo, fx=lambda x, m: x):
    """Several recorded strengths of the same notes: soft first. The player picks by how hard the note is hit."""
    items = []
    for l, (files, shift) in enumerate(banks):
        for m, x in notes(files, shift):
            x = shape(fx(x, m), dur, fade); x = x * (level * .32 / np.sqrt(np.mean(x[: int(.5*SR)] ** 2))); items.append(({"n": round(float(m), 3), "l": l}, x * min(1, .89 / peak(x))))
    print(name, len(items), flush=True); return sprite(name, items, stereo)

def tonal(name, files, dur, fade=.4, level=.5, shift=0, stereo=False, fx=lambda x, m: x, rel=.03):
    return finish(name, [(m, fx(x, m)) for m, x in notes(files, shift)], dur, fade, level, stereo, rel)

def bass_fx(top, body):
    """Even, solid lows: bring each note's fundamental up to its second harmonic, clear rumble below it."""
    def fx(x, m):
        f = 440 * 2 ** ((m - 69) / 12); s = x[onset(x):][: int(.7*SR), 0]; F = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 17)); hz = np.arange(len(F)) * SR / (1 << 17)
        amp = lambda h: F[(hz > h*.94) & (hz < h*1.06)].max()
        lift = np.clip(20*np.log10(amp(2*f) / amp(f)) + 2, 0, 10)
        y = norm(bell(filt(x, "highpass", f*.7), f, lift, 1.4), 1)
        return filt(bell(drive(y, 1.3), 800, body, .7), "lowpass", top)   # the drive adds overtones, so small speakers still hear the line
    return fx

def rx(folder, pat):
    return [(p, *m.groups()) for p in sorted((SRC / folder).rglob("*")) if (m := re.search(pat, str(p)))]

# ---------- horns: trumpet, trombone and tenor sax playing the same note together ----------
def horns():
    def bank(files, shift): return [(p, PCS[n.lower()] + 12*(int(o)+1) + shift) for p, n, o in files]
    tp = bank(rx("vsco2/Brass/Trumpet/sus", r"/sus/.*_([A-G]#?)(\d)_v[23]_rr1"), 12)
    tb = bank(rx("vsco2/Brass/Tenor Trombone/sus", r"_([A-G]#?)(\d)_v[34]_"), 12)
    sx = bank(rx("vcsl", r"BrettTenor_Vib_Main_([A-G]#?)(\d)_"), 12)
    out = []
    for n in range(53, 81, 3):
        layers = []
        for b, g, pan, off in ((tp, .75, .35, 0), (tb, .8, -.35, 0 if n < 66 else -12), (sx, .6, .05, 0 if n < 75 else -12)):
            p, m = min(b, key=lambda t: abs(t[1] - n - off)); x = load(p); x = repitch(x, n + off - pitch(x, m)); x = shape(x, 1.9, .3, .12)
            layers.append(x / np.sqrt(np.mean(x[: SR//2] ** 2)) * .1 * g * np.array([1 - pan, 1 + pan]))
        out.append((n, narrow(shelf(filt(add(*layers), "highpass", 110), 3500, 4), .75)))
    return finish("horns", out, 1.9, .25, .45, True, .05)

def strings():
    secs = {"cello": rx("vsco2/Strings/Cello Section/susvib", r"_([A-G]#?)(\d)_v3"), "viola": rx("vsco2/Strings/Viola Section/susvib", r"_([A-G]#?)(\d)_v2"), "violin": rx("vsco2/Strings/Violin Section/susVib", r"_([A-G]#?)(\d)_v2")}
    out = []
    for lab in "E1 G1 B1 D2 F2 G2 B2 D3 F3 A3 C4 E4 G4 B4".split():
        ls = []
        for sec, files in secs.items():
            for p, n, o in files:
                if n + o == lab and not (sec == "cello" and lab in ("B2", "D3", "G2")):
                    m = PCS[n.lower()] + 12*(int(o)+2); x = load(p); x = shape(repitch(x, m - pitch(x, m)), 4.6, 1.2, .2); ls.append(x / np.sqrt(np.mean(x[SR//2: 2*SR] ** 2)) * .1)
        out.append((m, narrow(shelf(filt(add(*ls), "highpass", 70), 3000, 4), .65)))
    return finish("strings", out, 4.6, 1.2, .42, True, .01)

# ---------- organ: nine tonewheel drawbars and a rotating speaker, calculated from scratch ----------
def organ():
    t = np.arange(int(3.2*SR)) / SR; out = []; rng = np.random.default_rng(3)
    for n in range(40, 89, 4):
        f = 440 * 2 ** ((n - 69) / 12); ch = []
        for side in (0, np.pi * .55):
            y = np.zeros(len(t))
            for mult, g in ((.5,.75),(1.5,.55),(1,.95),(2,.5),(3,.28),(4,.2),(6,.06),(8,.07)):
                if f*mult < 9000: y += g * np.sin(2*np.pi*f*mult*t + rng.random()*6.28 + f*mult*2*np.pi*.00005*np.sin(2*np.pi*5.9*t + side))
            ch.append(y * (1 + .13*np.sin(2*np.pi*5.9*t + side + 1)))
        y = narrow(np.stack(ch, 1), .6); y = drive(y, .9); k = filt(rng.standard_normal((len(t), 2)), "highpass", 2500) * np.exp(-t/.004)[:, None] * .1 * peak(y)
        e = np.minimum(1, t/.004)[:, None]; out.append((n, filt((y + k) * e, "lowpass", 8000)))
    return finish("organ", out, 3.2, .2, .42, True)

# ---------- drums: blend the close and stereo overhead mics of the same hit ----------
VD = SRC / "virtuosity_drums/Samples"
def hit(rel, mics):
    xs = []
    for mic, g in mics.items():
        d, f = rel.split("/"); xs.append(load(VD / mic / d / f"{mic}_{f}.flac") * g)
    return add(*xs)
def sine_kick(dur=.42, f0=125, f1=48, sweep=.035, decay=.16):
    t = np.arange(int(dur*SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t / sweep)
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t / decay) * np.minimum(1, t/.0006)

KM, SM, HM = {"kickmic":1,"mid":.35,"oh":.2}, {"snaremic":1,"mid":.35,"oh":.7}, {"mid":.35,"oh":1}
def take(rel, mics, dur, fade): return shape(hit(rel, mics), dur, fade)

def raw_kit():
    k = {"kick":[take(f"kick/kick_snoff_vl{v}_rr{r}", KM, .5, .25) for v, r in ((3,1),(3,2),(4,1))],
         "snare":[take(f"snare/snare_center_vl{v}", SM, .6, .35) for v in (28,29,30)],
         "ghost":[take(f"snare/snare_center_vl{v}", SM, .25, .15) for v in (3,4,6)],
         "rim":[take(f"snare/snare_crossstick_vl{v}", SM, .35, .25) for v in (12,14,16)],
         "hat":[filt(take(f"hh/hh_closed_vl{v}_rr{r}", HM, .22, .12), "highpass", 350) for v, r in ((2,1),(2,2),(3,1),(3,2))],
         "open":[filt(take(f"hh/hh_half_vl3_rr{r}", HM, .7, .4), "highpass", 350) for r in (1,2)],
         "ride":[filt(take(f"ride/ride_ride_vl2_rr{r}", HM, 1.8, 1.2), "highpass", 250) for r in (1,2,3)],
         "crash":[filt(take("crash/crash_crash_vl2_rr1", HM, 3.0, 2.2), "highpass", 250)],
         "tomh":[take(f"htom/htom_center_vl{v}", {"mid":1,"oh":.8}, .6, .4) for v in (9,12)],
         "toml":[take(f"ltom/ltom_center_vl{v}", {"mid":1,"oh":.8}, .8, .5) for v in (9,12)]}
    P = VD / "perc/mid"
    k["shaker"] = [shape(filt(load(P/f"shaker/LShaker_Shake1{d}_rr{r}_Mid.wav"),"highpass",900), .22, .1) for d, r in (("D",1),("U",1),("D",2))]
    k["perc"] = [shape(load(P/f"conga/{f}_Mid.wav"), .45, .25) for f in ("Conga_22_HitN_51_100_rr1","Conga_17_HitHM1_71_127_rr1","Conga_22_HitN_51_100_rr2")]
    return k

LV = {"kick":.95,"snare":.85,"ghost":.5,"rim":.8,"hat":.85,"open":.8,"ride":.7,"crash":.75,"shaker":.6,"perc":.7,"tomh":.8,"toml":.85}
def kits():
    base = raw_kit(); rng = np.random.default_rng(7); t = np.arange(int(.32*SR))/SR
    rs = [take(f"snare/snare_rimshot_vl{v}", SM, .6, .35) for v in (9,10,11)]
    dry = [take(f"snareoff/snareoff_center_vl{v}", SM, .4, .25) for v in (10,11,12)]
    copy = lambda: {k: [x.copy() for x in v] for k, v in base.items()}
    def clap(tail=.075):
        def one():
            n = filt(filt(rng.standard_normal(int(.6*SR)),"highpass",900),"lowpass",9000); u = np.arange(len(n))/SR; e = np.exp(-u/tail)
            for d in (.011,.022): e = np.maximum(e*.8, np.where(u>=d, np.exp(-(u-d)/.006), 0))
            return n*e
        l, r = one(), one(); return norm(np.stack([l*.8+r*.4, r*.8+l*.4], 1))
    def room(x, secs, g):   # a short plate, wide and dark
        u = np.arange(int(secs*3*SR))/SR; ir = filt(filt(rng.standard_normal((len(u),2)),"lowpass",6500),"highpass",300) * np.exp(-u/secs)[:,None]; n = len(x)+len(ir); N = 1 << int(np.ceil(np.log2(n)))
        w = np.fft.irfft(np.fft.rfft(x, N, axis=0) * np.fft.rfft(ir, N, axis=0), N, axis=0)[:n]; return add(x, w/peak(w)*peak(x)*g)
    kick = lambda x, top, *sine: add(norm(filt(x, "lowpass", top)), sine[0] * sine_kick(*sine[1:]))

    jazz = copy(); jazz["kick"] = [kick(x, 6000, .4, .3, 95, 55, .03, .1) for x in base["kick"]]
    # boom bap: warm and thick, tuned down a touch
    dusty = {k: [drive(repitch(x, {"snare":-1,"ghost":-1}.get(k, 0)), 1.1 if k in ("hat","open","ride","crash","shaker") else 1.7) for x in v] for k, v in base.items()}
    dusty["kick"] = [drive(kick(x, 5000, .9, .36, 125, 52, .03, .14), 1.5) for x in base["kick"]]
    dusty["snare"] = [bell(drive(add(norm(repitch(a,-1)), .5*norm(b)), 1.5), 210, 3) for a, b in zip(base["snare"], rs)]
    # lo-fi: soft edges, no hiss
    lofi = {k: [filt(drive(repitch(x, -2), 1.3), "lowpass", 8500 if k != "kick" else 3000) for x in v] for k, v in base.items()}
    lofi["kick"] = [filt(kick(x, 1500, 1.1, .36, 90, 48, .04, .16), "lowpass", 3500) for x in base["kick"]]
    lofi["snare"] = [filt(add(.7*norm(repitch(a,-2)), .7*norm(b)), "lowpass", 7500) for a, b in zip(base["snare"], base["rim"])]
    # New York: hard knock up front, tight hats
    ny = copy(); ny["kick"] = [drive(add(kick(x, 9000, 1.15, .4, 170, 54, .02, .15), .25*norm(filt(x,"highpass",2500))), 1.7) for x in base["kick"]]
    ny["snare"] = [shape(room(drive(bell(bell(add(norm(a), .75*norm(repitch(b,-1)), .22*clap(.05)), 195, 4, 1.2), 5200, 2.5, .8), 1.9), .11, .12), .6, .3) for a, b in zip(rs, base["snare"])]
    ny["hat"] = [bell(shape(x, .13, .08), 9000, 3, .7) for x in base["hat"]]
    # slow motion: low, long and wide
    slow = copy(); slow["kick"] = [drive(add(kick(repitch(x,-3), 6000, 1.3, .75, 140, 44, .035, .3), .15*norm(filt(x,"highpass",2500))), 1.5) for x in base["kick"]]
    slow["snare"] = [shape(room(drive(bell(add(norm(repitch(a,-3)), .6*norm(repitch(b,-3)), .45*clap(.09)), 165, 4, 1.1), 1.5), .3, .3), 1.25, .8) for a, b in zip(rs, base["snare"])]
    slow["hat"] = [repitch(x, -1) for x in base["hat"]]
    # reggae: dead kick, high dry snare, loud side-stick, crisp hats
    reg = copy(); reg["kick"] = [drive(kick(x, 3800, 1.0, .3, 105, 58, .025, .1), 1.4) for x in base["kick"]]
    reg["snare"] = [bell(drive(add(norm(repitch(a, 3)), .7*norm(repitch(b, 2))), 1.4), 420, 2.5) for a, b in zip(dry, rs)]
    reg["rim"] = [shape(room(bell(repitch(x, 1), 1700, 3, 1), .08, .1), .4, .2) for x in base["rim"]]
    reg["hat"] = [bell(x, 8500, 2.5, .7) for x in base["hat"]]; reg["tomh"] = [repitch(x, 5) for x in base["tomh"]]; reg["toml"] = [repitch(x, 4) for x in base["toml"]]
    # dancehall: electronic weight under the live kit
    dance = copy(); dance["kick"] = [drive(add(norm(sine_kick(.5, 190, 50, .022, .2)), .35*norm(filt(x,"highpass",900))), 1.6) for x in base["kick"]]
    dance["snare"] = [shape(drive(bell(add(.9*norm(repitch(a, 2)), .7*norm(repitch(b, 3)), .35*clap(.05)), 240, 3), 1.6), .45, .25) for a, b in zip(rs, dry)]
    dance["rim"] = reg["rim"]; dance["tomh"] = reg["tomh"]; dance["toml"] = reg["toml"]; dance["hat"] = ny["hat"]
    # trap: synthesised body and hats, band-limited so nothing folds back
    mod = copy(); mod["kick"] = [np.stack([drive(sine_kick(.5, 210, 46, .022, .2)[:,None], 1.7)[:,0]]*2, 1)]
    mod["snare"] = [shape(add(.9*clap(), .55*norm(b)), .45, .2) for b in base["snare"][:2]]
    def tick(d, dur):
        u = np.arange(int(dur*SR))/SR; m = sum(np.sin(2*np.pi*f*h*u)/h for f in (3520.,4186.,5274.,6271.,7902.,8870.) for h in (1,3,5) if f*h < 19000)
        return norm(filt(m[:,None] + 1.2*rng.standard_normal((len(u),2)),"highpass",7200,4)*np.exp(-u/d)[:,None])
    mod["hat"] = [tick(.022,.12), tick(.026,.12)]; mod["open"] = [tick(.14,.5)]
    out = []
    for name, kit in (("kit-jazz",jazz),("kit-dusty",dusty),("kit-lofi",lofi),("kit-modern",mod),("kit-ny",ny),("kit-slow",slow),("kit-reggae",reg),("kit-dance",dance)):
        out.append(sprite(name, [({"k": k}, shape(norm(x if x.ndim > 1 else np.stack([x,x],1), LV[k]), 9, .05)) for k, v in kit.items() for x in v], True))
    return out

# ---------- reggae chop: two real guitars, one each side, playing the same short stroke ----------
def skanks():
    def bank(r, rx_): return [(p, PCS[n.lower()] + 12*int(o)) for p, n, o in rx(r, rx_)]
    gr = bank("k.black-and-green-guitars/Samples/green/stac", r"_([a-g]b?)(\d)_rr1"); bl = bank("k.black-and-green-guitars/Samples/black/stac", r"_([a-g]b?)(\d)_rr1"); pn = [(p, PCS[n.lower()] + 12*(int(o)+2)) for p, n, o in rx("splendid/Samples", r"M[Ff] (C|D|F|A)(\d)\.")]
    near = lambda b, n: min(b, key=lambda t: abs(t[1] - n))
    def get(b, n, dur, fade): p, m = near(b, n); x = load(p); return norm(shape(repitch(x, n - pitch(x, m)), dur, fade), 1).mean(1)
    out = {"skank": [], "skankmute": [], "skankpiano": []}
    for n in range(48, 85, 2):
        L, R = get(bl, n, .42, .2), get(gr, n, .42, .2); R = np.concatenate([np.zeros(int(.007*SR)), R]); k = max(len(L), len(R)); L, R = np.pad(L, (0, k-len(L))), np.pad(R, (0, k-len(R)))
        x = np.stack([L + .3*R, R + .3*L], 1); amp = drive(bell(filt(x, "highpass", 190), 1900, 3, .7), 1.6)
        out["skank"].append((n, bell(shelf(amp, 4500, 4), 420, -2, 1)))
        out["skankmute"].append((n, shape(filt(drive(bell(filt(x, "highpass", 170), 900, 3, .8), 2.2), "lowpass", 3600), .16, .09)))
        q = get(pn, n, .24, .1); out["skankpiano"].append((n, add(.6*norm(amp, 1), .75*shelf(filt(np.stack([q, q], 1), "highpass", 200), 2500, 4))))
    return [finish(k, v, .42, .15, .5, True) for k, v in out.items()]

# ---------- more kits: three recorded strengths of every main drum ----------
def drs(piece, close, layers=3, each=2, dur=.6, fade=.35, room_=.5, lo=.08):
    """DRSKit: close mic plus stereo overheads and room. Takes are ranked by how hard they were played."""
    D = SRC2 / "DrumGizmo.DRSKit/DrumGizmo/DRSKit/Samples" / piece; ids = sorted({f.name.split("-")[0] for f in D.glob("*-OHL.flac")}, key=int)
    one = lambda i, mic: load(D / f"{i}-{piece}-{mic}.flac", 1)[:, 0]
    rank = sorted(ids, key=lambda i: np.abs(one(i, close or "OHL")).max()); out = []
    for l in range(layers):
        at = lo + (1 - lo) * (l + .62) / layers; c = int(at * (len(rank) - 1)); pick = rank[max(0, c - each // 2):][:each]; tk = []
        for i in pick:
            sides = [one(i, "OH" + s) + room_ * one(i, "Amb" + s) for s in "LR"]; k = min(map(len, sides)); x = np.stack([y[:k] for y in sides], 1)
            if close: c_ = one(i, close); x = add(x, (.9 * c_ / (np.abs(c_).max() + 1e-9) * peak(x) * 1.3)[:, None] * np.ones(2))
            tk.append(shape(filt(x, "highpass", 28 if "Kdrum" in piece else 60), dur, fade))
        out.append(tk)
    return out
def rusty(folder, stem, vls, mics, dur=.6, fade=.35):
    B = SRC2 / "karoryfer.big-rusty-drums/Samples" / folder
    return [[shape(add(*(load(next((B / m).glob(f"*_vl{v}_rr{r}.*"))) * g for m, g in mics.items() if (B / m).exists())), dur, fade) for r in (1, 2)] for v in vls]
def franken(folder, stem, vls, dur=.45, fade=.25):
    B = SRC2 / "karoryfer.frankensnare/Samples" / folder
    return [[shape(add(load(next((B / "top").glob(f"{stem}_vl{v}_rr1.*"))), .8*load(next((B / "oh").glob(f"{stem}_vl{v}_rr1.*")))), dur, fade)] for v in vls]
def kits2():
    base = raw_kit(); one = lambda k: [base[k]]; each = lambda kit, k, f: kit.__setitem__(k, [[f(x) for x in l] for l in kit[k]])
    glue = lambda x, k: drive(norm(x, 1), k)
    def sk(x, top, g, *a): return add(norm(filt(x, "lowpass", top), 1), g * sine_kick(*a))
    studio = {"kick": drs("Kdrum_with_contact", "Kdrum_front", dur=.5), "snare": drs("Snare", "Snare_top", each=3, lo=.25), "ghost": [sum(drs("Snare", "Snare_top", layers=4, each=2, dur=.3, fade=.18, lo=0)[:1], [])],
              "rim": drs("Snare_rest", "Snare_top", layers=2, dur=.35), "hat": drs("Hihat_closed", "Hihat", each=3, dur=.25, fade=.14, lo=.1), "open": drs("Hihat_semi_open", "Hihat", layers=2, dur=.8, fade=.45), "ride": drs("Ride_tip", None, layers=2, dur=2, fade=1.3),
              "crash": drs("Crash_left_shank", None, layers=1, dur=3, fade=2.2), "tomh": drs("Tom1", "Tom1", layers=2, dur=.7), "toml": drs("Tom3", "Tom3", layers=2, dur=.9, fade=.5), "shaker": one("shaker"), "perc": one("perc")}
    for k in ("hat", "open", "ride", "crash"): each(studio, k, lambda x: filt(x, "highpass", 300))
    C = lambda: {k: [[x.copy() for x in l] for l in v] for k, v in studio.items()}
    seventies = {"kick": rusty("kick_24/kick", "k", (6,10,13), {"kick":1,"oh":.6,"sn":.3}), "snare": rusty("snare_14/center", "sn_c", (5,8,10), {"top":1,"oh":.8}) , "ghost": [sum(rusty("snare_14/center", "sn_c", (1,2), {"top":1,"oh":.8}, .3, .2), [])], "rim": studio["rim"],
              "hat": rusty("hihat_14/tc", "ht_tc", (3,5,7), {"cl":.6,"oh":1}, .24, .13), "open": rusty("hihat_14/open", "ht_open", (3,5), {"cl":.6,"oh":1}, .8, .45), "ride": rusty("ride_22/rd", "rd", (3,6), {"cl":.5,"oh":1}, 2, 1.3), "crash": rusty("crash_17/cr", "cr", (3,), {"cl":.5,"oh":1}, 3, 2.2),
              "tomh": rusty("tom_14/center", "t14_c", (3,5), {"cl":1,"oh":.6}), "toml": rusty("tom_18/center", "t18_c", (4,6), {"cl":1,"oh":.6}, .9, .5), "shaker": one("shaker"), "perc": one("perc")}
    brush = {**seventies, "kick": rusty("kick_24/kick", "k", (3,5,8), {"kick":1,"oh":.6}), "snare": rusty("snare_14/brush", "sn_b", (3,5,8), {"top":.7,"oh":1}), "ghost": [sum(rusty("snare_14/brush", "sn_b", (1,2), {"top":.7,"oh":1}, .3, .2), [])],
              "hat": rusty("hihat_14/tc_brush", "ht_tc_b", (2,3,5), {"cl":.7,"oh":1}, .22, .12), "open": rusty("hihat_14/open_brush", "ht_open_b", (2,4), {"cl":.7,"oh":1}, .7, .4), "ride": rusty("ride_22/brush", "rd_b", (2,4), {"cl":.6,"oh":1}, 1.8, 1.2), "crash": rusty("crash_17/brush", "cr_b", (3,), {"cl":.6,"oh":1}, 3, 2.2), "tomh": rusty("tom_14/brush", "t14_b", (3,5), {"cl":1,"oh":.6}), "toml": rusty("tom_18/brush", "t18_b", (3,5), {"cl":1,"oh":.6}, .9, .5)}
    # early nineties sampler: records chopped short, tuned down, pushed hard
    rimshots = franken("14a_rimshot", "sr", (1,2,3)); sampler = C()
    each(sampler, "kick", lambda x: shape(glue(sk(repitch(x, -1), 4200, .95, .34, 135, 55, .022, .13), 2.1), .3, .1))
    sampler["snare"] = [[shape(glue(bell(filt(add(norm(repitch(x, -1.5), 1), .9*norm(repitch(r[0], -1), 1)), "lowpass", 11500), 200, 3.5, 1.1), 2.2), .3, .12) for x in l] for l, r in zip(studio["snare"], rimshots)]
    each(sampler, "ghost", lambda x: repitch(x, -1.5)); each(sampler, "hat", lambda x: shape(glue(repitch(x, -1), 1.5), .15, .08)); each(sampler, "open", lambda x: glue(repitch(x, -1), 1.5))
    # a funk break: the whole old kit through one hot preamp
    brk = {k: [[glue(shelf(repitch(x, 1), 5000, 3), 1.6 if k in ("ride","crash","open") else 2.3) for x in l] for l in v] for k, v in seventies.items()}
    tight = C(); tight["snare"] = [[glue(bell(x, 230, 3), 1.6) for x in l] for l in franken("13b_rimshot", "sn", (2,4,6))]; each(tight, "kick", lambda x: glue(sk(x, 7000, .8, .3, 150, 58, .018, .11), 1.8))
    each(tight, "hat", lambda x: shape(x, .13, .07))
    # roots: blankets in the kick, small high snare, loud side stick
    rock = C(); each(rock, "kick", lambda x: shape(glue(sk(x, 3200, .9, .28, 100, 60, .02, .1), 1.4), .26, .1)); rock["snare"] = [[glue(bell(repitch(x, 1), 480, 3), 1.5) for x in l] for l in franken("10_basic", "sn", (2,4,6))]
    each(rock, "rim", lambda x: bell(repitch(x, 1), 1800, 4, 1)); each(rock, "hat", lambda x: shelf(x, 6000, 3)); each(rock, "tomh", lambda x: repitch(x, 4)); each(rock, "toml", lambda x: repitch(x, 3))
    # 808: every sound calculated, nothing sampled
    rng = np.random.default_rng(8); T = lambda d: np.arange(int(d*SR)) / SR; st = lambda y: np.stack([y, y], 1)
    def boom(d): t = T(1.1); return st(drive((np.sin(2*np.pi*np.cumsum(49 + 60*np.exp(-t/.012))/SR) * np.exp(-t/d))[:, None], 1.3)[:, 0])
    def snap(): t = T(.4); n = filt(rng.standard_normal((len(t), 2)), "highpass", 1800); return add(st((.7*np.sin(2*np.pi*182*t) + .4*np.sin(2*np.pi*331*t)) * np.exp(-t/.06)), n*np.exp(-t/.085)[:, None]*.35)
    def metal(d, L): t = T(L); y = sum(np.sin(2*np.pi*f*h*t)/h for f in (205.3,304.4,369.6,522.7,540,800) for h in range(1, 60, 2) if f*h < 18000); return st(filt(y[:, None], "highpass", 6800, 4)[:, 0]*np.exp(-t/d))
    def tone_(f, d, L=.4): t = T(L); return st(np.sin(2*np.pi*np.cumsum(f*(1+.35*np.exp(-t/.02)))/SR)*np.exp(-t/d))
    def clap8(): t = T(.45); e = np.exp(-t/.07)*.7; e = np.maximum(e, sum(np.where(t >= d, np.exp(-(t-d)/.004), 0) for d in (0,.01,.02))); return bell(filt(rng.standard_normal((len(t), 2)), "highpass", 800), 1100, 6, 1.2)*e[:, None]
    e8 = {"kick": [[boom(.32)]], "snare": [[add(snap(), .6*norm(clap8()))]], "ghost": [[snap()]], "rim": [[tone_(1700, .008, .08) + tone_(455, .012, .08)]], "hat": [[metal(.03, .16)]], "open": [[metal(.2, .7)]], "ride": [[metal(.35, 1.2)]], "crash": [[filt(metal(.8, 2.5), "highpass", 4000)]], "shaker": one("shaker"), "perc": [[add(tone_(540, .16), tone_(800, .16))], [tone_(310, .09)]], "tomh": [[tone_(165, .2, .6)]], "toml": [[tone_(98, .28, .8)]]}
    lv = {**LV, "hat": .85, "open": .8}; out = []
    for name, kit in (("kit-studio",studio),("kit-seventies",seventies),("kit-brush",brush),("kit-sampler",sampler),("kit-break",brk),("kit-tight",tight),("kit-rockers",rock),("kit-808",e8)):
        items = [({"k": k, **({"l": l} if len(ls) > 1 else {})}, shape(norm(x if x.ndim > 1 else st(x), lv[k]), 9, .05)) for k, ls in kit.items() for l, xs in enumerate(ls) for x in xs]; print(name, len(items), flush=True); out.append(sprite(name, items, True))
    return out

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    G = lambda n: rx("midi-js-soundfonts/FluidR3_GM/" + n + "-mp3", r"/(C|Eb|Gb|A)(\d)\.mp3$")
    rng = lambda fs, lo, hi, shift=0: [f for f in fs if lo <= PCS[f[1].lower()] + 12*(int(f[2])+1) + shift <= hi]
    clear = lambda f: (lambda x, m: filt(x, "highpass", f))
    jobs = {
      "rhodes": lambda: tonal("rhodes", rng(rx("jlearman.jrhodes3d", r"A_\d+__([A-G])(\d)_4\."), 34, 90), 4.5, 1.4, stereo=True, fx=clear(45)),
      "piano": lambda: tonal("piano", rng(rx("splendid/Samples", r"M[Ff] (C|D|F|A)(\d)\."), 33, 92, 12), 4.2, 1.4, shift=12, stereo=True, fx=lambda x, m: narrow(shelf(bell(filt(x, "highpass", 35), 300, -2, .8), 2500, 5), .55)),
      "vibes": lambda: tonal("vibes", rx("vcsl", r"Vibes_soft_([A-G])(\d)_v2"), 3.2, 1.2, shift=12, stereo=True, fx=clear(120)),
      "sax": lambda: tonal("sax", rx("vcsl", r"BrettTenor_Vib_Main_([A-G]#?)(\d)_"), 2.6, .3, shift=12, fx=clear(90)),
      "upright": lambda: tonal("upright", rx("karoryfer.meatbass", r"pizz/(a|c|eb|gb)([1-3])_vl3_rr1"), 2.4, .7, .6, fx=bass_fx(6500, 1.5)),
      "ebass": lambda: tonal("ebass", rng(rx("k.growlybass/sustain", r"([a-g]b?)(\d)_f_rr1"), 24, 58, -12), 3.6, .8, .6, shift=-12, fx=bass_fx(5200, 1)),
      "flatbass": lambda: tonal("flatbass", rng(rx("k.pastabass/samples/fetuccine", r"([a-g]b?)(\d)_vl3_rr1"), 24, 58, -12), 3.6, .8, .6, shift=-12, fx=bass_fx(4200, 5)),
      "guitar": lambda: tonal("guitar", rx("k.shinyguitar/Samples/electric", r"/([a-g]b?)(\d)_vl3"), 3.0, .9, fx=clear(75)),
      "skank": lambda: tonal("skank", rng(rx("k.black-and-green-guitars/Samples/green/stac", r"_(c|eb|gb|a)(\d)_rr1"), 44, 84, -12), .5, .25, shift=-12, fx=lambda x, m: bell(filt(x, "highpass", 220), 2600, 4, .8)),
      "nylon": lambda: tonal("nylon", rng(G("acoustic_guitar_nylon"), 40, 86), 2.4, .8),
      "mutetrumpet": lambda: tonal("mutetrumpet", rx("vsco2/Brass/Trumpet/harmonM-sus", r"_([A-G]#?)(\d)_v3"), 2.6, .3, shift=12, stereo=True, fx=clear(170), rel=.12),
      "trumpet": lambda: tonal("trumpet", rx("vsco2/Brass/Trumpet/susvib", r"_([A-G]#?)(\d)_v[23]_"), 2.6, .3, shift=12, stereo=True, fx=clear(150), rel=.12),
      "flute": lambda: tonal("flute", rx("vsco2/Woodwinds/Flute/susvib", r"_([A-G]#?)(\d)_v1_1"), 2.6, .3, shift=12, stereo=True, fx=clear(230), rel=.15),
      "horns": horns, "organ": organ, "strings": strings, "kits": kits}
    S2 = "../src2/"; pc = lambda x, m: narrow(shelf(bell(filt(x, "highpass", 38), 300, -2, .8), 2500, 3), .6); pno = r"(C|D#|F#|A)(\d)"
    jobs.update({
      "piano": lambda: layered("piano", [(rng(rx("splendid/Samples", r"M[Ff] (C|D|F|A)(\d)\."), 33, 92, 12), 12), (rng(rx("splendid/Samples", r"FF (C|D|F|A)(\d)\."), 33, 92, 12), 12)], 3.8, 1.2, .5, True, fx=lambda x, m: narrow(shelf(bell(filt(x, "highpass", 35), 300, -2, .8), 2500, 4), .55)),
      "uprightpiano": lambda: layered("uprightpiano", [(rng(rx(S2+"upright-piano-KW/samples", pno+"vL"), 33, 92), 0), (rng(rx(S2+"upright-piano-KW/samples", pno+"vH"), 33, 92), 0)], 3.4, 1.1, .5, True, fx=pc),
      "oldpiano": lambda: tonal("oldpiano", [f for f in rng(rx(S2+"old-piano-FB/samples", r"/(C|C#|D#|E|G|A#)(\d)\.flac"), 33, 88)], 2.8, .9, stereo=True, fx=lambda x, m: pc(filt(x, "lowpass", 11000), m)),
      "cp80": lambda: layered("cp80", [(rng(rx(S2+"GregSullivan.E-Pianos/CP80", r"-([A-G]#?)(\d)-MP"), 33, 92), 0), (rng(rx(S2+"GregSullivan.E-Pianos/CP80", r"-([A-G]#?)(\d)-F\."), 33, 92), 0)], 3.4, 1.1, .5, True, fx=clear(45)),
      "wurli": lambda: tonal("wurli", rng(rx(S2+"GregSullivan.E-Pianos", r"EP200/Samples/([a-g]b?)(\d)f\."), 33, 92), 3.0, 1, stereo=True, fx=lambda x, m: drive(filt(x, "highpass", 60), 1.3)),
      "sneakybass": lambda: tonal("sneakybass", rng(rx(S2+"karoryfer.sneakybass/Samples/finger", r"_(a|c|eb|gb)(\d)_"), 24, 58, -12), 2.6, .8, .6, shift=-12, fx=bass_fx(6000, 2)),
      "ergobass": lambda: tonal("ergobass", rng(rx(S2+"karoryfer.ergo/ergo/pizz", r"/([A-G]b?)(\d)_1_f"), 24, 58), 3, .8, .6, fx=bass_fx(5500, 2)),
      "roundbass": lambda: tonal("roundbass", rng(rx(S2+"karoryfer.fashionbass/notes", r"/([a-g]b?)(\d)_f"), 24, 58), 3.4, .8, .6, fx=bass_fx(3200, 2)),
      "brightbass": lambda: tonal("brightbass", rng(rx(S2+"karoryfer.swagbass/notes", r"/([a-g]b?)(\d)_f"), 24, 58, -12), 3.4, .8, .6, shift=-12, fx=bass_fx(7500, 0)),
      "fmbass": lambda: tonal("fmbass", rng(rx(S2+"lately-bass/samples", r"/([A-G]#?)(\d)\."), 23, 60, -12), 2.4, .5, .6, shift=-12, fx=bass_fx(6500, 0)),
      "skanks": skanks, "kits2": kits2})
    pick = sys.argv[2:] or list(jobs); old = OUT / "pack.json"; pack = json.loads(old.read_text()) if sys.argv[2:] else {}
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(lambda j: jobs[j](), pick):
            for name, z in (r if isinstance(r, list) else [r]): pack[name] = z
    old.write_text(json.dumps(pack, separators=(",", ":")))
