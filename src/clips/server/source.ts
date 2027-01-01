import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

import type { ProjectOptions, Source, Transcript } from "../types.ts";
import { cookiesFile, DECODE, FFMPEG, FFPROBE, LEAN, MAX_SOURCE_SECONDS, secret, WHOLE_LIMIT, YTDLP } from "./config.ts";
import { run, ToolError } from "./exec.ts";
import { freeBytes, makeRoom } from "./store.ts";
import { ALIGN_RATE, findOffset } from "../engine/align.ts";
import { parseJson3, parseVtt } from "./subtitles.ts";

/** Checks a pasted link. Addresses inside the server's own network are refused,
    so a link cannot be used to read something only the server can reach. */
export function parseLink(raw: string): URL {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new Error("That is not a link. Paste the full address of a video.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (url.username || url.password) throw new Error("Remove the login from the link.");
  if (!host.includes(".") || isIP(host) !== 0 || /\.(local|internal|localhost|lan|home|arpa)$/.test(host)) {
    throw new Error("Paste a public link, such as one from YouTube, Twitch, TikTok or Facebook.");
  }
  return url;
}

const INSIDE = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const) {
  INSIDE.addSubnet(net, bits, "ipv4");
}
for (const [net, bits] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96]] as const) {
  INSIDE.addSubnet(net, bits, "ipv6");
}

export function isInside(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  const plain = mapped ?? address;
  return INSIDE.check(plain, isIP(plain) === 6 ? "ipv6" : "ipv4");
}

/** A public-looking name can still point into the server's own network. */
async function checkWhereItLeads(url: string): Promise<void> {
  const found = await lookup(new URL(url).hostname, { all: true }).catch(() => []);
  /* No answer is left to yt-dlp: behind a proxy, names are not looked up here. */
  if (found.some(({ address }) => isInside(address))) throw new Error("That link leads inside the server's own network.");
}

interface Info {
  title?: string;
  uploader?: string;
  channel?: string;
  extractor_key?: string;
  webpage_url?: string;
  license?: string;
  id?: string;
  language?: string;
  formats?: { language?: string | null; language_preference?: number | null; acodec?: string }[];
  duration?: number;
  is_live?: boolean;
  heatmap?: { start_time: number; end_time: number; value: number }[];
  subtitles?: Record<string, unknown>;
  automatic_captions?: Record<string, unknown>;
  filesize_approx?: number;
  filesize?: number;
  width?: number;
  height?: number;
  entries?: Info[];
}

function baseArgs(): string[] {
  const cookies = cookiesFile();
  return [
    "--ignore-config",
    "--no-playlist",
    /* A post can hold several videos; the first is the one linked to. */
    "--playlist-items",
    "1",
    "--no-warnings",
    "--js-runtimes",
    `node:${process.execPath}`,
    ...(cookies ? ["--cookies", cookies] : []),
  ];
}

/** What to fetch. "res" is the short side, so a vertical source is not turned
    down for being 1920 tall. SDR first: HDR would need tone mapping. Within one
    size yt-dlp's own order stands, which takes the newer, smaller codecs. */
function formatArgs(height: number): string[] {
  /* A small server cannot decode 4K or 60 frames a second in useful time. */
  const sort = LEAN ? `lang,res:${Math.min(height, 1080)},fps:30` : `lang,res:${height},fps`;
  return ["-f", "bv*[dynamic_range=SDR]+ba/bv*+ba/b", "-S", sort];
}

/* Moments are found on a picture 96 pixels wide, so the smallest version does.
   Language goes first, or the smallest sound could be a dubbed one. */
const PREVIEW = ["-f", "bv*+ba/b", "-S", "lang,res:240,+br"];

/* Sites turn a server away at random and let it in a moment later, or in
   another form. The second route asks for the
   stream version instead of the single file. */
const STREAMS = "b[protocol^=m3u8]/bv*[protocol^=m3u8]+ba[protocol^=m3u8]";
/* For a piece from the middle, only streams with picture and sound together:
   cut out separately, the two start at different moments and nothing in the
   file tells how far apart. */
