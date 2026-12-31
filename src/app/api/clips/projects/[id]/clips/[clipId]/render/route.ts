import { guarded, InputError } from "@/clips/server/guard.ts";
import { recut } from "@/clips/server/pipeline.ts";
import { requireClip, requireProject } from "@/clips/server/views.ts";

export const POST = guarded<{ params: Promise<{ id: string; clipId: string }> }>(async (_, { params }) => {
  const { id, clipId } = await params;
  const project = requireProject(id);
  const clip = requireClip(project, clipId);
  if (clip.status === "rendering" || clip.status === "queued") throw new InputError("This clip is already being cut.");
  if (clip.publications.some((p) => p.state === "uploading")) throw new InputError("Wait for the upload to finish first.");
  recut(project, clip);
  return Response.json(clip, { status: 202 });
});
