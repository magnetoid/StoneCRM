import { describe, expect, it } from "vitest";
import { gate } from "../web/lib/auth/gate.ts";

describe("the door every request passes", () => {
  it("sends a visitor without a session to sign in, and refuses the API", () => {
    for (const path of ["/", "/dashboard", "/users", "/library/x", "/loginx"]) expect(gate(path, false), path).toBe("login");
    for (const path of ["/api/janus/chat", "/api/healthz"]) expect(gate(path, false), path).toBe("unauthorized");
  });

  it("lets anyone reach the sign-in page, the sign-in API and the health check", () => {
    for (const path of ["/login", "/api/auth/sign-in/email", "/api/health"]) expect(gate(path, false), path).toBe("pass");
  });

  it("lets a request with a session cookie through, for the page itself to check", () => {
    for (const path of ["/", "/dashboard", "/users", "/api/janus/chat", "/login"]) expect(gate(path, true), path).toBe("pass");
  });
});
