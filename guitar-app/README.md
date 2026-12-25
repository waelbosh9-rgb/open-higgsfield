# Fretwise

A music school for guitar (67 lessons), bass guitar (30), piano (30) and oud (30), each on its own, from the first sound to
the professional level, and a course for reading sheet music (24). It has a library of 41 styles, 13 maqamat, a teacher that
reads aloud, listens and answers questions, playable tab, piano staff and keyboard, chord boxes, scales, backing tracks, a tuner, a metronome and ear training. Plain HTML, CSS and JavaScript, with no
build step and no connection to the Next.js studio in this repository.

Open `index.html` in a browser. The microphone tuner may need a local server:

```bash
npx serve guitar-app
```

- `lessons.js`: the course content. The tab notation is described in `music.js`.
- `music.js`: chords, scales and notation. `jam.js`: backing tracks. `audio.js`: the sampler and scheduler.
- `guide.js`: why each lesson matters, easier versions, ready checks and word meanings.
- `app.js`: pages, drawings, and the guided steps, which are built from each lesson's tab, chords, scales and tracks.

`node guitar-app/test.mjs` checks every chord spelling, bar length and quiz.

## Levels, and learning while playing

- Each course has five levels: beginner, I know the basics, intermediate, advanced, professional. The end of `first.js` gives every unit its level (`lv`, 0 to 4). `S.rank` holds the student's level for each course, and the lesson pages show only that level. When all its lessons are done, a button opens the next one. Library, jam and other tools open by level too (`OPENS` in `app.js`).
- `first.js`: the smallest first lessons, each sentence with its own short piece (`mini: true`).
- `duo.js`: the "learn together" player. The teacher says one thing and plays it, then the student plays it, checked by the microphone or by the button "I played it". It cuts a piece into turns: each new note, a few notes, the whole bar, everything.
- `stages` in `app.js` joins each sentence of a lesson to something to play, so explanation and practice share one screen.

## Three ways to see the music, and the jazz studio

- `look.js`: four views of the same piece: chord boxes, neck, tab lines or sheet music. The choice is `S.look`; every guitar and bass piece follows it. Bass has no chord boxes.
- `easy.js`: the pages for beginners. `#basics` explains music in ten plain cards with sound, `#chords` shows one chord in four separate pictures, `#loop` has the ready loops (songs, bass lines, oud pieces with a drum, chord rounds). All loops are original. `node test.mjs` checks that every bar is full and that easy loops stay near the nut.
- `jazz.js`: the jazz studio (`#jazz`): voicings, comping (walking lines for bass), 24 licks, 7 solos and backing tracks. All lines are original, written in C and moved to any key.
- "My own track" plays the student's own audio file with an A to B loop and slower speeds. Files stay in the browser (IndexedDB). "Find more" only links to searches; other people's recordings are never copied.
- `Jam.FORMS` in `jam.js`: 17 more jazz progressions. The deck shows title, bar, chord and loop, and writes `S.log`, which My page lists.

## Bass, piano and the style library

- `courses.js`: the bass and piano courses, with English, French and Arabic side by side in each lesson.
- `phrase.js`: phrases written as note names (`C4*1.5`, `C4+E4`), moved to any key and turned into guitar or bass tab; piano and shell voicings; the study solo maker.
- `library.js`: two records to hear and three original licks for each style in `jam.js`, and 20 traditional and classical pieces whose composers' rights have ended. Do not add melodies of songs still under copyright.
- `studio.js`: the piano staff and keyboard, chord cards, and the library page (styles, songs, and "My song", which makes a track from typed chords).
- `S.inst` in `app.js` holds the chosen instrument. `useInst` switches the course, tuning and sound.

## One instrument at a time, oud, reading and the teacher

- `#start` picks the instrument, `#level` the level, `#me` shows where the student started and stopped. `S.at`, `S.began` and `S.rank` hold this for each course.
- `oud.js`: the oud course. Pitches with .5 are quarter tones; `MAQAM` and `IQA` in `music.js` hold the maqamat and rhythms, and `Eh3` in a phrase is E half flat.
- `reading.js`: the sheet music course. `score.js` draws staves (its notation is described at the top) and holds the reading game, the tapping game, the maqam, rhythm and taqsim tools.
- `teacher.js`: the voice, the listening coach ("Play it to me") and the question panel. On claude.ai it uses the page's `sample` and `tts` capabilities. Opened from a folder, the device's own voice reads and the question panel says that it needs the online version.
- `texts.js`: interface texts for these parts in three languages.

## Languages, notes and motivation

- `school.js`: language switching, note names (C D E and Do Re Mi), badges, practice diary and music staff.
- `lang-ar.js`, `lang-fr.js`: the full course and interface in Arabic (right to left) and French. Interface text is keyed by the English sentence, so changing an English sentence means changing its key here too. `node test.mjs` reports anything missing.
- To add a language, copy `lang-fr.js`, translate it, and add it to `LANGS` in `school.js`.

## Sound, loops and pictures

- `sound-*.js`: single notes recorded from real instruments, as base64 mp3, trimmed, levelled and softened. `audio.js` picks the nearest note and shifts it.
  - Jazz guitar: archtop from [Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) by Karoryfer, CC0.
  - Bass guitar: [Black And Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses) by Karoryfer, CC0.
  - Double bass: [D. Smolken](https://github.com/smpldsnds/sfzinstruments-dsmolken-double-bass), CC0.
  - Oud: "Arabic Oud" by tarane468 on [Freesound](https://freesound.org/people/tarane468/), CC0.
  - Piano: [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), modified.
  - Nylon guitar: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) by N. Brosowsky, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), modified.
- `deck` in `app.js` is the practice deck every player uses: tempo, bar loop, speed trainer, click, keyboard keys.
- `img/`: generated photographs of invented musicians, cropped from a few pictures. They are not portraits of real people.

## Store version

- `store/android` and `store/ios` are the phone apps. The first level is free, and one purchase opens the rest. `store/MARKETING.md` has the posts and the plan.
- `store/build.mjs` makes a copy for your own website and the app stores: new name, fonts inside, icons, offline mode, privacy page. `store/STORE.md` explains the steps, `store/LISTING.md` has the store texts, and `store/shots.cjs` makes the store pictures.
- Away from claude.ai the question button is hidden, and My page shows a code to move progress to another phone (`code` and `uncode` in `app.js`).
