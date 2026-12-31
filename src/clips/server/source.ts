import { existsSync, readdirSync, readFileSync } from "node:fs";
import { isIP } from "node:net";
import path from "node:path";

import type { ProjectOptions, Source, Transcript } from "../types.ts";
import { cookiesFile, FFPROBE, MAX_SOURCE_SECONDS, YTDLP } from "./config.ts";
import { run, ToolError } from "./exec.ts";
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

interface Info {
  title?: string;
  uploader?: string;
  channel?: string;
  extractor_key?: string;
  webpage_url?: string;
  license?: string;
  language?: string;
  duration?: number;
  is_live?: boolean;
  heatmap?: { start_time: number; end_time: number; value: number }[];
  subtitles?: Record<string, unknown>;
  automatic_captions?: Record<string, unknown>;
}

function baseArgs(): string[] {
  const cookies = cookiesFile();
  return [
    "--ignore-config",
    "--no-playlist",
    "--no-warnings",
    "--js-runtimes",
    `node:${process.execPath}`,
    ...(cookies ? ["--cookies", cookies] : []),
  ];
}

/** yt-dlp's last ERROR line, in words that say what to do about it. */
export function explainFetchError(error: unknown): Error {
  if (!(error instanceof ToolError)) return error instanceof Error ? error : new Error(String(error));
  const line = error.stderr.split("\n").reverse().find((l) => l.startsWith("ERROR:"))?.slice(6).trim() ?? "";
  if (/not a bot|sign in to confirm|login required|cookies/i.test(line)) {
    return new Error("The site asks this server to sign in. Add your cookies in Settings, or upload the video file.");
  }
  if (/private|members-only|removed|unavailable|not available/i.test(line)) {
    return new Error("The site says this video is private, removed or blocked in the server's country.");
  }
  if (/unsupported url/i.test(line)) return new Error("No video was found at that link.");
  if (/unable to connect|proxy|resolve|timed out|tunnel/i.test(line)) {
    return new Error("The server could not reach that site.");
  }
  return new Error(line ? line.slice(0, 240) : error.message);
}

/** The caption track to read: written by a person first, in the video's own
    language, never a machine translation. */
export function chooseCaptions(info: Info): { lang: string; auto: boolean } | null {
  const manual = Object.keys(info.subtitles ?? {}).filter((k) => k !== "live_chat");
  const own = info.language?.split("-")[0];
  const match = (keys: string[]) => keys.find((k) => own && k.split("-")[0] === own);
  const written = match(manual) ?? (own ? undefined : manual[0]);
  if (written) return { lang: written, auto: false };
  const auto = Object.keys(info.automatic_captions ?? {});
  /* "-orig" marks the track that was heard; the bare codes are translations. */
  const heard = auto.find((k) => k.endsWith("-orig")) ?? match(auto);
  if (heard) return { lang: heard, auto: true };
  return manual[0] ? { lang: manual[0], auto: false } : null;
}

export interface Fetched {
  file: string;
  source: Source;
  replay: Info["heatmap"] | null;
  captions: Transcript | null;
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
  let info: Info;
  try {
    info = JSON.parse(
      await run(YTDLP, [...baseArgs(), "--dump-single-json", "--skip-download", "--", url], {
        signal,
        timeoutMs: 120_000,
      }),
    ) as Info;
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

  const track = chooseCaptions(info);
  /* Captions are fetched in a call of their own: a site that rate-limits them
     would otherwise fail the video with them. */
  const captions = track
    ? run(
        YTDLP,
        [
          ...baseArgs(),
          "--skip-download",
          track.auto ? "--write-auto-subs" : "--write-subs",
          "--sub-langs",
          track.lang,
          "--sub-format",
          "json3/vtt",
          "-o",
          path.join(dir, "captions"),
          "--",
          url,
        ],
        { signal, timeoutMs: 90_000 },
      )
        .then(() => readCaptions(dir, track.lang))
        .catch(() => null)
    : Promise.resolve(null);

  const height = options.maxHeight;
  const video = run(
    YTDLP,
    [
      ...baseArgs(),
      "--newline",
      "--progress",
      "--concurrent-fragments",
      "8",
      "--progress-template",
      "download:@@%(progress.downloaded_bytes)s/%(progress.total_bytes,progress.total_bytes_estimate)s",
      /* "Height" is the short side here, so a vertical source is not turned
         down for being 1920 tall. SDR first: HDR would need tone mapping. */
      "-f",
      "bv*[dynamic_range=SDR]+ba/bv*+ba/b",
      "-S",
      `res:${height},fps,vbr`,
      "--merge-output-format",
      "mp4/mkv",
      "-o",
      path.join(dir, "source.%(ext)s"),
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
  ).catch((error: unknown) => {
    throw signal.aborted ? error : explainFetchError(error);
  });

  const [text] = await Promise.all([captions, video]);
  const name = readdirSync(dir).find((f) => /^source\.(mp4|mkv|webm|mov|m4v|ts|flv)$/.test(f));
  if (!name) throw new Error("The site returned no video file.");
  const file = path.join(dir, name);
  const probed = await probe(file, signal);
  return {
    file,
    source: { kind: "link", ...about, ...probed },
    replay: info.heatmap?.length ? info.heatmap : null,
    captions: text,
  };
}

function readCaptions(dir: string, language: string): Transcript | null {
  const name = readdirSync(dir).find((f) => /^captions\..*\.(json3|vtt)$/.test(f));
  if (!name || !existsSync(path.join(dir, name))) return null;
  const body = readFileSync(path.join(dir, name), "utf8");
  const parsed = name.endsWith("json3") ? parseJson3(body) : parseVtt(body);
  if (parsed.words.length === 0) return null;
  return { ...parsed, language: language.replace(/-orig$/, ""), source: "captions" };
}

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
      await run(FFPROBE, ["-v", "error", "-of", "json", "-show_streams", "-show_format", file], { signal }),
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
