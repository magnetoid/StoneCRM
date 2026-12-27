"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandMark } from "../brand-mark";
import { choosePassword, type ResetState } from "./actions";

export function ResetForm({ token, min }: { token: string; min: number }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(choosePassword, null);
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <BrandMark className="mb-1 size-9" />
        <CardTitle className="font-heading text-[1.375rem] font-semibold">Choose a new password</CardTitle>
        <CardDescription>
          {token
            ? `At least ${min} characters. Saving it signs every device out of your account.`
            : "This link has been used or is too old. Ask for a new one on the sign-in page."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {token ? (
          <form action={action} className="grid gap-4">
            <input type="hidden" name="token" value={token} />
            <div className="grid gap-1.5">
              <Label htmlFor="next">New password</Label>
              <Input id="next" name="next" type="password" autoComplete="new-password" minLength={min} required autoFocus />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="again">New password again</Label>
              <Input id="again" name="again" type="password" autoComplete="new-password" minLength={min} required />
            </div>
            {state?.error && (
              <p role="alert" className="text-[0.875rem] text-destructive">
                {state.error}
              </p>
            )}
            <Button type="submit" disabled={pending}>
              {pending ? "Saving" : "Save password"}
            </Button>
          </form>
        ) : (
          <Button variant="outline" render={<Link href="/login" />}>
            Back to sign in
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
