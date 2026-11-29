import type { NextConfig } from "next";
import { resolve } from "node:path";

// The page imports spec/ and rules/ from the repository root, so that is
// Turbopack's root. Set here because a package-lock.json further up (outside
// the repository) would otherwise be a candidate.
const config: NextConfig = {
  reactStrictMode: true,
  turbopack: { root: resolve(import.meta.dirname, "..") },
};

export default config;
