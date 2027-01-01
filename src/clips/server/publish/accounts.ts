import path from "node:path";

import type { Platform } from "../../types.ts";
import { DATA_DIR, readLocked, writeLocked } from "../config.ts";

export interface Account {
  name: string;
  accessToken: string;
  refreshToken: string | null;
  /** Epoch milliseconds; null when the token does not run out. */
  expiresAt: number | null;
  /** Facebook Page id. */
  target: string | null;
}

const file = () => path.join(DATA_DIR, "accounts.json");
type Book = Partial<Record<Platform, Account>>;

export function getAccount(platform: Platform): Account | null {
  return readLocked<Book>(file())?.[platform] ?? null;
}

export function setAccount(platform: Platform, account: Account | null): void {
  const book = readLocked<Book>(file()) ?? {};
  if (account) book[platform] = account;
  else delete book[platform];
  writeLocked(file(), book);
}

/** JSON from a platform, or an error in the platform's own words. */
export async function api<T>(name: string, url: string | URL, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000), ...init });
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* Reported through the status below. */
  }
  const error = (data as { error?: unknown } | null)?.error;
  const code = (error as { code?: unknown } | undefined)?.code;
  if (response.ok && (!error || code === "ok")) return data as T;
  const message =
    (error as { message?: string } | undefined)?.message ||
    (data as { error_description?: string } | null)?.error_description ||
    (typeof error === "string" ? error : null) ||
    `error ${response.status}`;
  throw new Error(`${name}: ${message}`);
}