const JOINED_STREAM = "b[protocol^=m3u8][height>=720]";

/** True when asking again cannot help: the answer is about the video itself. */
function isFinal(error: unknown): boolean {
  return (
    !(error instanceof ToolError) ||
    /* Asking again right after a bot check only makes it last longer. */
    /not a bot|sign in to confirm|private|members-only|removed|unsupported url|does not exist|no space left|not installed|copyright/i.test(
      error.stderr + error.message,
    )
  );
}

/** Tries each route in turn. If none works it reports the first failure that says
    something about the video, rather than about a format it lacks. */
export async function firstThatWorks<T>(routes: readonly (() => Promise<T>)[], signal: AbortSignal, pauseMs = 1500): Promise<T> {
  let first: unknown;
  for (const [i, route] of routes.entries()) {
    try {
      return await route();
    } catch (error) {
      if (signal.aborted) throw error;
      if (error instanceof ToolError) console.info(`[clips] route ${i + 1}: ${error.stderr.trim().split("\n").at(-1)?.slice(0, 300) || error.message}`);
      if (!first || (error instanceof ToolError && /requested format/i.test((first as ToolError).stderr ?? ""))) first = error;
      if (isFinal(error)) break;
      if (i < routes.length - 1) await new Promise((resolve) => setTimeout(resolve, pauseMs * (i + 1)));
    }
  }
  throw first;
}

export const DISK_FULL = "The server's disk is full. Download the clips you want to keep, then free up space.";

/** The site would not serve this server just now. Worth asking again later. */
export class RefusedError extends Error {}

/** yt-dlp's last ERROR line, in words that say what to do about it. */
export function explainFetchError(error: unknown): Error {
  if (!(error instanceof ToolError)) return error instanceof Error ? error : new Error(String(error));
  const line = error.stderr.split("\n").reverse().find((l) => l.startsWith("ERROR:"))?.slice(6).trim() ?? "";
  if (/not a bot|sign in to confirm|login required|cookies/i.test(line)) {
    return new Error("The site thinks this server is a robot and refuses downloads for now. Wait a few hours and try again, or upload the video file.");
  }
  if (/HTTP Error (403|429|5\d\d)|forbidden|too many requests|ffmpeg exited|connection (reset|aborted|broken)|incomplete|bad piece|only \d+ seconds/i.test(line)) {
    return new RefusedError("The site kept turning this server away. Wait a few minutes and press Try again, or add cookies in Settings.");
  }
  if (/private|members-only|removed|unavailable|not available/i.test(line)) {
    return new Error("The site says this video is private, removed or blocked in the server's country.");
  }
  if (/no space left/i.test(error.stderr)) return new Error(DISK_FULL);
  if (/unsupported url/i.test(line)) return new Error("No video was found at that link.");
  if (/unable to connect|proxy|resolve|timed out|tunnel/i.test(line)) {
    return new Error("The server could not reach that site.");
  }
  return new Error(line ? line.slice(0, 240) : error.message);
}

/** The language really spoken. Sites now add dubbed sound in many languages, and
    each dub brings captions marked as original. */
export function spokenLanguage(info: Info): string | undefined {
  const original = info.formats?.find((f) => f.language && (f.language_preference ?? -1) >= 10)?.language;
  return (original ?? info.language ?? unifiedTrack(info))?.split("-")[0];
}

/** YouTube marks the captions of a dub "timing-optimized" and those of the
    original "unified". */
function unifiedTrack(info: Info): string | undefined {
  const marked = Object.entries(info.automatic_captions ?? {}).filter(
    ([key, tracks]) =>
      key.endsWith("-orig") &&
      Array.isArray(tracks) &&
      tracks.some((t: { url?: string }) => t.url?.includes("variant=unified")),
  );
  return marked.length === 1 ? marked[0]![0].replace(/-orig$/, "") : undefined;
}

/** With dubs about, the site's translations are made from the dubs: other words
    at other times than the speech in the clip. */
