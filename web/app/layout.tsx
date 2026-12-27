import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Geist } from "next/font/google";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getUser } from "../lib/auth/guard.ts";
import { ROLES } from "../lib/crm/dashboard.ts";
import { AppMenu } from "./app-menu";
import { UserMenu } from "./user-menu";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: { default: "StoneRM", template: "%s | StoneRM" },
  description: "Metropolis Monuments' CRM: design a monument, check it against the cemetery's rules, and send it to SketchUp.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // shadcn's sidebar remembers whether it was folded in this cookie.
  const open = (await cookies()).get("sidebar_state")?.value !== "false";
  const user = await getUser();
  const fonts = geist.variable;
  // Signed out, the only page that renders is /login, which stands alone without the menu. A browser
  // holding an expired sign-in still gets as far as a page's loading outline before it is sent to
  // sign in, and that outline has the menu's button, so the menu's provider is here too.
  if (!user) {
    return (
      <html lang="en" className={fonts}>
        <body>
          <TooltipProvider>
            <SidebarProvider defaultOpen={false} className="block">{children}</SidebarProvider>
          </TooltipProvider>
        </body>
      </html>
    );
  }
  const roleLabel = ROLES.find((r) => r.id === user.role)?.label ?? "";
  return (
    <html lang="en" className={fonts}>
      <body>
        <TooltipProvider>
          <SidebarProvider defaultOpen={open}>
            <AppMenu role={user.role} />
            {/* A size container, so the editor's column steps measure the space beside the menu. */}
            <SidebarInset className="@container min-w-0 bg-ground">
              <UserMenu name={user.name} email={user.email} roleLabel={roleLabel} />
              {children}
            </SidebarInset>
          </SidebarProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
