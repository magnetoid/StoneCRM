import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppMenu } from "./app-menu";
import "./globals.css";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-text" });
const barlowSemi = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-title" });

export const metadata: Metadata = {
  title: { default: "Metropolis Monuments", template: "%s | Metropolis Monuments" },
  description: "Design a monument, check it against the cemetery's rules, and send it to SketchUp.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // shadcn's sidebar remembers whether it was folded in this cookie.
  const open = (await cookies()).get("sidebar_state")?.value !== "false";
  return (
    <html lang="en" className={`${barlow.variable} ${barlowSemi.variable}`}>
      <body>
        <TooltipProvider>
          <SidebarProvider defaultOpen={open}>
            <AppMenu />
            {/* A size container, so the editor's column steps measure the space beside the menu. */}
            <SidebarInset className="@container min-w-0">{children}</SidebarInset>
          </SidebarProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
