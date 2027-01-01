import { guarded } from "@/clips/server/guard.ts";
import { body, parse, PostInput } from "@/clips/server/input.ts";
import { addPost, calendar, cancelAll } from "@/clips/server/schedule.ts";

export const GET = guarded(async () => Response.json(calendar()));
export const POST = guarded(async (request) => {
  addPost(parse(PostInput, await body(request)));
  return Response.json(calendar(), { status: 201 });
});
export const DELETE = guarded(async () => {
  cancelAll();
  return Response.json(calendar());
});
