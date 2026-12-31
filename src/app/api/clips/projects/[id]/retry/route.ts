import { guarded, InputError } from "@/clips/server/guard.ts";
import { isBusy, startProject } from "@/clips/server/pipeline.ts";
import { requireProject } from "@/clips/server/views.ts";

export const POST = guarded<{ params: Promise<{ id: string }> }>(async (_, { params }) => {
  const project = requireProject((await params).id);
  if (isBusy(project.id) || project.clips.some((c) => c.status === "queued" || c.status === "rendering")) {
    throw new InputError("This video is still being worked on.");
  }
  startProject(project);
  return Response.json(project);
});
