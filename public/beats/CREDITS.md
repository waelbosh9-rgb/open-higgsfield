# 9HOP: sources and licences

The app in this folder has no build step: `index.html`, `style.css`, `app.js` (interface),
`music.js` (composer), `engine.js` (audio), `grooves.js` (drummers' takes). Serve the folder, or run the Next app and open `/beats`.

| Used for | Source | Licence |
| --- | --- | --- |
| Drum kits, conga, shaker | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums), Versilian Studios, played by Austin McMahon | CC0 1.0 |
| Vibraphone, tenor sax | [VCSL](https://github.com/sgossner/VCSL), Versilian Studios | CC0 1.0 |
| Trumpet, muted trumpet, trombone, flute, string sections | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), Versilian Studios | CC0 1.0 |
| Jazz Bass | [Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass), Karoryfer | CC0 1.0 |
| Flatwound bass | [Pastabass](https://github.com/sfzinstruments/karoryfer.pastabass), Karoryfer, recorded by spacecoyote | CC0 1.0 |
| Upright bass | [Meatbass](https://github.com/sfzinstruments/karoryfer.meatbass), Karoryfer | CC0 1.0 |
| Clean guitar | [Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar), Karoryfer | CC0 1.0 |
| Reggae guitar chop | [Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), Karoryfer, recorded by Brian Wood | CC0 1.0 |
| Drummers' beats and fills | [Groove MIDI Dataset](https://magenta.tensorflow.org/datasets/groove), Google Magenta (Gillick et al., 2019): four-bar passages selected, tidied and re-encoded | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Studio, 90s sampler, tight and rockers kits | [DRSKit](https://drumgizmo.org/wiki/doku.php?id=kits:drskit), DrumGizmo | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Seventies, brush and funk break kits; snares | [Big Rusty Drums](https://github.com/sfzinstruments/karoryfer.big-rusty-drums), [Frankensnare](https://github.com/sfzinstruments/karoryfer.frankensnare), Karoryfer | CC0 1.0 |
| Late night double bass, electric upright, round and bright bass guitars | Sneakybass, Ergo, Fashionbass, Swagbass, [Karoryfer](https://github.com/sfzinstruments) | CC0 1.0 |
| 90s keyboard bass, upright piano, old honky-tonk piano | [FreePats](https://freepats.zenvoid.org/): Lately Bass; Kawai upright by Gonzalo and Roberto; player piano by Piotr Barcz | CC0 1.0 |
| Electric grand, Wurlitzer | [E-Pianos](https://github.com/sfzinstruments/GregSullivan.E-Pianos), Greg Sullivan | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Steinway piano | [Splendid Grand Piano](https://github.com/sfzinstruments/SplendidGrandPiano), Akai | Public domain |
| Rhodes | [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d), Jeff Learman | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Nylon guitar | FluidR3 GM, Frank Wen, via [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Pronunciations | [CMUdict](https://github.com/cmusphinx/cmudict), Carnegie Mellon University | BSD, text below |
| Word frequency order | [SymSpell](https://github.com/wolfgarbe/SymSpell) dictionary, Wolf Garbe | MIT, text below |
| MP3 export | [lamejs 1.2.1](https://github.com/zhuker/lamejs) (LAME), unmodified in `lame.min.js` | LGPL |
| Song splitter, Quick (`split/quick-*.bin`) | [Spleeter](https://github.com/deezer/spleeter) 4 stems, copyright (c) 2019-present Deezer SA, from the [ONNX conversion](https://huggingface.co/Best-Practice/spleeter-4stems-onnx) (Apache-2.0); weights stored here as 8 bit | MIT |
| Song splitter, Best (`split/best-*.bin`) | [HTDemucs](https://github.com/facebookresearch/demucs), copyright (c) Meta Platforms, Inc. and affiliates, from the [ONNX conversion](https://huggingface.co/ModernMube/HTDemucs_onnx) (MIT); graph slimmed and weights stored here as 8 bit | MIT |
| Running the splitter (`split/ort.js`, `split/ort.wasm`) | [ONNX Runtime Web 1.31.1](https://github.com/microsoft/onnxruntime), copyright (c) Microsoft Corporation | MIT |
| Lettering (`fonts/`) | Limelight, Copyright 2011 The Limelight Project Authors; Archivo, Copyright The Archivo Project Authors | SIL Open Font License 1.1 |

Changes: samples were cut, tuned, levelled, equalised and encoded to MP3. The horn section and string section
are layers of several of the instruments above. Most drum kits are also tuned, saturated or layered
with synthesised sound. The rotary organ, sub bass, 808 bass, 808 kit, trap hats, echo, vinyl crackle and room are synthesised. Rebuild with `scripts/beats/`.

## CMUdict

    Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.
    
    Redistribution and use in source and binary forms, with or without
    modification, are permitted provided that the following conditions
    are met:
    
    1. Redistributions of source code must retain the above copyright
       notice, this list of conditions and the following disclaimer.
       The contents of this file are deemed to be source code.
    
    2. Redistributions in binary form must reproduce the above copyright
       notice, this list of conditions and the following disclaimer in
       the documentation and/or other materials provided with the
       distribution.
    
    This work was supported in part by funding from the Defense Advanced
    Research Projects Agency, the Office of Naval Research and the National
    Science Foundation of the United States of America, and by member
    companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge
    the contributions of many volunteers to the expansion and improvement of
    this dictionary.
    
    THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY ``AS IS'' AND
    ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
    THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
    PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY
    NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
    SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
    LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
    DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
    THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
    (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
    OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## SymSpell

    MIT License
    
    Copyright (c) 2025 mmb L (Python port https://github.com/mammothb/symspellpy)
    Copyright (c) 2021 Wolf Garbe (Original C# implementation https://github.com/wolfgarbe/SymSpell)
    
    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:
    
    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.
    
    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

## MIT licence, for Spleeter, HTDemucs and ONNX Runtime Web

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

## Modern kits and 808s

All CC0 1.0, from Freesound, built with `scripts/beats/build-modern.py`. Drums not listed come from the modern kit above.

| Sound | By | Link |
| --- | --- | --- |
| Trap Kick 2 | muffin3k | https://freesound.org/s/508909/ |
| Trap Snare 1 | muffin3k | https://freesound.org/s/493966/ |
| Trap Snare 1 | nbmusic098 | https://freesound.org/s/399747/ |
| JH Big Trap Snare 1 | Johnnie_Holiday | https://freesound.org/s/697491/ |
| Clap | PopoMagoo | https://freesound.org/s/612833/ |
| Fat clap | deleted user | https://freesound.org/s/239906/ |
| Rim-04 | crosley_bendix | https://freesound.org/s/842881/ |
| Rim-11 | crosley_bendix | https://freesound.org/s/858022/ |
| Hat_Open-11 | crosley_bendix | https://freesound.org/s/858000/ |
| hh cl | jnvrbs | https://freesound.org/s/441056/ |
| FD808A HiHat open | Uberproduktion | https://freesound.org/s/455638/ |
| perc_woodenfrog | harrisonlace | https://freesound.org/s/611501/ |
| Kick Drum | Poligonstudio | https://freesound.org/s/410149/ |
| Trap Snare | sparkbaby | https://freesound.org/s/582403/ |
| Welson-Rim__01 | oceansonmars | https://freesound.org/s/823191/ |
| Hat-Bright | Brandao38 | https://freesound.org/s/504929/ |
| Thigh Slap Percussion | Pipira_Piraco | https://freesound.org/s/860386/ |
| BIG ROOM KICK [LOW] | xKPL_Klawz | https://freesound.org/s/265324/ |
| AI_Snare 20 | AlexIero_1 | https://freesound.org/s/387186/ |
| Dance Open Hat | Teyloh | https://freesound.org/s/731551/ |
| Distorted 808 | dantheman5491 | https://freesound.org/s/47928/ |
| Drill 808 bass (JH) | Johnnie_Holiday | https://freesound.org/s/679775/ |

## Sudanese kit, oud, tanbur and accordion sound

Built with `scripts/beats/build-sudan.py`. The tanbur sound is a plucked gut-string harp, damped like a lyre; the accordion sound is harmonica reeds in two rows. The rhythms and tunes are written for 9HOP in the spirit of the music, not taken from a recording.

| Sound | Source | Licence |
| --- | --- | --- |
| Darbuka, frame drum, group and solo claps, tambourine, folk harp, harmonica | [VCSL](https://github.com/sgossner/VCSL), Versilian Studios | CC0 1.0 |
| Oud | [g2](https://freesound.org/s/172682/), [a2](https://freesound.org/s/172683/), [c3](https://freesound.org/s/172684/) by hammondman | CC0 1.0 |

## Arabic

| Used for | Source | Licence |
| --- | --- | --- |
| Arabic rhymes (`rhymes-ar.json`) | [FrequencyWords](https://github.com/hermitdave/FrequencyWords), Hermit Dave, from OpenSubtitles 2018; shortened, with everyday Sudanese words added | CC BY-SA 4.0, and so is the shortened list |
| Letters | [Cairo](https://fonts.google.com/specimen/Cairo) and [Lalezar](https://fonts.google.com/specimen/Lalezar) | SIL Open Font License 1.1 |

## Photographs

All from Wikimedia Commons, scaled down and shown cropped with dark edges. Files under a ShareAlike licence stay under that licence. Nobody shown endorses this app.

| File | Subject | Photographer | Licence |
| --- | --- | --- | --- |
| `photos/pac.webp` | [Tupac Shakur, United States passport photo, 1995](https://commons.wikimedia.org/wiki/File:Tupac_Shakur_passport_photo.png) | United States Department of State | Public domain |
| `photos/big.webp` | [Biggie Smalls, portrait made of letters](https://commons.wikimedia.org/wiki/File:Biggie_Smalls_typographic_illustration.jpg) | urban_data | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `photos/meroe.webp` | [Pyramids of Meroë, Sudan, 2005](https://commons.wikimedia.org/wiki/File:Sudan_Meroe_Pyramids_30sep2005_2.jpg) | Fabrizio Demartis | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |
| `photos/beat.webp` | [Grandmaster Flash, Meltdown Festival, 2014](https://commons.wikimedia.org/wiki/File:Grandmaster_Flash_-_James_Lavelle%27s_Meltdown_Festival_2014.jpg) | Victor Frankowski / Southbank Centre | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `photos/time.webp` | [DJ Gruff on the decks](https://commons.wikimedia.org/wiki/File:DJ_Gruff.jpg) | Cecily bang | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `photos/drums.webp` | [J Dilla's Akai MPC3000, Smithsonian](https://commons.wikimedia.org/wiki/File:MPC_3000_Limited_Edition.jpg) | Smithsonian Institution | [CC0](http://creativecommons.org/publicdomain/zero/1.0/) |
| `photos/bass.webp` | [Damian Marley, Boardmasters, 2022](https://commons.wikimedia.org/wiki/File:Boardmasters2022_(10_of_246)_(52301480419).jpg) | Raph_PH | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `photos/chords.webp` | [Grandmaster Flash, Positivus Festival, 2017](https://commons.wikimedia.org/wiki/File:POS17_@Kristsll-292_(35873074531).jpg) | Krists Luhaers | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `photos/melody.webp` | [Wu-Tang Clan, Glastonbury, 2019](https://commons.wikimedia.org/wiki/File:Wu_Tang_Clan_West_Holts_Stage_Glastonbury_2019_012.jpg) | Simoncromptonreid | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `photos/write.webp` | [Nas, 80/35 festival, 2016](https://commons.wikimedia.org/wiki/File:Nas_80-35_Fest_2016_-_27943853600.jpg) | Max Goldberg | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `photos/split.webp` | [Radio studio, Overpelt, 1985](https://commons.wikimedia.org/wiki/File:Live_studio.jpg) | Xpeditionevents | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `photos/mix.webp` | [Grandmaster Flash, Positivus Festival, 2017](https://commons.wikimedia.org/wiki/File:POS17_@Kristsll-281_(35873093461).jpg) | Krists Luhaers | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `photos/save.webp` | [RZA, Øyafestivalen, 2013](https://commons.wikimedia.org/wiki/File:RZA_from_the_Wu-Tang_Clan_at_%C3%98yafestivalen_2013.jpg) | Jørund Føreland Pedersen | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |

## Drum loops

All from Freesound under CC0 (free for any use, no credit needed). Trimmed to exact bars and evened in loudness. Split into kick, snare and hats with DrumSep (inagoy, MIT; fine-tuned by Gridshift Studio, MIT). Thank you to the people who gave them away:

| Loop | Original title | By | Link |
|---|---|---|---|
| Boom bap 1 | BoomBap Drums 90 BPM.wav | holizna | https://freesound.org/s/629139/ |
| Boom bap 2 | Hip Hop Drum Loop 17 | LoopDilla | https://freesound.org/s/195177/ |
| Boom bap 3 | Hip Hop Drum Loop 19 | LoopDilla | https://freesound.org/s/195180/ |
| Boom bap 4 | Hip Hop Drum Loop 23 | LoopDilla | https://freesound.org/s/195185/ |
| Boom bap 5 | Hip Hop Drum Loop 24 | LoopDilla | https://freesound.org/s/195186/ |
| Boom bap 6 | Menace Drums [86bpm F min] | deadrobotmusic | https://freesound.org/s/699097/ |
| Boom bap 7 | Hip Hop Drum Loop.wav | deleted_user_5042749 | https://freesound.org/s/489034/ |
| Boom bap 8 | Drums - Main 1 - 80.wav | saintsamael | https://freesound.org/s/540666/ |
| Boom bap 9 | Tattoo Beatz - Boom Bap Apmplisix.wav | Tattoo_Beatz | https://freesound.org/s/615348/ |
| Boom bap 10 | Low Hip Hop Beat | Teacoma | https://freesound.org/s/431413/ |
| Boom bap 11 | hip hop beat 8.wav | arnasarnas | https://freesound.org/s/467520/ |
| Old school 1 | Tattoo Beatz - Old School Beats 85 BPM.wav | Tattoo_Beatz | https://freesound.org/s/615330/ |
| Old school 2 | Tattoo Beatz - Old School Beats 90 BMP.wav | Tattoo_Beatz | https://freesound.org/s/615320/ |
| Old school 3 | Tattoo Beatz - Old School Beats Soma.wav | Tattoo_Beatz | https://freesound.org/s/615329/ |
| Old school 4 | Tattoo Beatz - Old School Beats 100 BPM.wav | Tattoo_Beatz | https://freesound.org/s/615322/ |
| Old school 5 | 100bpm 808-like drum loop | dippy_ | https://freesound.org/s/217500/ |
| Old school 6 | Stezzer 102 Break_3.wav | Snapper4298 | https://freesound.org/s/157278/ |
| Old school 7 | 102 break away clean.wav | Snapper4298 | https://freesound.org/s/158441/ |
| Old school 8 | drum_loop_4bars_100bpm.wav | lezaarth | https://freesound.org/s/242590/ |
| Old school 9 | Drum 1 | lennartgreen | https://freesound.org/s/203522/ |
| Lo-fi 1 | Lofi Drum Loop 70 BPM.wav | holizna | https://freesound.org/s/629140/ |
| Lo-fi 2 | lazy reverby drum loop (85bpm) | 1volcano | https://freesound.org/s/807824/ |
| Lo-fi 3 | Trip Acoustic Beat.wav | Scydan | https://freesound.org/s/385676/ |
| Lo-fi 4 | MixDrums.wav | kejkz | https://freesound.org/s/16452/ |
| Slow and heavy 1 | Drumloop Pintura Abstracta - 4 bar - 80 BPM (no swing) | Bronxio | https://freesound.org/s/238884/ |
| Slow and heavy 2 | Hip Hop Drum Loop 18 | LoopDilla | https://freesound.org/s/195179/ |
| Slow and heavy 3 | 80-Hydrosampler2.wav | AKUSTIKA | https://freesound.org/s/521755/ |
| Slow and heavy 4 | Funky_beat.wav | Spol | https://freesound.org/s/337671/ |
| Slow and heavy 5 | Loop10-01.wav | Zajo | https://freesound.org/s/104869/ |
| Slow and heavy 6 | loop41.wav | Zajo | https://freesound.org/s/41590/ |
| Trap 1 | Trap-Beat-01.mp3 | Cloud-10 | https://freesound.org/s/591687/ |
| Trap 2 | Astri : 010 : a crushed drum loop 140bpm.wav | prod.astri | https://freesound.org/s/495794/ |
| Trap 3 | Horse Buffman_Drum Loop_128bpm | juststitches | https://freesound.org/s/787878/ |
| Trap 4 | drum loop 135bpm | pngn3 | https://freesound.org/s/577574/ |
| Trap 5 | what's going on here? - Drum Loop (130bpm) | 1volcano | https://freesound.org/s/768687/ |
| Trap 6 | drum_loop_charity_case_140 | harrisonlace | https://freesound.org/s/745553/ |
| Trap 7 | On The Run Drums [128bpm D min] | deadrobotmusic | https://freesound.org/s/699106/ |
| Trap 8 | In The Clouds Drums [132bpm G maj] | deadrobotmusic | https://freesound.org/s/699058/ |
| Trap 9 | Krampus Drums [134bpm D min] | deadrobotmusic | https://freesound.org/s/699089/ |
| Trap 10 | Chill Trap Beat | XanTheRock | https://freesound.org/s/720737/ |
| Drill 1 | LCCPTL_140_Drum_Full_04.wav | Loop_Cult | https://freesound.org/s/484640/ |
| Drill 2 | LCU_808_140_DLKit_01_Full.wav | Loop_Cult | https://freesound.org/s/484624/ |
| Drill 3 | DRUMS LOOP NZL Drill 145 BPM.wav | Breaksmatter2006 | https://freesound.org/s/700364/ |
