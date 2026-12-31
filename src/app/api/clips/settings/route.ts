import { saveSecrets } from "@/clips/server/config.ts";
import { guarded, publicOrigin } from "@/clips/server/guard.ts";
import { body } from "@/clips/server/input.ts";
import { status } from "@/clips/server/views.ts";

/* Keys go in and never come back out; the page only learns which are set. */
export const POST = guarded(async (request) => {
  const input = await body(request);
  if (input && typeof input === "object") saveSecrets(input as Record<string, unknown>);
  return Response.json(await status(publicOrigin(request)));
});