function isDubbed(info: Info): boolean {
  return Object.keys(info.automatic_captions ?? {}).filter((k) => k.endsWith("-orig")).length > 1;
}

/** The caption track to read: written by a person first, in the video's own
    language, never a machine translation. */
export function chooseCaptions(info: Info): { lang: string; auto: boolean } | null {
  const manual = Object.keys(info.subtitles ?? {}).filter((k) => k !== "live_chat");
  const own = spokenLanguage(info);
  const match = (keys: string[]) => keys.find((k) => own && k.split("-")[0] === own);
  const written = match(manual) ?? (own ? undefined : manual[0]);
  if (written) return { lang: written, auto: false };
  const auto = Object.keys(info.automatic_captions ?? {});
  /* "-orig" marks the track that was heard; the bare codes are translations. */
  const marked = auto.filter((k) => k.endsWith("-orig"));
  /* With dubs about and no word on which is the original, English is the safer
     guess than whichever happens to be listed first. */
  const heard = match(marked) ?? (own ? match(auto) : undefined) ?? (marked.length > 1 ? marked.find((k) => k.startsWith("en")) : undefined) ?? marked[0];
  if (heard) return { lang: heard, auto: true };
  return manual[0] ? { lang: manual[0], auto: false } : null;
}

export interface Fetched {
  file: string;
  source: Source;
  replay: Info["heatmap"] | null;
  captions: Transcript | null;
  avoid: { start: number; end: number }[];
  /** The site's own translation into the language asked for. */
  translated: Transcript | null;
}

/** The site's caption track for a language typed in words: "Egyptian Arabic"
    finds "ar". Null where the site does not know the language. */
export function translatedTrack(info: Info, wanted: string): { lang: string; auto: boolean } | null {
  const ask = wanted.trim().toLowerCase();
  if (!ask) return null;
  const names = new Intl.DisplayNames(["en"], { type: "language" });
  const find = (keys: string[]) => {
    let best: { lang: string; length: number } | null = null;
    for (const lang of keys) {
      if (lang === "live_chat" || lang.endsWith("-orig")) continue;
      let name = "";
      try {
        name = names.of(lang)?.toLowerCase() ?? "";
      } catch {
        continue;
      }
      const own = new Intl.DisplayNames([lang], { type: "language" }).of(lang)?.toLowerCase() ?? "";
      const hit = lang.toLowerCase() === ask || [name, own].some((n) => n.length > 2 && ` ${ask} `.includes(` ${n} `));
      if (hit && (!best || name.length > best.length)) best = { lang, length: name.length };
    }
    return best?.lang ?? null;
  };
  const manual = find(Object.keys(info.subtitles ?? {}));
  if (manual) return { lang: manual, auto: false };
  const auto = isDubbed(info) ? null : find(Object.keys(info.automatic_captions ?? {}));
  return auto ? { lang: auto, auto: true } : null;
}

/** Adverts, intros and outros that viewers marked in a YouTube video, from
    SponsorBlock. Only the first characters of a hash are sent, so the service
    does not learn which video was asked about. */
async function knownAdverts(info: Info, signal: AbortSignal): Promise<{ start: number; end: number }[]> {
  if (!/^youtube/i.test(info.extractor_key ?? "") || !info.id) return [];
  const hash = createHash("sha256").update(info.id).digest("hex").slice(0, 4);
  const categories = JSON.stringify(["sponsor", "selfpromo", "interaction", "intro", "outro"]);
  try {
    const response = await fetch(`https://sponsor.ajay.app/api/skipSegments/${hash}?categories=${encodeURIComponent(categories)}`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    });
    if (!response.ok) return [];
    const found = (await response.json()) as { videoID: string; segments: { segment: [number, number] }[] }[];
    return (found.find((v) => v.videoID === info.id)?.segments ?? []).map(({ segment: [start, end] }) => ({ start, end }));
  } catch {
    return [];
  }
}

