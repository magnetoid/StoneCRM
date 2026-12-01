import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { PlaceholderView } from "../placeholder-view";

export const metadata: Metadata = { title: "Suppliers" };

// In the menu now, built out later (web/lib/placeholders.ts says what it will hold).
export default async function SuppliersPage() {
  await requirePage("suppliers");
  return <PlaceholderView slug="suppliers" />;
}
