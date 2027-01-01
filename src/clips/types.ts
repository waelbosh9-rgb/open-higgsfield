/* Shared by the engine, the routes and the UI. Types and plain constants only,
   so importing it from a client component pulls in nothing from the server. */

export const ASPECTS = ["9:16", "1:1", "16:9"] as const;
export type Aspect = (typeof ASPECTS)[number];

export const REFRAMES = ["follow", "fit"] as const;
export type Reframe = (typeof REFRAMES)[number];

export const CAPTION_STYLES = ["pop", "clean", "off"] as const;
export type CaptionStyle = (typeof CAPTION_STYLES)[number];

/** Why this person may republish the source. "unsure" keeps publishing locked. */
export const RIGHTS = ["mine", "licensed", "cc", "unsure"] as const;
export type Rights = (typeof RIGHTS)[number];

export const PLATFORMS = ["youtube", "instagram", "tiktok", "facebook"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PRIVACY = ["private", "unlisted", "public"] as const;
export type Privacy = (typeof PRIVACY)[number];

export interface Word {
  text: string;
  start: number;
  end: number;
}

/** Something heard that is not speech: laughter, applause, cheering. */
export interface SoundEvent {
  label: string;
  start: number;
  end: number;
}

export interface Transcript {
  language: string | null;
  words: Word[];
  events: SoundEvent[];
  source: "elevenlabs" | "captions";
}

/** One value per `step` seconds, each normalised to 0..1. */
export interface Signals {
  step: number;
  energy: number[];
  motion: number[];
  /** YouTube's "most replayed" curve; null where the platform has none. */
  replay: number[] | null;
  cuts: number[];
}

export interface ProjectOptions {
  aspect: Aspect;
  reframe: Reframe;
  captions: CaptionStyle;
  /** Burn the hook line over the first seconds. */
  hook: boolean;
  count: number;
  minSeconds: number;
  maxSeconds: number;
  /** Tallest source to fetch. */
  maxHeight: 1080 | 2160;
  /** Free text, so any dialect can be named: "Moroccan Darija", "español de
      México". "auto" keeps the way the people in the video speak. */
  language: string;
  /** Language or dialect to put the captions in; empty keeps what is said. */
  subtitles: string;
  /** Country or audience the post is written for; empty follows the video. */
  audience: string;
  /** Clean and lift the voice while cutting. */
  enhance: boolean;
  rights: Rights;
  /** Only listen; someone else, such as Claude in a chat, picks the moments. */
  listenOnly?: boolean;
}

export const DEFAULT_OPTIONS: ProjectOptions = {
  aspect: "9:16",
  reframe: "follow",
  captions: "pop",
  hook: true,
  count: 5,
  minSeconds: 15,
  maxSeconds: 60,
  maxHeight: 1080,
  language: "auto",
  subtitles: "",
  audience: "",
  enhance: true,
  rights: "unsure",
};

export interface Source {
  kind: "link" | "file";
  url: string | null;
  title: string;
  author: string | null;
  platform: string;
  license: string | null;
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  /** Only a small preview was fetched; each clip's seconds come in full
      quality when it is cut. */
  preview?: boolean;
}

export type ClipStatus = "queued" | "rendering" | "ready" | "failed";

export const CAPTION_FONTS = ["Noto Sans", "Montserrat", "Bebas Neue", "Noto Serif"] as const;
export type CaptionFont = (typeof CAPTION_FONTS)[number];
export const CAPTION_BACKS = ["outline", "box", "none"] as const;
export type CaptionBack = (typeof CAPTION_BACKS)[number];

/** Everything about how captions look. Colours are #rrggbb. */
export interface CaptionLook {
  font: CaptionFont;
  /** Per cent of the standard size. */
  size: number;
  color: string;
  /** Colour of the word being said; the same as `color` for none. */
  highlight: string;
  back: CaptionBack;
  backColor: string;
  /** Where the text stands, in per cent from the top of the picture. */
  position: number;
  /** Most words shown at once. */
  words: number;
  upper: boolean;
}

/** A line on screen, in seconds of the source video. */
export interface Phrase {
  start: number;
  end: number;
  words: Word[];
}

/** Captions changed by hand. Outside from..to the transcript still counts, so
    making the clip longer does not leave the new part silent. */
export interface EditedCaptions {
  from: number;
  to: number;
  lines: Phrase[];
}

export interface Publication {
  platform: Platform;
  at: number;
  state: "uploading" | "done" | "failed";
  url: string | null;
  note: string | null;
}

export interface Clip {
  id: string;
  start: number;
  end: number;
  /** 0..100. A ranking inside this one video, not a view-count forecast. */
  score: number;
  reasons: string[];
  hook: string;
  title: string;
  description: string;
  hashtags: string[];
  reframe: Reframe;
  captions: CaptionStyle;
  showHook: boolean;
  enhance: boolean;
  /** Null for the style's own look and the transcript's own words. Missing on
      clips made before captions could be edited. */
  look?: CaptionLook | null;
  edited?: EditedCaptions | null;
  status: ClipStatus;
  /** The clip's seconds are still being downloaded. */
  fetching?: boolean;
  progress: number;
  error: string | null;
  /** Bumped per finished render, so a new file is never served from cache. */
  version: number;
  publications: Publication[];
  /** The video file was dropped to save space. Words, look and times are kept,
      so cutting again gives the same clip. */
  stored?: boolean;
  /** When it was cut, in epoch milliseconds. */
  cutAt?: number;
}

export type Stage =
  | "queued"
  | "fetching"
  | "listening"
  | "watching"
  | "picking"
  | "cutting"
  | "ready"
  | "failed";

export interface Project {
  id: string;
  createdAt: number;
  options: ProjectOptions;
  source: Source;
  stage: Stage;
  progress: number;
  error: string | null;
  /** Things that worked in a reduced way and that the person should know. */
  notes: string[];
  pickedBy: "claude" | "signals" | null;
  language: string | null;
  topic: string | null;
  signals: Signals | null;
  clips: Clip[];
  /** Times this was picked up again after a restart; cleared when done. */
  resumes?: number;
  /** Clips from earlier picks, newest first. */
  earlier?: Clip[];
}

export interface PlatformState {
  configured: boolean;
  account: string | null;
}

export interface ClipsStatus {
  ffmpeg: boolean;
  ytdlp: boolean;
  claude: boolean;
  elevenlabs: boolean;
  platforms: Record<Platform, PlatformState>;
  redirectBase: string;
}

export const SECRET_FIELDS = [
  "anthropicApiKey",
  "elevenlabsApiKey",
  "youtubeClientId",
  "youtubeClientSecret",
  "tiktokClientKey",
  "tiktokClientSecret",
  "facebookAppId",
  "facebookAppSecret",
  /** cookies.txt text, for sites that refuse a server without a login. */
  "siteCookies",
] as const;
export type SecretField = (typeof SECRET_FIELDS)[number];

export type PostState = "planned" | "preparing" | "posting" | "done" | "failed" | "missed";

/** One clip going out at one moment, to one or more platforms. */
export interface Post {
  id: string;
  projectId: string;
  clipId: string;
  platforms: Platform[];
  privacy: Privacy;
  at: number;
  state: PostState;
  note: string | null;
}

/** The standing plan. While `keepFilling` is on, new clips take its free times. */
export interface Plan {
  startDate: string;
  days: number;
  times: string[];
  timeZone: string;
  platforms: Platform[];
  privacy: Privacy;
  keepFilling: boolean;
}

/** A post with what the calendar shows of its clip. */
export interface PostView extends Post {
  title: string;
  source: string;
  poster: boolean;
}

export interface Calendar {
  posts: PostView[];
  plan: Plan | null;
  /** Clips that are finished, allowed to go out and not planned yet. */
  waiting: number;
  /** Finished clips held back until their right of use is stated. */
  locked: number;
}
