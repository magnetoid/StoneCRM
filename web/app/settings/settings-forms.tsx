"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeName, changePassword, type SettingsResult } from "./actions";

function Said({ state }: { state: SettingsResult | null }) {
  if (!state) return null;
  return state.ok ? (
    <p role="status" className="text-[0.875rem] text-ok">
      {state.said}
    </p>
  ) : (
    <p role="alert" className="text-[0.875rem] text-destructive">
      {state.error}
    </p>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<SettingsResult | null, FormData>(changeName, null);
  return (
    <form action={action} className="grid max-w-sm gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={name} autoComplete="name" maxLength={80} required />
      </div>
      <Said state={state} />
      <Button type="submit" variant="outline" className="justify-self-start" disabled={pending}>
        {pending ? "Saving" : "Save name"}
      </Button>
    </form>
  );
}

export function PasswordForm({ min }: { min: number }) {
  const [state, action, pending] = useActionState<SettingsResult | null, FormData>(changePassword, null);
  return (
    // The key clears the three boxes after a change.
    <form action={action} key={state?.ok ? state.said : "form"} className="grid max-w-sm gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="current">Current password</Label>
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="next">New password</Label>
        <Input id="next" name="next" type="password" autoComplete="new-password" minLength={min} required />
        <p className="text-[0.8125rem] text-muted-foreground">At least {min} characters.</p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="again">New password again</Label>
        <Input id="again" name="again" type="password" autoComplete="new-password" minLength={min} required />
      </div>
      <Said state={state} />
      <Button type="submit" className="justify-self-start" disabled={pending}>
        {pending ? "Changing" : "Change password"}
      </Button>
    </form>
  );
}
