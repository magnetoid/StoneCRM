import type { Metadata } from "next";
import { relative } from "node:path";
import { Editor } from "./editor";
import { listSpecs, queueDir, repoRoot } from "../lib/specs.ts";

// Read the spec files on every request, so new brief outputs show up.
export const dynamic = "force-dynamic";

// The root layout's title template skips its own segment, so the editor names itself in full.
export const metadata: Metadata = { title: { absolute: "Editor | Metropolis Monuments" } };

export default function Page() {
  const root = repoRoot();
  const specs = listSpecs(root);
  const queue = relative(root, queueDir(root)) || ".";
  return <Editor specs={specs} queueFolder={queue} />;
}
