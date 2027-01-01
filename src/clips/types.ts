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

export const PLATFORMS = ["youtube", "tiktok", "facebook"] as const;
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
  /** Country or audience the post is written for; empty follows the video. */
  audience: string;
  /** Clean and lift the voice while cutting. */
  enhance: boolean;
  rights: Rights;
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
  status: ClipStatus;
  progress: number;
  error: string | null;
  /** Bumped per finished render, so a new file is never served from cache. */
  version: number;
  publications: Publication[];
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
