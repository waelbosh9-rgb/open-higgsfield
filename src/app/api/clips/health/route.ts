/* For the host's health check. Says nothing about what is inside. */
export function GET(): Response {
  return new Response("ok");
}
