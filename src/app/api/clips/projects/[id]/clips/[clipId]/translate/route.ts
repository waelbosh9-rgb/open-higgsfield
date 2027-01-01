import { guarded, InputError } from "@/clips/server/guard.ts";
import { body, parse, TranslateInput } from "@/clips/server/input.ts";
import { CannotTranslate, subtitlesFor } from "@/clips/server/translate.ts";
import { requireClip, requireProject } from "@/clips/server/views.ts";

/** Returns the clip's lines in another language, or null for the words as
    spoken. Nothing is stored: the editor shows them first, and saving is the
    person's choice. */
export const POST = guarded<{ params: Promise<{ id: string; clipId: string }> }>(async (request, { params }) => {
  const { id, clipId } = await params;
  const project = requireProject(id);
  const clip = requireClip(project, clipId);
  const { language } = parse(TranslateInput, await body(request));
  try {
    const [edited] = await subtitlesFor(project, [clip], language, request.signal);
    return Response.json({ lines: edited?.lines ?? null });
  } catch (error) {
    if (error instanceof CannotTranslate) throw new InputError(error.message);
    throw error;
  }
});
