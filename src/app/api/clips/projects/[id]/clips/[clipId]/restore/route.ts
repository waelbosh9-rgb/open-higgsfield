import { guarded, InputError } from "@/clips/server/guard.ts";
import { isBusy, recut } from "@/clips/server/pipeline.ts";
import { requireProject } from "@/clips/server/views.ts";

/** Takes a clip out of the history and cuts it again as it was. */
export const POST = guarded<{ params: Promise<{ id: string; clipId: string }> }>(async (_, { params }) => {
  const { id, clipId } = await params;
  const project = requireProject(id);
  if (isBusy(id)) throw new InputError("Wait until this video is finished first.");
  const clip = project.earlier?.find((c) => c.id === clipId);
  if (!clip) throw new InputError("This clip is no longer in the history.");
  project.earlier = project.earlier!.filter((c) => c !== clip);
  project.clips.push(clip);
  recut(project, clip);
  return Response.json(clip, { status: 202 });
});
