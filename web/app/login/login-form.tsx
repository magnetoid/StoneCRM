"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandMark } from "../brand-mark";
import { sendLink, sendReset, signIn, type SignInState } from "./actions";

const BAD_LINK = "That link has been used or is too old. Ask for a new one.";

const RESET_DONE = "Your new password is saved. Sign in with it.";

export function LoginForm({ next, links, badLink, resetDone }: { next: string; links: boolean; badLink: boolean; resetDone: boolean }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, null);
  const [linkState, linkAction, sending] = useActionState<SignInState, FormData>(sendLink, null);
  const [resetState, resetAction, resetting] = useActionState<SignInState, FormData>(sendReset, null);
  const busy = pending || sending || resetting;
  // The newest answer is the one from the button pressed last; each press clears nothing, so show in this order.
  const said = resetState ?? linkState ?? state;
  const error = said && "error" in said ? said.error : !said && badLink ? BAD_LINK : null;
  const sent = said && "sent" in said ? said.sent : !said && resetDone ? RESET_DONE : null;
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <BrandMark className="mb-1 size-9" />
        <CardTitle className="font-heading text-[1.375rem] font-semibold">StoneRM</CardTitle>
        <CardDescription>
          {links
            ? "Sign in with your email and password, or ask for a sign-in link by email."
            : "Sign in with the email and password the owner gave you."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid gap-4">
          <input type="hidden" name="next" value={next} />
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="username" required autoFocus />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" />
          </div>
          {error && (
            <p role="alert" className="text-[0.875rem] text-destructive">
              {error}
            </p>
          )}
          {sent && (
            <p role="status" className="text-[0.875rem] text-muted-foreground">
              {sent}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {pending ? "Signing in" : "Sign in"}
          </Button>
          {links && (
            <Button type="submit" variant="outline" formAction={linkAction} disabled={busy}>
              {sending ? "Sending the link" : "Email me a sign-in link"}
            </Button>
          )}
          {links && (
            <Button type="submit" variant="link" formAction={resetAction} disabled={busy} className="justify-self-start px-0">
              {resetting ? "Sending the link" : "Forgot your password?"}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
