# OpenHiggsfield AI — Open-Source Alternative to Higgsfield AI

> **The free, open-source alternative to Higgsfield AI.** Generate images and
> videos with 38 models from one prompt bar — no closed ecosystem, no studio
> subscription.

## 🌐 Try it Online — No Install Required

**Hosted version:** [openhiggsfield.ai](https://openhiggsfield.ai)

Image and Video in one studio, in the browser — no Node.js, no setup. Add your
platform key (`id:secret`) to start generating. The studio itself is free.

---

**Why OpenHiggsfield AI instead of Higgsfield AI?**

- **Free & open-source** — no studio subscription, no vendor lock-in
- **Self-hosted** — clone it, run it, change it
- **Your key** — generate with your own platform key
- **38 models** — 8 image, 30 video, one catalog, one composer

---

Next.js 16 App Router on Vercel · React 19 · plain CSS · Zustand · pnpm

---

## Features

### Generate

- **One composer for Image and Video.** A single prompt bar drives both; the
  model you pick decides image or video. `⌘/Ctrl + Enter` submits.
- **38 models in the catalog** — 8 image, 30 video: Soul 2, Soul Cinema, Seedance
  2.5 (Edit / Extend), Seedance 2.0 (Fast / Mini), Kling 3 (Turbo / Std / Pro / 4K / Motion), Wan, Flux,
  Ideogram, Recraft, LTX, MiniMax, PixVerse, Grok, Qwen and more. Searchable
  picker.
- **Per-model settings.** Aspect ratio, resolution, duration, output format,
  audio, batch size, prompt enhancement — each model declares its own allow-list
  and the studio renders exactly that. No parallel hardcoded list.
- **Media inputs by role.** Start frame, end frame, references, video and audio,
  each with the per-role cap the model declares. Files upload to Vercel Blob and
  become public URLs the generate request can carry.
- **Asset picker.** Attach from your uploads library or from any finished run in
  history — two tabs over one library, filtered to the role's kind.
- **Batch.** Up to 4 results per press. Models with a native count setting use it;
  the rest are submitted once per result, each clearing its own tile.
- **Live run lifecycle.** Skeletons open in the grid on submit, the request is
  polled every 4s until a terminal status (10-minute deadline), and each finished
  result blooms into place on its own clock.

### Gallery

- **Four scopes** — Image, Video, Assets (every finished run) and Favorites —
  as an arrow-key-navigable tab rail.
- **Masonry grid** of real runs at their true aspect ratio, newest first, with a
  gradient placeholder while media loads.
- **Per-tile actions**: reuse, favorite, delete, select.
- **Reuse restores model, settings and prompt**, so the same run can be
  re-rendered, not just re-typed.
- **Viewer.** Full-size media with prompt (copy in one click), model, resolved
  settings, timestamp, download, favorite and Recreate.
- **Selection mode.** Click a tile's checkbox to enter; shift-click extends a
  range. Bulk download (sequential, with progress and a report of any files the
  CDN refused), bulk favorite/unfavorite, bulk delete. `Esc` exits.
- **Undo.** Deletion is reversible for 6 seconds via a bar with a draining
  hairline, in the strip the composer already reserves.
- **Empty states** that hand you a starter prompt instead of a blank grid.

### Clips (`/clips`)

- **Any source.** Paste links from YouTube, Twitch, TikTok, Facebook or any site
  [yt-dlp](https://github.com/yt-dlp/yt-dlp) reads, or drop in a file.
- **Any length, small disk.** A long video is not downloaded whole: a tiny preview
  finds the moments, then only those seconds are fetched in full quality. Up to
  12 hours.
- **Finds the moments.** Sudden volume, movement, laughter, fast talking and
  YouTube's own "most replayed" curve. With a Claude key, Claude also reads the
  transcript and picks moments that make sense on their own.
- **Any language, dialect or country.** Titles, descriptions and hashtags come in
  the way the people in the video speak, or in any dialect you name.
- **Subtitles in another language.** Name any language or dialect, from Arabic to
  Jamaican Patois, and every clip is captioned in it. Claude translates; without a
  Claude key, YouTube's own translations are used where they exist.
- **Caption editor.** Change the words, timing, font, size, colours, position and
  words per line on a live preview, at any time.
- **Cut to publish.** 1080×1920, subject-following crop, burned word-by-word
  captions in any script, sound at −14 LUFS.
- **Enhance voice.** One click takes out noise and lifts the voice: ElevenLabs
  voice isolation with a key, a built-in cleaner without one.
- **Publishing.** YouTube upload, Instagram reel, Facebook Page reel, TikTok inbox
  draft. Twitch is a source only; its API takes no uploads.
- **Calendar.** Plan up to twelve posts a day for up to three months. Clips from
  different videos take turns, and go out by themselves while the server runs.
- **Run it from Claude.** Settings makes a private address to add to Claude as a
  custom connector (MCP). Claude can then take a link, read the transcript, make
  and caption clips, and plan the posts.
- **On your own Windows computer, free.** Download the ZIP, extract it and
  double-click `1 Start Clip Studio`. It installs into `%LOCALAPPDATA%\ClipStudio`
  without administrator rights, answers only to that computer, and keeps videos
  and logins there. File 2 connects the Claude desktop app, file 3 starts the
  studio with Windows.
- **History.** Freeing space drops video files only; any clip can be brought back.
- **Rights.** Publishing stays locked until you say the video is yours, permitted
  or Creative Commons (checked against the site). Re-encoding or cropping does not
  change who owns a video, and this studio does not try to hide it from copyright
  checks.

### State and errors

- **History persists** in IndexedDB in this browser (60 records). Favorites are
  a deliberate keep and never age out of the cap. Result URLs belong to the
  generation platform, so old history can outlive its CDN lifetime and show gaps.
- **Failed, NSFW and canceled runs** are recorded as failed tiles carrying the
  reason and a retry that restores the prompt and model.
- **Your own platform key.** Entered in a modal, stored by a server action in an
  httpOnly cookie. A missing key opens the modal — it never fails silently. The
  topbar lamp states whether a key is held and whether a run is in flight.

---

## Architecture

Each generate is one object: `{ model, prompt, media, settings }`.

- **The UI builds that object** and hands it to a server action. The action
  resolves it against the catalog and maps it to the generation API's own
  fields (`image_urls`, `aspect_ratio`, …).
- **Server actions are the only caller.** The browser never talks to the
  generation API. Submit is `POST /{model}`; status is
  `GET /requests/{id}/status`. Auth is `Authorization: Key <api_key>`.
- **The catalog is the source of truth** (`src/generation/catalog/`). A new entry
  appears in the picker, brings its own settings rail and media roles, and needs
  no studio changes.
- **Five small Zustand stores** — shared image/video prompt, shared image/video
  media, `settings[modelId]`, and a tiny `active` store. No store per model.
- **Uploads** go client-direct to Vercel Blob through `/api/blob`, which issues
  scoped tokens. `blob:` URLs are preview-only.

---

## Getting started

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

Open the studio, press **Add key**, and paste your platform key as `id:secret`.

### Environment

```bash
HF_API_BASE_URL=                      # generation API origin, server only
OPEN_HIGGSFIELD_READ_WRITE_TOKEN=     # Vercel Blob read-write token
```

### Clip studio

On your own computer, with [ffmpeg](https://ffmpeg.org/download.html) and
[yt-dlp](https://github.com/yt-dlp/yt-dlp/wiki/Installation) installed:

```bash
pnpm clips          # http://localhost:3000/clips, reachable from this computer only
```

On a server, use the `Dockerfile`. It needs a disk at `/data` and a password:

```bash
docker build -t clips .
docker run -p 3000:3000 -e CLIPS_PASSWORD=choose-one -v clips:/data clips
```

More processors mean more clips cut at once. The clip studio needs a long-running
server with a disk, so it stays closed on serverless hosts such as Vercel; the rest
of the studio runs there as before. Keys for Claude, ElevenLabs and the publishing
platforms go in Settings inside `/clips`, or in the environment (`.env.example`).

### Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server on port 3000 |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm clips` | Dev server with the clip studio open, this computer only |
| `pnpm test` | Tests of the clip studio |
| `pnpm typecheck` | Type-check |
| `pnpm brand` | Rebuild the icons and OG card in `public/` |

---

## Layout

```
src/
  app/          /  is the full-viewport studio
                /clips is the clip studio, /api/clips its server
                /api/blob issues upload tokens
                base.css owns the document canvas
  generation/   generate requests, server actions, API mapping, catalog, stores
  clips/        engine/ picks, frames and captions (pure functions)
                server/ fetches, listens, renders and publishes
                ui/ the page
  openhiggsfield/
                the studio surface: composer, gallery, viewer, model picker,
                settings, asset picker, selection bar — and openhiggsfield.css
```

---

## Design principles

Dark studio ground, a single lime accent `#d1fe17`, Inter throughout. The chrome
stays neutral so the generated work is the only color on the surface.

1. **The tool disappears into the task** — expression never obscures state or
   affordance.
2. **Accent is state, not decoration** — selection, primary action, liveness only.
3. **Data is data** — settings, counts and durations read in tabular numerals.
   One typeface throughout; no monospace anywhere.
4. **Motion conveys state** — the generation lifecycle, the arrival of a run.
   Nothing loops decoratively.
5. **Every control ships all its states** — hover, focus, active, disabled,
   loading, error, empty.
6. **The catalog is the source of truth** — the studio renders what the model
   declares, never a parallel hardcoded list.

Built for people who work in long sessions, iterating on prompts, inputs and
settings.
