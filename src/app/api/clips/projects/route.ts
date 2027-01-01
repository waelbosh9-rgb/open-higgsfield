import { guarded, InputError } from "@/clips/server/guard.ts";
import { body, NewLinks, parse, parseOptions } from "@/clips/server/input.ts";
import { createProject, isBusy, startProject } from "@/clips/server/pipeline.ts";
import { parseLink } from "@/clips/server/source.ts";
import { lighten, listProjects } from "@/clips/server/store.ts";
import { summaries } from "@/clips/server/views.ts";

export const GET = guarded(async () => Response.json(summaries()));

export const POST = guarded(async (request) => {
  const { links, options } = parse(NewLinks, await body(request));
  const settings = parseOptions(options);
  let urls: string[];
  try {
    /* Every link is checked before any starts, so a typo in the third does not
       leave two half-wanted projects behind. */
    urls = [...new Set(links.map((link) => parseLink(link).toString()))];
  } catch (error) {
    throw new InputError(error instanceof Error ? error.message : "Bad link");
  }
  const ids = urls.map((url) => {
    const project = createProject({ kind: "link", url }, { ...settings });
    startProject(project);
    return project.id;
  });
  return Response.json({ ids }, { status: 201 });
});

/** Frees the disk: the video files of everything finished go, except those of the
    project named in `keep`. The history stays. */
export const DELETE = guarded(async (request) => {
  const keep = new URL(request.url).searchParams.get("keep");
  for (const project of listProjects()) {
    if (project.id !== keep && !isBusy(project.id)) lighten(project);
  }
  return new Response(null, { status: 204 });
});
