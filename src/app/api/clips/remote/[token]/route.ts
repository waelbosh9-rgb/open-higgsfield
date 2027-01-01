import { checkGuesses, InputError, refuse } from "@/clips/server/guard.ts";
import { body } from "@/clips/server/input.ts";
import { answer, isRemoteToken } from "@/clips/server/remote.ts";

type Context = { params: Promise<{ token: string }> };

/* The address is the key. Wrong ones count as password guesses do. */
async function shut(request: Request, { params }: Context): Promise<Response | null> {
  return checkGuesses(request, isRemoteToken((await params).token));
}

export async function POST(request: Request, context: Context): Promise<Response> {
  const refused = await shut(request, context);
  if (refused) return refused;
  let message: unknown;
  try {
    message = await body(request);
  } catch (error) {
    return refuse(400, error instanceof InputError ? error.message : "Not readable");
  }
  if (Array.isArray(message)) {
    const answers = (await Promise.all(message.slice(0, 20).map((m) => answer(m)))).filter(Boolean);
    return answers.length ? Response.json(answers) : new Response(null, { status: 202 });
  }
  const reply = await answer((message ?? {}) as Parameters<typeof answer>[0]);
  return reply ? Response.json(reply) : new Response(null, { status: 202 });
}

/* No stream is offered: every answer comes with its own request. */
export async function GET(request: Request, context: Context): Promise<Response> {
  return (await shut(request, context)) ?? new Response(null, { status: 405, headers: { Allow: "POST" } });
}
