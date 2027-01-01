import { z } from "zod";

import {
  ASPECTS,
  CAPTION_BACKS,
  CAPTION_FONTS,
  CAPTION_STYLES,
  DEFAULT_OPTIONS,
  PLATFORMS,
  PRIVACY,
  REFRAMES,
  RIGHTS,
  type ProjectOptions,
} from "../types.ts";
import { InputError } from "./guard.ts";

const Options = z
  .object({
    aspect: z.enum(ASPECTS),
    reframe: z.enum(REFRAMES),
    captions: z.enum(CAPTION_STYLES),
    hook: z.boolean(),
    count: z.number().int().min(1).max(20),
    minSeconds: z.number().min(5).max(170),
    maxSeconds: z.number().min(8).max(180),
    maxHeight: z.union([z.literal(1080), z.literal(2160)]),
    language: z.string().trim().max(60),
    subtitles: z.string().trim().max(60),
    audience: z.string().trim().max(60),
    enhance: z.boolean(),
    rights: z.enum(RIGHTS),
  })
  .partial();

const Color = z.string().regex(/^#[0-9a-f]{6}$/i, "must be a colour like #ffcc00");
const Seconds = z.number().min(0).max(1e6);
const Look = z.object({
  font: z.enum(CAPTION_FONTS),
  size: z.number().min(40).max(250),
  color: Color,
  highlight: Color,
  back: z.enum(CAPTION_BACKS),
  backColor: Color,
  position: z.number().min(10).max(98),
  words: z.number().int().min(1).max(12),
  upper: z.boolean(),
});
const Edited = z.object({
  from: Seconds,
  to: Seconds,
  lines: z
    .array(
      z.object({
        start: Seconds,
        end: Seconds,
        words: z.array(z.object({ text: z.string().min(1).max(200), start: Seconds, end: Seconds })).min(1).max(60),
      }),
    )
    .max(1500),
});

export const ClipPatch = z
  .object({
    start: z.number().min(0),
    end: z.number().min(0),
    hook: z.string().trim().max(120),
    title: z.string().trim().max(200),
    description: z.string().trim().max(4000),
    hashtags: z.array(z.string().trim().max(60)).max(15),
    reframe: z.enum(REFRAMES),
    captions: z.enum(CAPTION_STYLES),
    showHook: z.boolean(),
    enhance: z.boolean(),
    look: Look.nullable(),
    edited: Edited.nullable(),
  })
  .partial();

export const TranslateInput = z.object({ language: z.string().trim().max(60) });
export const PublishInput = z.object({ platform: z.enum(PLATFORMS), privacy: z.enum(PRIVACY) });
export const ProjectPatch = z.object({ rights: z.enum(RIGHTS) });
export const NewLinks = z.object({
  links: z.array(z.string().trim().min(4).max(2000)).min(1).max(20),
  options: z.unknown().optional(),
});

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new InputError(`${issue?.path.join(".") || "Request"}: ${issue?.message ?? "not valid"}`);
}

export function parseOptions(value: unknown): ProjectOptions {
  const options = { ...DEFAULT_OPTIONS, ...parse(Options, value ?? {}) };
  options.language ||= "auto";
  if (options.maxSeconds < options.minSeconds + 3) {
    throw new InputError("The longest length must be at least 3 seconds more than the shortest.");
  }
  return options;
}

const MAX_BODY = 3_000_000;

export async function body(request: Request): Promise<unknown> {
  /* Counted as it arrives: the length a caller states need not be true. */
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX_BODY) throw new InputError("The request was too large.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new InputError("The request was not readable.");
  }
}
