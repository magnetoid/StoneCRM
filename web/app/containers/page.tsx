import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { PlaceholderView } from "../placeholder-view";

export const metadata: Metadata = { title: "Containers" };

// In the menu now, built out later (web/lib/placeholders.ts says what it will hold).
export default async function ContainersPage() {
  await requirePage("containers");
  return <PlaceholderView slug="containers" />;
}
