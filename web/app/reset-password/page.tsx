import type { Metadata } from "next";
import { MIN_PASSWORD } from "../../lib/auth/auth.ts";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

// Shows without a session, like the sign-in page: the reset link's token is what the form sends.
// A used or expired link arrives here with an error and no token.
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; error?: string | string[] }>;
}) {
  const { token, error } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-ground px-4 py-10">
      <ResetForm token={typeof token === "string" && !error ? token : ""} min={MIN_PASSWORD} />
    </main>
  );
}
