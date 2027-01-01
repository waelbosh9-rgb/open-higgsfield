import { PLATFORMS, type Clip, type ClipsStatus, type Platform, type PlatformState, type Project } from "../types.ts";
import { FFMPEG, secret, YTDLP } from "./config.ts";
import { run } from "./exec.ts";
import { InputError } from "./guard.ts";
import { getAccount } from "./publish/accounts.ts";
import { isConfigured } from "./publish/oauth.ts";
import { getClip, getProject, listProjects } from "./store.ts";

export function requireProject(id: string): Project {
  const project = getProject(id);
  if (!project) throw new InputError("This video was deleted.");
  return project;
}

export function requireClip(project: Project, clipId: string): Clip {
  const clip = getClip(project, clipId);
  if (!clip) throw new InputError("This clip was deleted.");
  return clip;
}

/** The list the page polls: everything but the curves and the clips' text. */
export function summaries() {
  return listProjects().map(({ signals: _, clips, notes: __, earlier, ...rest }) => ({
    ...rest,
    /* Lets the search find a video by what its clips were called. */
    titles: [...clips, ...(earlier ?? [])].map((c) => c.title).join("\n").slice(0, 4000),
    clipCount: clips.length,
    readyCount: clips.filter((c) => c.status === "ready").length,
    posterClip: (clips.find((c) => c.version > 0) ?? earlier?.[0])?.id ?? null,
  }));
}
export type ProjectSummary = ReturnType<typeof summaries>[number];

let tools: { at: number; found: Promise<[boolean, boolean]> } | null = null;

function findTools(): Promise<[boolean, boolean]> {
  if (!tools || Date.now() - tools.at > 60_000) {
    const has = (command: string, flag: string) =>
      run(command, [flag], { timeoutMs: 20_000 }).then(() => true, () => false);
    tools = { at: Date.now(), found: Promise.all([has(FFMPEG, "-version"), has(YTDLP, "--version")]) };
  }
  return tools.found;
}

export async function status(origin: string): Promise<ClipsStatus> {
  const [ffmpeg, ytdlp] = await findTools();
  const state = (platform: Platform): PlatformState => ({
    configured: isConfigured(platform),
    account: getAccount(platform)?.name ?? null,
  });
  return {
    ffmpeg,
    ytdlp,
    claude: Boolean(secret("anthropicApiKey")),
    elevenlabs: Boolean(secret("elevenlabsApiKey")),
    platforms: Object.fromEntries(PLATFORMS.map((p) => [p, state(p)])) as Record<Platform, PlatformState>,
    redirectBase: `${origin}/api/clips/connect`,
  };
}
