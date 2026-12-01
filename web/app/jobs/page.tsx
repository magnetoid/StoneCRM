import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { PlaceholderView } from "../placeholder-view";

export const metadata: Metadata = { title: "Jobs" };

// In the menu now, built out later (web/lib/placeholders.ts says what it will hold).
export default async function JobsPage() {
  await requirePage("jobs");
  return <PlaceholderView slug="jobs" />;
}
