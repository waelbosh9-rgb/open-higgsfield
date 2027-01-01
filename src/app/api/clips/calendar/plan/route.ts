import { guarded } from "@/clips/server/guard.ts";
import { body, parse, PlanInput } from "@/clips/server/input.ts";
import { calendar, makePlan, stopPlan } from "@/clips/server/schedule.ts";

export const POST = guarded(async (request) => {
  const result = makePlan(parse(PlanInput, await body(request)));
  return Response.json({ ...result, calendar: calendar() });
});
/** Ends the standing plan. What is already on the calendar stays. */
export const DELETE = guarded(async () => {
  stopPlan();
  return Response.json(calendar());
});
