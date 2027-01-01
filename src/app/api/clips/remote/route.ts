import { guarded, publicOrigin } from "@/clips/server/guard.ts";
import { remoteToken, setRemote } from "@/clips/server/remote.ts";

const address = (request: Request, token: string | null) =>
  Response.json({ address: token ? `${publicOrigin(request)}/api/clips/remote/${token}` : null });

export const GET = guarded(async (request) => address(request, remoteToken()));
/** Makes a new address; an old one stops working. */
export const POST = guarded(async (request) => address(request, setRemote(true)));
export const DELETE = guarded(async (request) => address(request, setRemote(false)));
