import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The database tests start an in-memory Postgres (PGlite) for each test. On a busy machine that
// takes far longer than vitest's 5 s per test and 10 s per hook, and the Docker build runs these
// tests, so a busy server would fail a deploy. The limits only matter when something is slow.
export default defineConfig({
  // The app's `@/…` imports, for tests that render a view (as tsconfig.json maps them).
  resolve: { alias: { "@": fileURLToPath(new URL("./web", import.meta.url)) } },
  test: {
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
