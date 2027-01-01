import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";

import { guarded, refuse } from "@/clips/server/guard.ts";
import { clipFile } from "@/clips/server/store.ts";
import { requireClip, requireProject } from "@/clips/server/views.ts";

/* Range requests are what let the player seek, and Safari will not play a video
   without them. */
export const GET = guarded<{ params: Promise<{ id: string; clipId: string }> }>(async (request, { params }) => {
  const { id, clipId } = await params;
  const project = requireProject(id);
  /* Clips in the history still show their picture. */
  const clip = project.earlier?.find((c) => c.id === clipId) ?? requireClip(project, clipId);
  const query = new URL(request.url).searchParams;
  const asked = query.get("kind");
  const kind = asked === "jpg" ? "jpg" : asked === "plain" ? "plain.mp4" : "mp4";
  const file = clipFile(id, clipId, kind);
  let size: number;
  try {
    size = statSync(file).size;
  } catch {
    return refuse(404, "This clip has not been cut yet.");
  }
  const headers = new Headers({
    "Content-Type": kind === "jpg" ? "image/jpeg" : "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  });
  if (query.has("download")) {
    const name = (clip.title || "clip").replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ").trim().slice(0, 80) || "clip";
    headers.set("Content-Disposition", `attachment; filename="clip.${kind}"; filename*=UTF-8''${encodeURIComponent(`${name}.${kind}`)}`);
  }
  let start = 0;
  let end = size - 1;
  let code = 200;
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    } else {
      start = Math.max(0, size - Number(range[2]));
    }
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    code = 206;
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  }
  headers.set("Content-Length", String(end - start + 1));
  const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
  return new Response(stream, { status: code, headers });
});
