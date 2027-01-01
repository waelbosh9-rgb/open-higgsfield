import { guarded } from "@/clips/server/guard.ts";
import { loadTranscript } from "@/clips/server/store.ts";
import { requireClip, requireProject } from "@/clips/server/views.ts";

/** What was heard during the clip, for the caption editor to start from. */
export const GET = guarded<{ params: Promise<{ id: string; clipId: string }> }>(async (_, { params }) => {
  const { id, clipId } = await params;
  const clip = requireClip(requireProject(id), clipId);
  const words = loadTranscript(id)?.words ?? [];
  return Response.json({ words: words.filter((w) => (w.start + w.end) / 2 > clip.start && (w.start + w.end) / 2 < clip.end) });
});
