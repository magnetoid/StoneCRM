import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { PlaceholderView } from "../placeholder-view";

export const metadata: Metadata = { title: "Cemeteries" };

// In the menu now, built out later (web/lib/placeholders.ts says what it will hold).
export default async function CemeteriesPage() {
  await requirePage("cemeteries");
  return <PlaceholderView slug="cemeteries" />;
}
