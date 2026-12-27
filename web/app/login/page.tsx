import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "../../lib/auth/guard.ts";
import { mailIsSet } from "../../lib/mail.ts";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

// The one page that shows without a session. Someone already signed in goes to their dashboard.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; link?: string | string[]; error?: string | string[]; reset?: string | string[] }> }) {
  if (await getUser()) redirect("/dashboard");
  const { next, link, error, reset } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-ground px-4 py-10">
      <LoginForm
        next={typeof next === "string" ? next : ""}
        links={mailIsSet()}
        badLink={link === "bad" && error !== undefined}
        resetDone={reset === "done"}
      />
    </main>
  );
}
