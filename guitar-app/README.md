# Fretwise

An interactive guitar course: 52 lessons from holding the guitar to solo jazz, with playable tab, chord
boxes, scales, backing tracks, a tuner, a metronome and ear training. Plain HTML, CSS and JavaScript, with no
build step and no connection to the Next.js studio in this repository.

Open `index.html` in a browser. The microphone tuner may need a local server:

```bash
npx serve guitar-app
```

- `lessons.js`: the course content. The tab notation is described in `music.js`.
- `music.js`: chords, scales and notation. `jam.js`: backing tracks. `audio.js`: the synth and scheduler.
- `app.js`: pages and drawings.

`node guitar-app/test.mjs` checks every chord spelling, bar length and quiz.