export async function fetchLink(
  link: string,
  dir: string,
  options: ProjectOptions,
  signal: AbortSignal,
  onInfo: (partial: Partial<Source>) => void,
  onProgress: (fraction: number) => void,
): Promise<Fetched> {
  const url = parseLink(link).toString();
  await checkWhereItLeads(url);
  let info: Info;
  try {
    const ask = () =>
      run(YTDLP, [...baseArgs(), ...formatArgs(options.maxHeight), "--dump-single-json", "--skip-download", "--", url], {
        signal,
        timeoutMs: 120_000,
      });
    info = JSON.parse(await firstThatWorks([ask, ask], signal)) as Info;
    if (info.entries) {
      const first = info.entries.find(Boolean);
      if (!first) throw new Error("No video was found at that link.");
      info = first;
    }
  } catch (error) {
    if (signal.aborted) throw error;
    throw explainFetchError(error);
  }
  if (info.is_live) throw new Error("This stream is still live. Come back when it has ended.");
  if ((info.duration ?? 0) > MAX_SOURCE_SECONDS) {
    throw new Error(`Videos can be up to ${MAX_SOURCE_SECONDS / 3600} hours long.`);
  }
  const about = {
    title: info.title || "Untitled video",
    author: info.channel || info.uploader || null,
    platform: (info.extractor_key || "Web").replace(/(Tab|Vod|Clips|Reel|Videos)$/i, ""),
    license: info.license || null,
    url: info.webpage_url || url,
    duration: info.duration ?? 0,
  };
  onInfo(about);

  /* Sites that state no size get a guess from the length: about 5 Mbit/s. */
  const size = info.filesize_approx ?? info.filesize ?? about.duration * 0.6e6;
  const room = makeRoom(dir, size * 1.15 + 150e6);
  const preview = about.duration > 0 && (size > WHOLE_LIMIT || room < size * 1.15 + 150e6);
  if (room < 60e6) throw new Error(DISK_FULL);

  const track = chooseCaptions(info);
  /* Captions are fetched in a call of their own: a site that rate-limits them
     would otherwise fail the video with them. */
  const getTrack = (wanted: { lang: string; auto: boolean } | null, name: string) =>
    wanted
      ? run(
          YTDLP,
          [
            ...baseArgs(),
            "--skip-download",
            wanted.auto ? "--write-auto-subs" : "--write-subs",
            "--sub-langs",
            wanted.lang,
            "--sub-format",
            "json3/vtt",
            "-o",
            path.join(dir, name),
            "--",
            url,
          ],
          { signal, timeoutMs: 90_000 },
        )
          .then(() => readCaptions(dir, name, wanted.lang))
          .catch(() => null)
      : Promise.resolve(null);
  const captions = getTrack(track, "captions");
  /* Claude translates better and knows more dialects, so the site's own
     translation is only fetched where there is no Claude. */
  const translated = secret("anthropicApiKey") ? Promise.resolve(null) : getTrack(translatedTrack(info, options.subtitles ?? ""), "translated");

  /* Picture and sound arrive as two files and are joined into a third. Only
     the joined one goes on the data disk, which is often the small one. */
  const parts = mkdtempSync(path.join(process.env.CLIPS_TEMP_DIR || tmpdir(), "clips-"));
  const [, plain, , sort] = preview ? PREVIEW : formatArgs(options.maxHeight);
  const download = (format: string) => () => {
    for (const left of readdirSync(parts)) rmSync(path.join(parts, left), { recursive: true, force: true });
    return run(
    YTDLP,
    [
      ...baseArgs(),
      "--newline",
      "--progress",
      "--concurrent-fragments",
      "8",
      "--progress-template",
      "download:@@%(progress.downloaded_bytes)s/%(progress.total_bytes,progress.total_bytes_estimate)s",
      "-f",
      format,
      "-S",
      sort!,
      "--merge-output-format",
      "mp4/mkv",
      "-P",
      `home:${dir}`,
      "-P",
      `temp:${parts}`,
      "-o",
      "source.%(ext)s",
      "--",
      url,
    ],
    {
      signal,
      onLine: (line) => {
        const match = /^@@(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)/.exec(line);
        if (match) onProgress(Math.min(1, Number(match[1]) / Number(match[2])));
      },
    },
    );
  };
  const video = firstThatWorks(
    [download(plain!), download(`${STREAMS}/${plain}`)],
    signal,
  )
    .catch((error: unknown) => {
      if (signal.aborted) throw error;
      /* The join reports a full disk only as "Conversion failed". */
      if (Math.min(freeBytes(dir), freeBytes(parts)) < 20e6) throw new Error(DISK_FULL);
      throw explainFetchError(error);
    })
    .finally(() => rmSync(parts, { recursive: true, force: true }));

  const [text, avoid, other] = await Promise.all([captions, knownAdverts(info, signal), translated, video]);
  const name = readdirSync(dir).find((f) => /^source\.(mp4|mkv|webm|mov|m4v|ts|flv)$/.test(f));
  if (!name) throw new Error("The site returned no video file.");
  const file = path.join(dir, name);
  const probed = await probe(file, signal);
  return {
    file,
    source: {
      kind: "link",
      ...about,
      ...probed,
      ...(preview ? { preview, width: info.width ?? probed.width, height: info.height ?? probed.height } : {}),
    },
    replay: info.heatmap?.length ? info.heatmap : null,
    captions: text,
    avoid,
    translated: other,
  };
}

