import { guarded, publicOrigin } from "@/clips/server/guard.ts";
import { setAccount } from "@/clips/server/publish/accounts.ts";
import { finishConnect } from "@/clips/server/publish/oauth.ts";
import type { Platform } from "@/clips/types.ts";

export const GET = guarded<{ params: Promise<{ platform: string }> }>(async (request, { params }) => {
  const { platform } = await params;
  const origin = publicOrigin(request);
  const query = new URL(request.url).searchParams;
  const back = (result: Record<string, string>) =>
    new Response(null, {
      status: 302,
      headers: {
        Location: `${origin}/clips?${new URLSearchParams(result)}`,
        "Set-Cookie": "clips_connect=; Path=/api/clips/connect; Max-Age=0",
      },
    });

  const cookie = /(?:^|;\s*)clips_connect=([^;]+)/.exec(request.headers.get("cookie") ?? "")?.[1];
  const [wanted, state, verifier] = cookie?.split(".") ?? [];
  if (!state || !verifier || wanted !== platform || query.get("state") !== state) {
    return back({ connect_error: "The sign-in took too long or came from another window. Try again." });
  }
  const code = query.get("code");
  if (!code) return back({ connect_error: query.get("error_description") ?? "The sign-in was cancelled." });
  try {
    const account = await finishConnect(
      platform as Platform,
      code,
      `${origin}/api/clips/connect/${platform}/callback`,
      verifier,
    );
    setAccount(platform as Platform, account);
    return back({ connected: platform });
  } catch (error) {
    return back({ connect_error: error instanceof Error ? error.message : "The sign-in failed" });
  }
});
