# Fretwise

A music school for guitar (62 lessons), bass guitar (24) and piano (24), from first notes to solo jazz, with a
library of 41 styles, playable tab, piano staff and keyboard, chord boxes, scales, backing tracks, a tuner, a metronome and ear training. Plain HTML, CSS and JavaScript, with no
build step and no connection to the Next.js studio in this repository.

Open `index.html` in a browser. The microphone tuner may need a local server:

```bash
npx serve guitar-app
```

- `lessons.js`: the course content. The tab notation is described in `music.js`.
- `music.js`: chords, scales and notation. `jam.js`: backing tracks. `audio.js`: the synth and scheduler.
- `guide.js`: why each lesson matters, easier versions, ready checks and word meanings.
- `app.js`: pages, drawings, and the guided steps, which are built from each lesson's tab, chords, scales and tracks.

`node guitar-app/test.mjs` checks every chord spelling, bar length and quiz.

## Bass, piano and the style library

- `courses.js`: the bass and piano courses, with English, French and Arabic side by side in each lesson.
- `phrase.js`: phrases written as note names (`C4*1.5`, `C4+E4`), moved to any key and turned into guitar or bass tab; piano and shell voicings; the study solo maker.
- `library.js`: two records to hear and three original licks for each style in `jam.js`, and 20 traditional and classical pieces whose composers' rights have ended. Do not add melodies of songs still under copyright.
- `studio.js`: the piano staff and keyboard, chord cards, and the library page (styles, songs, and "My song", which makes a track from typed chords).
- `S.inst` in `app.js` holds the chosen instrument. `useInst` switches the course, tuning and sound.

## Languages, notes and motivation

- `school.js`: language switching, note names (C D E and Do Re Mi), badges, practice diary and music staff.
- `lang-ar.js`, `lang-fr.js`: the full course and interface in Arabic (right to left) and French. Interface text is keyed by the English sentence, so changing an English sentence means changing its key here too. `node test.mjs` reports anything missing.
- To add a language, copy `lang-fr.js`, translate it, and add it to `LANGS` in `school.js`.

## Sound, loops and pictures

- `sound-nylon.js`, `sound-jazz.js`, `sound-bass.js`, `sound-ebass.js`, `sound-piano.js`: recorded notes as base64 mp3, filtered and levelled to be soft. `audio.js` picks the nearest note and shifts it.
  - Nylon guitar: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) samples by N. Brosowsky, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), modified.
  - Jazz guitar, double bass, electric bass and piano: FluidR3 GM from [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/us/), modified.
- `deck` in `app.js` is the practice deck every player uses: tempo, bar loop, speed trainer, click, keyboard keys.
- `img/`: generated photographs of invented musicians, cropped from two pictures. They are not portraits of real people.
