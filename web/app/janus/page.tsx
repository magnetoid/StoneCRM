import type { Metadata } from "next";
import { SidebarTrigger } from "@/components/ui/sidebar";

export const metadata: Metadata = { title: "Janus" };

export default function JanusPage() {
  return (
    <header className="flex items-center gap-2 border-b border-border bg-card px-5 py-3">
      <SidebarTrigger className="-ml-1.5" />
      <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Janus</h1>
    </header>
  );
}
