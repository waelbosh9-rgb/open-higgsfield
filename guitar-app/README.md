# Fretwise

An interactive guitar course: 62 guided lessons from holding the guitar to solo jazz, with playable tab, chord
boxes, scales, backing tracks, a tuner, a metronome and ear training. Plain HTML, CSS and JavaScript, with no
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

## Languages, notes and motivation

- `school.js`: language switching, note names (C D E and Do Re Mi), badges, practice diary and music staff.
- `lang-ar.js`, `lang-fr.js`: the full course and interface in Arabic (right to left) and French. Interface text is keyed by the English sentence, so changing an English sentence means changing its key here too. `node test.mjs` reports anything missing.
- To add a language, copy `lang-fr.js`, translate it, and add it to `LANGS` in `school.js`.

## Sound, loops and pictures

- `sound-nylon.js`, `sound-jazz.js`, `sound-bass.js`: recorded notes as base64 mp3, filtered and levelled to be soft. `audio.js` picks the nearest note and shifts it.
  - Nylon guitar: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) samples by N. Brosowsky, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), modified.
  - Jazz guitar and double bass: FluidR3 GM from [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/us/), modified.
- `deck` in `app.js` is the practice deck every player uses: tempo, bar loop, speed trainer, click, keyboard keys.
- `img/`: generated photographs of invented musicians, cropped from one picture. They are not portraits of real people.
