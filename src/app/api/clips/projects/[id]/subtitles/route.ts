import { guarded, InputError } from "@/clips/server/guard.ts";
import { body, parse, TranslateInput } from "@/clips/server/input.ts";
import { isBusy, recut } from "@/clips/server/pipeline.ts";
import { save } from "@/clips/server/store.ts";
import { CannotTranslate, subtitlesFor } from "@/clips/server/translate.ts";
import { requireProject } from "@/clips/server/views.ts";

/** Changes the subtitle language of every clip and cuts them again. */
export const POST = guarded<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const project = requireProject((await params).id);
  const { language } = parse(TranslateInput, await body(request));
  const moving = () => isBusy(project.id) || project.clips.some((c) => c.status === "queued" || c.status === "rendering" || c.publications.some((p) => p.state === "uploading"));
  if (moving()) throw new InputError("Wait until the clips are finished, then change the language.");
  const clips = [...project.clips];
  try {
    const edited = await subtitlesFor(project, clips, language, request.signal);
    /* Translating takes a while; someone may have started a cut meanwhile. */
    if (moving()) throw new InputError("The clips changed while translating. Try again.");
    project.options.subtitles = language;
    clips.forEach((clip, i) => {
      clip.edited = edited[i];
      if (clip.captions === "off") clip.captions = "pop";
    });
    save(project);
    for (const clip of clips) recut(project, clip);
  } catch (error) {
    if (error instanceof CannotTranslate) throw new InputError(error.message);
    throw error;
  }
  return Response.json(project, { status: 202 });
});