/** Sound from `start`, counted on the file's own clock. A piece often begins with
    picture alone, and ffmpeg would otherwise close that gap and make every
    second after it look earlier than it is. */
export async function samples(file: string, start: number, length: number, signal: AbortSignal): Promise<Int16Array> {
  const chunks: Buffer[] = [];
  await run(
    FFMPEG,
    ["-v", "error", ...DECODE, "-ss", String(Math.max(0, start)), "-t", String(length), "-i", file, "-map", "0:a:0", "-af", "aresample=async=1:first_pts=0", "-ac", "1", "-ar", String(ALIGN_RATE), "-f", "s16le", "pipe:1"],
    { signal, onData: (chunk) => chunks.push(chunk) },
  );
  const all = Buffer.concat(chunks);
  return new Int16Array(all.buffer.slice(all.byteOffset, all.byteOffset + (all.length & ~1)));
}

const LEAD = 8;
const TAIL = 2;

export interface Section {
  file: string;
  /** Where the clip's first second sits in the file. */
  seek: number;
  picture: Pick<Source, "width" | "height" | "hasAudio">;
}

/** Fetches only the seconds one clip needs, in full quality. */
export async function fetchSection(
  url: string,
  into: string,
  clip: { start: number; end: number },
  height: number,
  reference: string | null,
  signal: AbortSignal,
): Promise<Section> {
  const from = Math.max(0, clip.start - LEAD);
  const to = clip.end + TAIL;
  const [, , , sort] = formatArgs(height);
  const fetchAs = (format: string, timeoutMs: number) => async () => {
    for (const left of readdirSync(into)) rmSync(path.join(into, left), { recursive: true, force: true });
    const got = await run(
      YTDLP,
      [
        ...baseArgs(),
        "-f",
        format,
        "-S",
        sort!,
        "--download-sections",
        `*${from.toFixed(2)}-${to.toFixed(2)}`,
        "--merge-output-format",
        "mp4/mkv",
        "--print",
        "after_move:%(format_id)s %(protocol)s %(vcodec)s %(acodec)s %(resolution)s",
        "-P",
        into,
        "-o",
        "section.%(ext)s",
        "--",
        parseLink(url).toString(),
      ],
      { signal, timeoutMs },
    );
    /* A piece can arrive with sound and no picture, or cut short. That is this
       route failing, so the next one gets its turn. */
    const name = readdirSync(into).find((f) => /^section\.(mp4|mkv|webm|mov|m4v|ts|flv)$/.test(f));
    if (!name) throw new ToolError("no file", `ERROR: the site returned nothing for this moment (${got.trim()})`);
    const file = path.join(into, name);
    const picture = await probe(file, signal).catch((error: unknown) => {
      signal.throwIfAborted();
      throw new ToolError("bad piece", `ERROR: the piece could not be read (${got.trim()}): ${error instanceof Error ? error.message : ""}`);
    });
    if (picture.duration < (clip.end - clip.start) * 0.9) {
      throw new ToolError("short piece", `ERROR: only ${Math.round(picture.duration)} seconds of this moment arrived (${got.trim()})`);
    }
    console.info(`[clips] piece: ${got.trim()}`);
    return { file, picture };
  };
  const whole = formatArgs(height)[1]!;
  let piece: Awaited<ReturnType<ReturnType<typeof fetchAs>>>;
  try {
    /* A stream made of short pieces is read at full speed. One long file is
       slowed to about playing speed by YouTube when read from the middle. */
    piece = await firstThatWorks(
      [
        fetchAs(JOINED_STREAM, 150_000),
        fetchAs(whole, 8 * 60_000),
        fetchAs(whole, 8 * 60_000),
      ],
      signal,
    );
  } catch (error) {
    throw signal.aborted ? error : explainFetchError(error);
  }
  const { file, picture } = piece;

  /* The asked end is kept to, so counting back from it is right to within a
     fraction of a second; the sound then settles it exactly. */
  const length = clip.end - clip.start;
  let seek = Math.max(0, Math.min(picture.duration - length, clip.start < LEAD ? clip.start : picture.duration - TAIL - length));
  if (reference && picture.hasAudio) {
    const hay = await samples(file, 0, picture.duration, signal);
    const span = Math.min(6, length);
    for (const into of [0, (length - span) / 2, length - span]) {
      const { at, score } = findOffset(hay, await samples(reference, clip.start + into, span, signal));
      const found = at / ALIGN_RATE - into;
      if (score > 0.6 && found >= -0.05) {
        seek = Math.max(0, found);
        break;
      }
    }
  }
  return { file, seek, picture };
}

