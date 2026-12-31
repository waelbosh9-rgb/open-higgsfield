import { guarded, publicOrigin } from "@/clips/server/guard.ts";
import { status } from "@/clips/server/views.ts";

export const GET = guarded(async (request) => Response.json(await status(publicOrigin(request))));
