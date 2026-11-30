// The sign-in API (better-auth): sign in, sign out, session, and the owner's account calls. It answers
// without a session because signing in is how a session starts.
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "../../../../lib/auth/server.ts";

// Built when a request arrives, not on import: the build has no database or secret.
export const GET = (request: Request) => toNextJsHandler(getAuth()).GET(request);
export const POST = (request: Request) => toNextJsHandler(getAuth()).POST(request);