function readCaptions(dir: string, stem: string, language: string): Transcript | null {
  const name = readdirSync(dir).find((f) => f.startsWith(`${stem}.`) && /\.(json3|vtt)$/.test(f));
  if (!name || !existsSync(path.join(dir, name))) return null;
  const body = readFileSync(path.join(dir, name), "utf8");
  const parsed = name.endsWith("json3") ? parseJson3(body) : parseVtt(body);
  if (parsed.words.length === 0) return null;
  return { ...parsed, language: language.replace(/-orig$/, ""), source: "captions" };
}

/* Real video containers only. A text file named .mp4 can be a playlist that
   sends ffmpeg off to read other files. */
const REAL_VIDEO = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpegts,mpeg,flv,live_flv,asf,ogg";

export async function probe(
  file: string,
  signal?: AbortSignal,
): Promise<Pick<Source, "duration" | "width" | "height" | "hasAudio">> {
  let data: {
    streams?: {
      codec_type?: string;
      width?: number;
      height?: number;
      disposition?: { attached_pic?: number };
      side_data_list?: { rotation?: number }[];
    }[];
    format?: { duration?: string };
  };
  try {
    data = JSON.parse(
      await run(FFPROBE, ["-v", "error", "-format_whitelist", REAL_VIDEO, "-of", "json", "-show_streams", "-show_format", file], { signal }),
    );
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error instanceof ToolError && /not installed/.test(error.message)) throw error;
    throw new Error("This file is not a video that can be read.");
  }
  const video = data.streams?.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  const duration = Number(data.format?.duration ?? 0);
  if (!video?.width || !video.height || !(duration > 0)) {
    throw new Error("This file has no picture to cut. Use a video file.");
  }
  if (duration > MAX_SOURCE_SECONDS) {
    throw new Error(`Videos can be up to ${MAX_SOURCE_SECONDS / 3600} hours long.`);
  }
  /* Phones store a sideways picture and a note to turn it. ffmpeg turns it
     before any filter runs, so the turned size is the one that matters. */
  const turned = Math.abs(video.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0) % 180 === 90;
  return {
    duration,
    width: turned ? video.height : video.width,
    height: turned ? video.width : video.height,
    hasAudio: Boolean(data.streams?.some((s) => s.codec_type === "audio")),
  };
}
