import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { PlaceholderView } from "../placeholder-view";

export const metadata: Metadata = { title: "Designs" };

// In the menu now, built out later (web/lib/placeholders.ts says what it will hold).
export default async function DesignsPage() {
  await requirePage("designs");
  return <PlaceholderView slug="designs" />;
}
