// Next 16's proxy (formerly middleware) runs before every page and route. It only checks whether a
// session cookie is there; each page, route and action then checks the session itself.

import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { gate } from "./lib/auth/gate.ts";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const result = gate(pathname, Boolean(getSessionCookie(request)));
  if (result === "pass") return NextResponse.next();
  if (result === "unauthorized") return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

// Everything except Next's own files and files with an extension (icons, fonts, images).
export const config = { matcher: ["/((?!_next/|.*\\.[^/]+$).*)"] };
