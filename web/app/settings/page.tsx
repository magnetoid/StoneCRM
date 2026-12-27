import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MIN_PASSWORD } from "../../lib/auth/auth.ts";
import { requirePage } from "../../lib/auth/guard.ts";
import { can } from "../../lib/auth/roles.ts";
import { ROLES } from "../../lib/crm/dashboard.ts";
import { mailIsSet } from "../../lib/mail.ts";
import { FactsCard, SampleShell, TextLink } from "../sample-shell";
import { NameForm, PasswordForm } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

// Each person's own settings: their name and password. The owner also sees how the app is set up.
export default async function SettingsPage() {
  const user = await requirePage("settings");
  const roleLabel = ROLES.find((r) => r.id === user.role)?.label ?? user.role;
  return (
    <SampleShell title="Settings" intro="Your own account. Only the owner can change an email or a role.">
      <div className="grid gap-4 @min-[900px]:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your account</CardTitle>
            <CardDescription>
              {user.email} · {roleLabel}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NameForm name={user.name} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>Changing it signs your other devices out.</CardDescription>
          </CardHeader>
          <CardContent>
            <PasswordForm min={MIN_PASSWORD} />
          </CardContent>
        </Card>
        {can(user.role, "users") && (
          <FactsCard
            title="The app"
            rows={[
              ["Staff accounts", <TextLink key="users" href="/users">Users</TextLink>],
              [
                "Sign-in links by email",
                mailIsSet() ? "On" : "Off: the mail settings are not all set on the server",
              ],
            ]}
          />
        )}
      </div>
    </SampleShell>
  );
}
