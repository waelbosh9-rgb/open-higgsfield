import { guarded } from "@/clips/server/guard.ts";
import { body, parse, ProjectPatch } from "@/clips/server/input.ts";
import { checkRights, isBusy, NOT_CC } from "@/clips/server/pipeline.ts";
import { removeProject, save } from "@/clips/server/store.ts";
import { requireProject } from "@/clips/server/views.ts";

type Context = { params: Promise<{ id: string }> };

export const GET = guarded<Context>(async (_, { params }) => Response.json(requireProject((await params).id)));

export const PATCH = guarded<Context>(async (request, { params }) => {
  const project = requireProject((await params).id);
  project.options.rights = parse(ProjectPatch, await body(request)).rights;
  project.notes = project.notes.filter((note) => note !== NOT_CC);
  /* The licence is only known once the video has been fetched; until then the
     pipeline makes this same check itself. */
  if (!isBusy(project.id)) checkRights(project);
  save(project);
  return Response.json(project);
});

export const DELETE = guarded<Context>(async (_, { params }) => {
  removeProject((await params).id);
  return new Response(null, { status: 204 });
});
