import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getUser } from "../lib/auth/guard.ts";
import { ROLES } from "../lib/crm/dashboard.ts";
import { AppMenu } from "./app-menu";
import "./globals.css";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-text" });
const barlowSemi = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-title" });

export const metadata: Metadata = {
  title: { default: "StoneCRM", template: "%s | StoneCRM" },
  description: "Metropolis Monuments' CRM: design a monument, check it against the cemetery's rules, and send it to SketchUp.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // shadcn's sidebar remembers whether it was folded in this cookie.
  const open = (await cookies()).get("sidebar_state")?.value !== "false";
  const user = await getUser();
  const fonts = `${barlow.variable} ${barlowSemi.variable}`;
  // Signed out, the only page that renders is /login, which stands alone without the menu.
  if (!user) {
    return (
      <html lang="en" className={fonts}>
        <body>{children}</body>
      </html>
    );
  }
  const roleLabel = ROLES.find((r) => r.id === user.role)?.label ?? "";
  return (
    <html lang="en" className={fonts}>
      <body>
        <TooltipProvider>
          <SidebarProvider defaultOpen={open}>
            <AppMenu name={user.name} role={user.role} roleLabel={roleLabel} />
            {/* A size container, so the editor's column steps measure the space beside the menu. */}
            <SidebarInset className="@container min-w-0">{children}</SidebarInset>
          </SidebarProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
