// The first check on every request (web/proxy.ts): without a session cookie, only the sign-in page,
// the sign-in API and the health check answer. A cookie only gets a request as far as the page, route
// or action, which checks the session itself (web/lib/auth/guard.ts).

export const PUBLIC_PATHS: readonly string[] = ["/login", "/api/health"];
const PUBLIC_PREFIXES: readonly string[] = ["/api/auth/"];

export type GateResult = "pass" | "login" | "unauthorized";

export function gate(pathname: string, hasSessionCookie: boolean): GateResult {
  if (hasSessionCookie) return "pass";
  if (PUBLIC_PATHS.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return "pass";
  return pathname === "/api" || pathname.startsWith("/api/") ? "unauthorized" : "login";
}
