import { createWriteStream } from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

import { DATA_DIR, ensureDir, MAX_UPLOAD_BYTES } from "@/clips/server/config.ts";
import { guarded, InputError } from "@/clips/server/guard.ts";
import { parseOptions } from "@/clips/server/input.ts";
import { createProject, startProject } from "@/clips/server/pipeline.ts";
import { makeRoom, projectDir, removeProject } from "@/clips/server/store.ts";

/* The file is the request body itself, written to disk as it arrives. A form
   would have to be held in memory first. */
export const POST = guarded(async (request) => {
  const query = new URL(request.url).searchParams;
  const name = path.basename(query.get("name") ?? "video.mp4").slice(0, 200);
  const extension = path.extname(name).slice(1).toLowerCase();
  if (!/^(mp4|mkv|webm|mov|m4v|avi|ts|flv)$/.test(extension)) {
    throw new InputError("Use a video file: MP4, MOV, MKV, WebM, AVI, TS or FLV.");
  }
  let raw: unknown;
  try {
    raw = JSON.parse(query.get("options") ?? "{}");
  } catch {
    throw new InputError("The options were not readable.");
  }
  const options = parseOptions(raw);
  if (!request.body) throw new InputError("The file was empty.");

  const incoming = Number(request.headers.get("content-length") ?? 0);
  const free = makeRoom(ensureDir(DATA_DIR), incoming + 100e6);
  if (incoming + 100e6 > free) {
    throw new InputError(
      `This file is ${Math.ceil(incoming / 1e6)} MB and the server has room for ${Math.max(0, Math.floor((free - 100e6) / 1e6))} MB. Paste a link instead: links need far less space.`,
    );
  }

  const project = createProject({ kind: "file", title: name.replace(/\.[^.]+$/, ""), platform: "Upload" }, options);
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      if (size > MAX_UPLOAD_BYTES) done(new InputError("Files can be up to 20 GB."));
      else done(null, chunk);
    },
  });
  try {
    await pipeline(
      Readable.fromWeb(request.body as Parameters<typeof Readable.fromWeb>[0]),
      limit,
      createWriteStream(path.join(projectDir(project.id), `source.${extension}`)),
    );
    if (size === 0) throw new InputError("The file was empty.");
  } catch (error) {
    removeProject(project.id);
    throw error;
  }
  startProject(project);
  return Response.json({ ids: [project.id] }, { status: 201 });
});
