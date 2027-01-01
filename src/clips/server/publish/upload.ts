import { openAsBlob } from "node:fs";

import { composePost, shorten } from "../../engine/text.ts";
import type { Clip, Platform, Privacy, Project, Publication } from "../../types.ts";
import { clipFile, save } from "../store.ts";
import { api, type Account } from "./accounts.ts";
import { freshAccount, GRAPH } from "./oauth.ts";

interface Sent {
  url: string | null;
  note: string | null;
}

const LONG = 30 * 60_000;

/** YouTube turns down angle brackets anywhere in a title or description. */
const plain = (text: string) => text.replace(/[<>]/g, "");

function byBytes(text: string, limit: number): string {
  let out = text;
  while (Buffer.byteLength(out) > limit) out = [...out].slice(0, -20).join("");
  return out;
}

export async function toYouTube(account: Account, clip: Clip, file: Blob, privacy: Privacy): Promise<Sent> {
  const start = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${account.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(file.size),
        "X-Upload-Content-Type": "video/mp4",
      },
      body: JSON.stringify({
        snippet: {
          title: plain(shorten(clip.title || clip.hook || "Clip", 100)),
          description: byBytes(plain(composePost(clip)), 4900),
          tags: clip.hashtags.map((t) => t.replace(/^#/, "")),
          categoryId: "24",
        },
        status: { privacyStatus: privacy, selfDeclaredMadeForKids: false },
      }),
      signal: AbortSignal.timeout(60_000),
    },
  );
  const session = start.headers.get("location");
  if (!start.ok || !session) {
    const body = (await start.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(`YouTube: ${body?.error?.message ?? `error ${start.status}`}`);
  }

  let offset = 0;
  for (let attempt = 0; ; attempt += 1) {
    let response: Response | null = null;
    try {
      response = await fetch(session, {
        method: "PUT",
        headers: {
          "Content-Type": "video/mp4",
          "Content-Range": `bytes ${offset}-${file.size - 1}/${file.size}`,
        },
        body: file.slice(offset),
        signal: AbortSignal.timeout(LONG),
      });
    } catch {
      /* A dropped connection is what the resumable session is for. */
    }
    if (response?.ok) return youtubeResult(await response.json(), privacy);
    if (response && response.status < 500 && response.status !== 308) {
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      throw new Error(`YouTube: ${body?.error?.message ?? `error ${response.status}`}`);
    }
    if (attempt >= 4) throw new Error("YouTube: the upload kept breaking off. Try again later.");
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    const status = await fetch(session, {
      method: "PUT",
      headers: { "Content-Range": `bytes */${file.size}` },
      signal: AbortSignal.timeout(60_000),
    }).catch(() => null);
    /* The last bytes may have landed even though the answer got lost. */
    if (status?.ok) return youtubeResult(await status.json(), privacy);
    if (status?.status === 308) {
      const last = /-(\d+)$/.exec(status.headers.get("range") ?? "")?.[1];
      offset = last ? Number(last) + 1 : 0;
    }
  }
}

function youtubeResult(body: unknown, asked: Privacy): Sent {
  const video = body as { id: string; status?: { privacyStatus?: string } };
  const got = video.status?.privacyStatus;
  return {
    url: `https://www.youtube.com/shorts/${video.id}`,
    note: got && got !== asked ? `YouTube set this video to ${got}. Google keeps uploads private until it has audited your app.` : null,
  };
}

const MB = 1024 * 1024;

export function tiktokChunks(size: number): { chunkSize: number; count: number } {
  if (size <= 64 * MB) return { chunkSize: size, count: 1 };
  const chunkSize = 32 * MB;
  /* What is left over rides along with the last chunk. */
  return { chunkSize, count: Math.floor(size / chunkSize) };
}

/** Goes to the person's TikTok inbox as a draft. Posting straight to a profile
    needs an app TikTok has audited; a draft does not, and they get to add the
    sound and cover in the app. */
export async function toTikTok(account: Account, file: Blob): Promise<Sent> {
  const { chunkSize, count } = tiktokChunks(file.size);
  const started = await api<{ data: { upload_url: string } }>(
    "TikTok",
    "https://open.tiktokapis.com/v2/post/publish/inbox/video/init/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${account.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        source_info: { source: "FILE_UPLOAD", video_size: file.size, chunk_size: chunkSize, total_chunk_count: count },
      }),
    },
  );
  for (let i = 0; i < count; i += 1) {
    const from = i * chunkSize;
    const to = i === count - 1 ? file.size : from + chunkSize;
    const response = await fetch(started.data.upload_url, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4", "Content-Range": `bytes ${from}-${to - 1}/${file.size}` },
      body: file.slice(from, to),
      signal: AbortSignal.timeout(LONG),
    });
    if (!response.ok) throw new Error(`TikTok: the upload was refused (${response.status}).`);
  }
  return { url: null, note: "Open TikTok and tap the inbox message to finish the post. Copy the text from here first." };
}

