"""Builds public/beats/grooves.js from the Groove MIDI Dataset (Magenta, CC BY 4.0): real drummers on an electronic kit.

Usage: python3 scripts/beats/build-grooves.py <unzipped groove dir>     Needs numpy, mido.
Each groove is a four-bar passage: every hit keeps the drummer's own timing and strength.
A hit is four characters: step (0-63), offset (hundredths of a step, -50 to 49), drum, strength.
"""
import csv, json, sys
from pathlib import Path
import mido, numpy as np

R = Path(sys.argv[1]); OUT = Path(__file__).parents[2] / "public/beats/grooves.js"
LANES = ["kick","snare","ghost","rim","hat","open","ride","shaker","perc","tomh","toml","crash"]
MAP = {36:0,35:0,38:1,40:1,37:3,42:4,22:4,44:4,46:5,26:5,51:6,59:6,53:6,48:9,50:9,45:10,47:10,43:10,58:10,41:10,49:11,55:11,57:11,52:11}
GROUP = [("Reggae", lambda s: s.startswith("reggae") or s in ("latin/reggaeton","latin/brazilian-sambareggae")), ("Hip hop", lambda s: s.startswith("hiphop") or s == "dance/breakbeat"), ("Soul", lambda s: s.startswith(("soul","gospel"))),
         ("Jazz", lambda s: s.startswith("jazz") and "march" not in s and "klezmer" not in s), ("Funk", lambda s: s.startswith("funk") or s.startswith("neworleans/funk")), ("Afrobeat", lambda s: s.startswith(("afrobeat","highlife")))]
KEEP = {"Reggae": 40, "Hip hop": 110, "Soul": 50, "Jazz": 45, "Funk": 50, "Afrobeat": 20}
ch = lambda n: chr(35 + n) if 35 + n < 92 else chr(36 + n)      # skips the backslash; none of these is a quote

def hits(row):
    m = mido.MidiFile(R / row["midi_filename"]); tpb, out = m.ticks_per_beat, []
    for tr in m.tracks:
        t = 0
        for e in tr:
            t += e.time
            if e.type == "note_on" and e.velocity and e.note in MAP: out.append((t / tpb * 4, MAP[e.note], e.velocity / 127))
    return sorted(out)
def window(H, a, n=64):
    """Hits from step a, tidied: one hit per drum per step."""
    d = {}
    for p, l, v in H:
        q = p - a
        if not -.5 <= q < n - .5: continue
        s = int(np.floor(q + .5)); l = 2 if l == 1 and v < .36 else l
        if v > d.get((s, l), (0, 0))[1]: d[(s, l)] = (q - s, v)
    return d
def grid(d, a, b): g = np.zeros((12, 16)); [g.__setitem__((l, s - a), v) for (s, l), (_, v) in d.items() if a <= s < b]; return g
def pack(d): return "".join(ch(s) + ch(int(np.clip(round(o * 88), -44, 44)) + 44) + ch(l) + ch(int(round(v * 80))) for (s, l), (o, v) in sorted(d.items()))

found, fills = {g: [] for g in KEEP}, []
for row in csv.DictReader(open(R / "info.csv")):
    g = next((n for n, f in GROUP if f(row["style"])), None); bpm = int(row["bpm"])
    if not g or row["time_signature"] != "4-4": continue
    H = hits(row)
    if row["beat_type"] == "fill":
        if len(H) > 5 and 60 <= bpm <= 130:
            d = window(H, 0, 16)
            if len(d) > 5: fills.append({"g": g, "b": bpm, "d": pack(d)})
        continue
    k = 2 if bpm > 124 and g in ("Reggae", "Hip hop") else 1             # written double time: feel it at half
    if k == 2: H = [(p / 2, l, v) for p, l, v in H]; bpm //= 2
    if not 60 <= bpm <= 124 or not H: continue
    end, cands = H[-1][0], []
    for a in range(0, int(end) - 60, 16):
        d = window(H, a); bars = [grid(d, i*16, i*16+16) for i in range(4)]; n = len(d)
        back = sum(b[1:4, [4, 12]].max(0).sum() + b[1:4, 8].max() * .6 for b in bars) / 4; kick = np.mean([b[0, 0] > 0 for b in bars]); time_ = np.mean([(b[4:7].max(0) > 0).sum() for b in bars])
        if n < 28 or kick < .5 and g != "Reggae" or time_ < 3 or back < (.25 if g == 'Reggae' else .6): continue
        same = np.mean([np.corrcoef(bars[0].ravel(), b.ravel())[0, 1] for b in bars[1:]]); busy = sum((b[9:] > 0).sum() for b in bars); off = np.std([o for (s, l), (o, v) in d.items() if s % 4 == 0])
        cands.append((same * 2 + min(back, 1.6) * .5 - busy * .06 - off * 2.5 - abs(n - 75) / 120, a, d, n))
    cands.sort(key=lambda c: -c[0]); took = []
    for sc, a, d, n in cands:
        G = grid({(s % 32, l): x for (s, l), x in d.items()}, 0, 16)
        if sc < (.6 if g == 'Reggae' else 1.2) or any(abs(a - b) < 64 or np.corrcoef(G.ravel(), h.ravel())[0, 1] > (.97 if g == 'Reggae' else .93) for b, h in took): continue
        took.append((a, G)); odd = [o for (s, l), (o, v) in d.items() if s % 2]; found[g].append((sc - .12 * len(took), {"g": g, "b": bpm, "w": round(50 + 50 * float(np.clip(np.median(odd) if odd else 0, 0, .4))), "p": row["drummer"][7:], "d": pack(d)}))
        if len(took) == (14 if g == 'Reggae' else 6): break
out = []
for g, l in found.items():
    l = sorted(l, key=lambda x: -x[0])[: KEEP[g]]; l = sorted((x for _, x in l), key=lambda x: x["b"]); print(g, len(l), [x["b"] for x in l][::4]); out += l
print("fills", len(fills)); fills = fills[:: max(1, len(fills) // 90)]
OUT.write_text("// Real drummers' performances from the Groove MIDI Dataset by Google Magenta (Gillick et al., 2019), CC BY 4.0. Built by scripts/beats/build-grooves.py\nexport const GROOVES = " + json.dumps(out, separators=(",", ":"), ensure_ascii=False) + ";\nexport const FILLS = " + json.dumps(fills, separators=(",", ":"), ensure_ascii=False) + ";\n")
print(OUT.stat().st_size, max(max(map(ord, x["d"])) for x in out))
