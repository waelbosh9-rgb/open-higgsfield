"""Builds public/beats/rhymes.json: the ~26k most used English words with compact phonemes.

Usage: python3 scripts/beats/build-rhymes.py <cmudict.dict> <frequency_dictionary_en_82_765.txt>
One character per phoneme (table PH); a stressed vowel is followed by "'".
"""
import json, re, sys
from pathlib import Path
PH = "AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW B CH D DH F G HH JH K L M N NG P R S SH T TH V W Y Z ZH".split()
CH = "ABCDEFGHIJKLMNObcdefghjklmnpqrstuvwyzx"
CH = dict(zip(PH, CH + "+"))
SLURS = re.compile(r"^(nigg|fag|kike|spic|spics|chink|coon|coons|wetback|gook|tranny|trannies|dyke|dykes|retard|paki|pakis|raghead|darkie|beaner)")
pron = {}
for line in open(sys.argv[1], encoding="utf8"):
    w, *p = line.split("#")[0].split()
    if re.fullmatch(r"[a-z']+", w) and w not in pron:
        pron[w] = "".join(CH[x.rstrip("012")] + ("'" if x[-1] in "12" else "") for x in p)
out = []
for line in open(sys.argv[2], encoding="utf-8-sig"):
    w = line.split()[0]
    if w in pron and (len(w) > 2 or w in "me we be he so go no do to my by up us it in on at is am or".split()) and not SLURS.match(w):
        out.append(f"{w} {pron[w]}")
    if len(out) == 26000: break
have = {o.split()[0] for o in out}
out += [f"{w} {pron[w]}" for w in "i'm don't can't won't ain't you're they're we're it's that's what's i'll you'll we'll i've you've gonna gotta wanna 'cause".split() if w in pron and w not in have]
Path(__file__).parents[2].joinpath("public/beats/rhymes.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(out), out[:3], out[-3:])
