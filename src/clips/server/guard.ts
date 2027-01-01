import { createHash, timingSafeEqual } from "node:crypto";

/* The clip studio runs programs, fills a disk and holds logins, so it is closed
   unless someone opened it on purpose: with a password, or by starting it with
   `pnpm clips`, which binds to this computer only. */

function same(a: string, b: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/* Wrong passwords are counted per address. Ten in a quarter of an hour and that
   address has to wait, which makes guessing hopeless. */
const TRIES = 10;
const WINDOW = 15 * 60_000;
const misses = new Map<string, { count: number; until: number }>();

/** The address the host's own proxy saw. Earlier entries in the list are
    whatever the caller wrote there. */
function caller(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
}

function tooManyMisses(who: string): boolean {
  const seen = misses.get(who);
  if (seen && seen.until < Date.now()) misses.delete(who);
  return (misses.get(who)?.count ?? 0) >= TRIES;
}

function countMiss(who: string): void {
  if (misses.size > 5000) for (const [key, { until }] of misses) if (until < Date.now() || misses.size > 5000) misses.delete(key);
  misses.set(who, { count: (misses.get(who)?.count ?? 0) + 1, until: Date.now() + WINDOW });
}

/** For addresses that are keys themselves: the same limit on wrong ones. */
export function checkGuesses(request: Request, right: boolean): Response | null {
  const who = caller(request);
  if (tooManyMisses(who)) return refuse(429, "Too many wrong addresses. Wait 15 minutes.", { "Retry-After": "900" });
  if (right) return null;
  countMiss(who);
  return refuse(404, "Not found");
}

export function publicOrigin(request: Request): string {
  const fixed = process.env.CLIPS_PUBLIC_URL?.trim().replace(/\/+$/, "");
  if (fixed) return fixed;
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? url.protocol.replace(":", "");
  return `${proto === "https" ? "https" : "http"}://${host}`;
}

export function refuse(status: number, message: string, headers?: Record<string, string>): Response {
  return Response.json({ error: message }, { status, headers });
}

/** A response when the request must not go on, or null when it may. */
export function checkAccess(request: Request): Response | null {
  const password = process.env.CLIPS_PASSWORD;
  if (password) {
    const who = caller(request);
    if (tooManyMisses(who)) return refuse(429, "Too many wrong passwords. Wait 15 minutes.", { "Retry-After": "900" });
    const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ");
    const given =
      scheme?.toLowerCase() === "basic" && encoded
        ? Buffer.from(encoded, "base64").toString("utf8").replace(/^[^:]*:/, "")
        : "";
    if (!same(given, password)) {
      /* A browser always asks once without a password first. */
      if (given) countMiss(who);
      return refuse(401, "Enter the studio password.", {
        "WWW-Authenticate": 'Basic realm="Clip studio", charset="UTF-8"',
      });
    }
  } else if (process.env.CLIPS_LOOPBACK === "1") {
    /* A hostile page can point its own domain at 127.0.0.1; its Host header
       still carries that domain. */
    const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
    if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) return refuse(403, "Open the studio at localhost.");
  } else {
    return refuse(403, "The clip studio is off on this server. Set CLIPS_PASSWORD, or start it with pnpm clips.");
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    /* The browser attaches the password by itself, so a write must also prove
       it came from this site's own page. */
    const origin = request.headers.get("origin");
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== new URL(publicOrigin(request)).host) {
      return refuse(403, "This request came from another site.");
    }
  }
  return null;
}

export class InputError extends Error {}

export function guarded<Context>(handler: (request: Request, context: Context) => Promise<Response>) {
  return async (request: Request, context: Context): Promise<Response> => {
    const refused = checkAccess(request);
    if (refused) return refused;
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof InputError) return refuse(400, error.message);
      console.error("[clips]", error);
      return refuse(500, error instanceof Error ? error.message : "Something went wrong");
    }
  };
}
