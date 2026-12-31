import { rmSync } from "node:fs";

import { toHashtag } from "@/clips/engine/text.ts";
import { guarded, InputError } from "@/clips/server/guard.ts";
import { body, ClipPatch, parse } from "@/clips/server/input.ts";
import { clipFile, save } from "@/clips/server/store.ts";
import { requireClip, requireProject } from "@/clips/server/views.ts";

type Context = { params: Promise<{ id: string; clipId: string }> };

export const PATCH = guarded<Context>(async (request, { params }) => {
  const { id, clipId } = await params;
  const project = requireProject(id);
  const clip = requireClip(project, clipId);
  const patch = parse(ClipPatch, await body(request));
  const start = patch.start ?? clip.start;
  const end = Math.min(patch.end ?? clip.end, project.source.duration);
  if (end - start < 3 || end - start > 180) throw new InputError("A clip can be 3 to 180 seconds long.");
  Object.assign(clip, patch, { start, end });
  if (patch.hashtags) clip.hashtags = [...new Set(patch.hashtags.map(toHashtag).filter(Boolean))];
  save(project);
  return Response.json(clip);
});

export const DELETE = guarded<Context>(async (_, { params }) => {
  const { id, clipId } = await params;
  const project = requireProject(id);
  const clip = requireClip(project, clipId);
  if (clip.status === "rendering" || clip.status === "queued") throw new InputError("Wait for this cut to finish first.");
  if (clip.publications.some((p) => p.state === "uploading")) throw new InputError("Wait for the upload to finish first.");
  project.clips = project.clips.filter((c) => c !== clip);
  rmSync(clipFile(id, clipId, "mp4"), { force: true });
  rmSync(clipFile(id, clipId, "jpg"), { force: true });
  save(project);
  return new Response(null, { status: 204 });
});
