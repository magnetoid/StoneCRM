import { relative } from "node:path";
import { Editor } from "./editor";
import { listSpecs, queueDir, repoRoot } from "../lib/specs.ts";

// Read the spec files on every request, so new brief outputs show up.
export const dynamic = "force-dynamic";

export default function Page() {
  const root = repoRoot();
  const specs = listSpecs(root);
  const queue = relative(root, queueDir(root)) || ".";
  return <Editor specs={specs} queueFolder={queue} />;
}
