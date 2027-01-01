import { guarded, InputError } from "@/clips/server/guard.ts";
import { body, parse, PublishInput } from "@/clips/server/input.ts";
import { getAccount } from "@/clips/server/publish/accounts.ts";
import { publishClip } from "@/clips/server/publish/upload.ts";
import { requireClip, requireProject } from "@/clips/server/views.ts";

export const POST = guarded<{ params: Promise<{ id: string; clipId: string }> }>(async (request, { params }) => {
  const { id, clipId } = await params;
  const project = requireProject(id);
  const clip = requireClip(project, clipId);
  const { platform, privacy } = parse(PublishInput, await body(request));
  if (project.options.rights === "unsure") {
    throw new InputError("Say first why you may publish this video: it is yours, you have permission, or it is Creative Commons.");
  }
  if (clip.status !== "ready" || clip.stored === false) throw new InputError("Wait for the clip to be cut.");
  if (!getAccount(platform)) throw new InputError("Connect this account first.");
  if (clip.publications.some((p) => p.platform === platform && p.state === "uploading")) {
    throw new InputError("This clip is already on its way there.");
  }
  publishClip(project, clip, platform, privacy);
  return Response.json(clip, { status: 202 });
});
