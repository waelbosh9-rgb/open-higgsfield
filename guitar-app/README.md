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

- `school.js`: language switching, note names (C D E and Do Re Mi), the classroom drawings, badges, practice diary and music staff.
- `lang-ar.js`, `lang-fr.js`: the full course and interface in Arabic (right to left) and French. Interface text is keyed by the English sentence, so changing an English sentence means changing its key here too. `node test.mjs` reports anything missing.
- To add a language, copy `lang-fr.js`, translate it, and add it to `LANGS` in `school.js`.
