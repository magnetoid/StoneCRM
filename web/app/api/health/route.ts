// For Coolify's health check: answers "ok" without a session, and says nothing else.
export const dynamic = "force-dynamic";

export function GET(): Response {
  return new Response("ok");
}
