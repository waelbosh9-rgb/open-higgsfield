import { randomBytes } from "node:crypto";

import { guarded, InputError, publicOrigin } from "@/clips/server/guard.ts";
import { setAccount } from "@/clips/server/publish/accounts.ts";
import { authorizeUrl } from "@/clips/server/publish/oauth.ts";
import { PLATFORMS, type Platform } from "@/clips/types.ts";

type Context = { params: Promise<{ platform: string }> };

function known(value: string): Platform {
  if (!(PLATFORMS as readonly string[]).includes(value)) throw new InputError("Unknown platform.");
  return value as Platform;
}

export const GET = guarded<Context>(async (request, { params }) => {
  const platform = known((await params).platform);
  const origin = publicOrigin(request);
  const state = randomBytes(24).toString("hex");
  const verifier = randomBytes(32).toString("hex");
  const target = authorizeUrl(platform, `${origin}/api/clips/connect/${platform}/callback`, state, verifier);
  const secure = origin.startsWith("https:") ? "; Secure" : "";
  return new Response(null, {
    status: 302,
    headers: {
      Location: target,
      "Set-Cookie": `clips_connect=${platform}.${state}.${verifier}; HttpOnly; SameSite=Lax; Path=/api/clips/connect; Max-Age=600${secure}`,
    },
  });
});

export const DELETE = guarded<Context>(async (_, { params }) => {
  setAccount(known((await params).platform), null);
  return new Response(null, { status: 204 });
});
