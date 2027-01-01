import { createHash } from "node:crypto";

import type { Platform } from "../../types.ts";
import { secret } from "../config.ts";
import { api, getAccount, setAccount, type Account } from "./accounts.ts";

export const GRAPH = "https://graph.facebook.com/v26.0";

function app(platform: Platform): { id: string; secret: string } {
  const pair = {
    youtube: [secret("youtubeClientId"), secret("youtubeClientSecret")],
    tiktok: [secret("tiktokClientKey"), secret("tiktokClientSecret")],
    /* Instagram is reached through the same Meta app. */
    instagram: [secret("facebookAppId"), secret("facebookAppSecret")],
    facebook: [secret("facebookAppId"), secret("facebookAppSecret")],
  }[platform];
  if (!pair[0] || !pair[1]) throw new Error("Add this platform's app keys in Settings first.");
  return { id: pair[0], secret: pair[1] };
}

export function isConfigured(platform: Platform): boolean {
  try {
    app(platform);
    return true;
  } catch {
    return false;
  }
}

export function authorizeUrl(platform: Platform, redirectUri: string, state: string, verifier: string): string {
  const { id } = app(platform);
  const make = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams(params)}`;
  if (platform === "youtube") {
    return make("https://accounts.google.com/o/oauth2/v2/auth", {
      client_id: id,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
      access_type: "offline",
      prompt: "consent",
      state,
    });
  }
  if (platform === "tiktok") {
    return make("https://www.tiktok.com/v2/auth/authorize/", {
      client_key: id,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "user.info.basic,video.upload",
      state,
      /* TikTok wants the hash in hex, unlike the PKCE standard. */
      code_challenge: createHash("sha256").update(verifier).digest("hex"),
      code_challenge_method: "S256",
    });
  }
  return make("https://www.facebook.com/v26.0/dialog/oauth", {
    client_id: id,
    redirect_uri: redirectUri,
    response_type: "code",
    scope:
      platform === "instagram"
        ? "pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish"
        : "pages_show_list,pages_read_engagement,pages_manage_posts",
    state,
  });
}

interface Tokens {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}

const form = (params: Record<string, string>): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(params).toString(),
});

function expiry(tokens: Tokens): number | null {
  return tokens.expires_in ? Date.now() + tokens.expires_in * 1000 : null;
}

export async function finishConnect(
  platform: Platform,
  code: string,
  redirectUri: string,
  verifier: string,
): Promise<Account> {
  const { id, secret: key } = app(platform);
  if (platform === "youtube") {
    const tokens = await api<Tokens>(
      "Google",
      "https://oauth2.googleapis.com/token",
      form({ code, client_id: id, client_secret: key, redirect_uri: redirectUri, grant_type: "authorization_code" }),
    );
    const channels = await api<{ items?: { snippet: { title: string } }[] }>(
      "YouTube",
      "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
      { headers: { Authorization: `Bearer ${tokens.access_token}` } },
    );
    const channel = channels.items?.[0];
    if (!channel) throw new Error("This Google account has no YouTube channel.");
    return {
      name: channel.snippet.title,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? null,
      expiresAt: expiry(tokens),
      target: null,
    };
  }
  if (platform === "tiktok") {
    const tokens = await api<Tokens>(
      "TikTok",
      "https://open.tiktokapis.com/v2/oauth/token/",
      form({
        client_key: id,
        client_secret: key,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    );
    const me = await api<{ data?: { user?: { display_name?: string } } }>(
      "TikTok",
      "https://open.tiktokapis.com/v2/user/info/?fields=display_name",
      { headers: { Authorization: `Bearer ${tokens.access_token}` } },
    );
    return {
      name: me.data?.user?.display_name ?? "TikTok account",
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? null,
      expiresAt: expiry(tokens),
      target: null,
    };
  }
  const query = (params: Record<string, string>) =>
    `${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: id, client_secret: key, ...params })}`;
  const brief = await api<Tokens>("Facebook", query({ redirect_uri: redirectUri, code }));
  /* A Page token made from a long-lived login does not run out. */
  const long = await api<Tokens>(
    "Facebook",
    query({ grant_type: "fb_exchange_token", fb_exchange_token: brief.access_token }),
  );
  const pages = await api<{
    data?: { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } }[];
  }>(
    "Facebook",
    `${GRAPH}/me/accounts?${new URLSearchParams({ fields: "id,name,access_token,instagram_business_account{id,username}", access_token: long.access_token })}`,
  );
  if (platform === "instagram") {
    const linked = pages.data?.find((p) => p.instagram_business_account);
    if (!linked) {
      throw new Error("No Instagram professional account was found. Make yours a business or creator account, link it to a Facebook Page, and share both when connecting.");
    }
    const { id: target, username } = linked.instagram_business_account!;
    return { name: username ? `@${username}` : linked.name, accessToken: linked.access_token, refreshToken: null, expiresAt: null, target };
  }
  const page = pages.data?.[0];
  if (!page) throw new Error("No Facebook Page was shared. Connect again and tick the Page to post to.");
  return { name: page.name, accessToken: page.access_token, refreshToken: null, expiresAt: null, target: page.id };
}

const refreshing = new Map<Platform, Promise<Account>>();

/** The account with a token good for at least ten more minutes. */
export async function freshAccount(platform: Platform): Promise<Account> {
  const account = getAccount(platform);
  if (!account) throw new Error("Connect this account first.");
  if (account.expiresAt === null || account.expiresAt - Date.now() > 10 * 60_000) return account;
  /* TikTok retires a refresh token as it is used, so two uploads starting
     together must share one refresh. */
  const running = refreshing.get(platform);
  if (running) return running;
  const job = refresh(platform, account).finally(() => refreshing.delete(platform));
  refreshing.set(platform, job);
  return job;
}

async function refresh(platform: Platform, account: Account): Promise<Account> {
  if (!account.refreshToken) throw new Error("The login ran out. Connect this account again.");
  const { id, secret: key } = app(platform);
  const params = { grant_type: "refresh_token", refresh_token: account.refreshToken, client_secret: key };
  const tokens =
    platform === "youtube"
      ? await api<Tokens>("Google", "https://oauth2.googleapis.com/token", form({ ...params, client_id: id }))
      : await api<Tokens>("TikTok", "https://open.tiktokapis.com/v2/oauth/token/", form({ ...params, client_key: id }));
  const next: Account = {
    ...account,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? account.refreshToken,
    expiresAt: expiry(tokens),
  };
  setAccount(platform, next);
  return next;
}