export async function toFacebook(account: Account, clip: Clip, file: Blob, privacy: Privacy): Promise<Sent> {
  const seconds = clip.end - clip.start;
  if (seconds < 3 || seconds > 90) throw new Error("Facebook: a reel must be between 3 and 90 seconds long.");
  const endpoint = `${GRAPH}/${account.target}/video_reels`;
  const json = (body: Record<string, unknown>): RequestInit => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ access_token: account.accessToken, ...body }),
  });
  const { video_id: id } = await api<{ video_id: string }>("Facebook", endpoint, json({ upload_phase: "start" }));
  await api("Facebook", `https://rupload.facebook.com/video-upload/v26.0/${id}`, {
    method: "POST",
    headers: {
      Authorization: `OAuth ${account.accessToken}`,
      offset: "0",
      file_size: String(file.size),
      "Content-Type": "application/octet-stream",
    },
    body: file,
    signal: AbortSignal.timeout(LONG),
  });
  const draft = privacy !== "public";
  await api(
    "Facebook",
    endpoint,
    json({
      upload_phase: "finish",
      video_id: id,
      video_state: draft ? "DRAFT" : "PUBLISHED",
      title: clip.title,
      description: composePost(clip),
    }),
  );
  return {
    url: draft ? null : `https://www.facebook.com/reel/${id}`,
    note: draft ? "Saved as a draft on your Page. Page reels have no private setting." : "Facebook may take a few minutes to show it.",
  };
}

export async function toInstagram(account: Account, clip: Clip, file: Blob, privacy: Privacy, waitMs = 20_000): Promise<Sent> {
  if (privacy !== "public") throw new Error("Instagram: reels are always public. Choose Everyone to send this one.");
  const auth = { access_token: account.accessToken };
  const json = (body: Record<string, unknown>): RequestInit => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...auth, ...body }),
  });
  const caption = [...[clip.title, composePost(clip)].filter(Boolean).join("\n\n")].slice(0, 2200).join("");
  const { id } = await api<{ id: string }>(
    "Instagram",
    `${GRAPH}/${account.target}/media`,
    json({ media_type: "REELS", upload_type: "resumable", caption }),
  );
  await api("Instagram", `https://rupload.facebook.com/ig-api-upload/v26.0/${id}`, {
    method: "POST",
    headers: { Authorization: `OAuth ${account.accessToken}`, offset: "0", file_size: String(file.size) },
    body: file,
    signal: AbortSignal.timeout(LONG),
  });
  for (let i = 0; ; i += 1) {
    const { status_code: state, status } = await api<{ status_code: string; status?: string }>(
      "Instagram",
      `${GRAPH}/${id}?${new URLSearchParams({ fields: "status_code,status", ...auth })}`,
    );
    if (state === "FINISHED") break;
    if (state === "ERROR" || state === "EXPIRED") throw new Error(`Instagram: ${status ?? "the video was not accepted"}`);
    if (i >= 30) throw new Error("Instagram: the video took too long to process.");
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  const post = await api<{ id: string }>("Instagram", `${GRAPH}/${account.target}/media_publish`, json({ creation_id: id }));
  /* The post is out by now; a missing link must not make it look failed. */
  const link = await api<{ permalink?: string }>("Instagram", `${GRAPH}/${post.id}?${new URLSearchParams({ fields: "permalink", ...auth })}`).catch(() => null);
  return { url: link?.permalink ?? null, note: null };
}

/** Sends one clip to one platform and waits for the outcome, which is also kept
    with the clip. Never throws: a refusal is an outcome too. */
export async function sendClip(project: Project, clip: Clip, platform: Platform, privacy: Privacy): Promise<Publication> {
  const record: Publication = { platform, at: Date.now(), state: "uploading", url: null, note: null };
  clip.publications.push(record);
  save(project);
  try {
    const account = await freshAccount(platform);
    const file = await openAsBlob(clipFile(project.id, clip.id, "mp4"), { type: "video/mp4" });
    const send = {
      youtube: () => toYouTube(account, clip, file, privacy),
      instagram: () => toInstagram(account, clip, file, privacy),
      tiktok: () => toTikTok(account, file),
      facebook: () => toFacebook(account, clip, file, privacy),
    }[platform];
    Object.assign(record, { state: "done", ...(await send()) });
  } catch (error) {
    record.state = "failed";
    record.note = error instanceof Error ? error.message : "The upload failed";
  }
  save(project);
  return record;
}

/** Starts the upload and returns at once. */
export function publishClip(project: Project, clip: Clip, platform: Platform, privacy: Privacy): void {
  void sendClip(project, clip, platform, privacy);
}
