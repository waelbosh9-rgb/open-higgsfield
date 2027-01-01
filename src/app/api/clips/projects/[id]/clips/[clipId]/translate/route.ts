import { secret } from "@/clips/server/config.ts";
import { guarded, InputError } from "@/clips/server/guard.ts";
import { body, parse, TranslateInput } from "@/clips/server/input.ts";
import { loadTranscript } from "@/clips/server/store.ts";
import { translateClips } from "@/clips/server/translate.ts";
import { requireClip, requireProject } from "@/clips/server/views.ts";

/** Returns the clip's lines in another language. Nothing is stored: the editor
    shows them first, and saving is the person's choice. */
export const POST = guarded<{ params: Promise<{ id: string; clipId: string }> }>(async (request, { params }) => {
  const { id, clipId } = await params;
  const project = requireProject(id);
  const clip = requireClip(project, clipId);
  const { language } = parse(TranslateInput, await body(request));
  if (!secret("anthropicApiKey")) throw new InputError("Translating here needs a Claude key. Add one in Settings.");
  const words = loadTranscript(id)?.words ?? [];
  const [edited] = await translateClips(project, [clip], words, language, request.signal);
  if (!edited) throw new InputError("Nothing was heard in this clip, so there is nothing to translate.");
  return Response.json({ lines: edited.lines });
});
