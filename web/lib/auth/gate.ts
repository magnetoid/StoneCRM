// The first check on every request (web/proxy.ts): without a session cookie, only the sign-in page,
// the new-password page, the sign-in API and the health check answer. A cookie only gets a request as far as the page, route
// or action, which checks the session itself (web/lib/auth/guard.ts).

export const PUBLIC_PATHS: readonly string[] = ["/login", "/reset-password", "/api/health"];
const PUBLIC_PREFIXES: readonly string[] = ["/api/auth/"];

export type GateResult = "pass" | "login" | "unauthorized";

export function gate(pathname: string, hasSessionCookie: boolean): GateResult {
  if (hasSessionCookie) return "pass";
  if (PUBLIC_PATHS.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return "pass";
  return pathname === "/api" || pathname.startsWith("/api/") ? "unauthorized" : "login";
}

/**
 * Where to go after signing in: the page the person asked for, if it is a path on this site, else the
 * dashboard. Anything that a browser could read as another site (//host, /\host, a tab or line break
 * that it would drop) is refused, and so is the sign-in page itself.
 */
export function safeNext(value: unknown): string {
  const home = "/dashboard";
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return home;
  if (/[\\\s\u0000-\u001f\u007f]/.test(value)) return home;
  if (value === "/login" || value.startsWith("/login?") || value.startsWith("/login/")) return home;
  return value;
}
