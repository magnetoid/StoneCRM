import type { Metadata } from "next";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { requirePage } from "../../lib/auth/guard.ts";
import { janusConfig } from "../../lib/janus/chat.ts";
import { Chat } from "./chat";

// Whether Janus is set up is read from the server's settings on each request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Janus" };

export default async function JanusPage() {
  await requirePage("janus");
  // Only whether a key is set reaches the page, never the key or the address.
  const ready = Boolean(janusConfig().apiKey);
  return (
    <div className="flex h-dvh flex-col">
      <Chat
        ready={ready}
        heading={
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ml-1.5" />
            <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Janus</h1>
          </div>
        }
      />
    </div>
  );
}
