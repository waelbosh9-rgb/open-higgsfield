import { guarded } from "@/clips/server/guard.ts";
import { body, parse, PostPatch } from "@/clips/server/input.ts";
import { calendar, cancelPost, changePost } from "@/clips/server/schedule.ts";

type Context = { params: Promise<{ postId: string }> };

export const PATCH = guarded<Context>(async (request, { params }) => {
  changePost((await params).postId, parse(PostPatch, await body(request)));
  return Response.json(calendar());
});
export const DELETE = guarded<Context>(async (_, { params }) => {
  cancelPost((await params).postId);
  return Response.json(calendar());
});
