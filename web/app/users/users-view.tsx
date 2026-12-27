"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROLES } from "../../lib/crm/dashboard.ts";
import type { Result, StaffMember } from "../../lib/auth/users.ts";
import { ToneBadge } from "../tone";
import { addPerson, updateActive, updatePassword, updateRole } from "./actions";
import { PageHeader } from "../page-header";

function RoleOptions() {
  return ROLES.map((r) => (
    <NativeSelectOption key={r.id} value={r.id}>
      {r.label}
    </NativeSelectOption>
  ));
}

export function UsersView({ staff, ownId, mail }: { staff: StaffMember[]; ownId: string; mail: boolean }) {
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startChange] = useTransition();
  const [passwordFor, setPasswordFor] = useState<StaffMember | null>(null);

  function change(run: () => Promise<Result>) {
    setNotice(null);
    startChange(async () => {
      const result = await run();
      if (!result.ok) setNotice(result.error);
    });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <PageHeader>
        <SidebarTrigger className="-ml-1.5" />
        <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Users</h1>
      </PageHeader>

      <div className="mx-auto flex w-full max-w-[64rem] flex-col gap-5 px-5 py-5 @max-[760px]:px-4">
        <p className="text-[0.875rem] text-muted-foreground">
          Everyone who can sign in, and their role. A turned-off account can&apos;t sign in; it stays on this list
          and can be turned on again.
        </p>

        <Card>
          <CardHeader>
            <CardTitle>Staff</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            {notice && (
              <p role="alert" className="text-[0.875rem] text-destructive">
                {notice}
              </p>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">
                      {s.name}
                      {s.id === ownId && <span className="text-muted-foreground"> (you)</span>}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{s.email}</TableCell>
                    <TableCell>
                      <NativeSelect
                        aria-label={`Role for ${s.name}`}
                        value={s.role}
                        disabled={pending}
                        onChange={(e) => change(() => updateRole(s.id, e.target.value))}
                      >
                        <RoleOptions />
                      </NativeSelect>
                    </TableCell>
                    <TableCell>
                      <ToneBadge tone={s.active ? "good" : "muted"}>{s.active ? "Active" : "Turned off"}</ToneBadge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => setPasswordFor(s)}>
                          Set password
                        </Button>
                        {s.id !== ownId && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={pending}
                            onClick={() => change(() => updateActive(s.id, !s.active))}
                          >
                            {s.active ? "Turn off" : "Turn on"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <AddPerson mail={mail} />
      </div>

      <SetPassword person={passwordFor} onClose={() => setPasswordFor(null)} />
    </div>
  );
}

function AddPerson({ mail }: { mail: boolean }) {
  const [state, action, pending] = useActionState<Result | null, FormData>(addPerson, null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Add a person</CardTitle>
        <CardDescription>
          {mail
            ? "They get an email saying the account is ready, without the password: they set their own from the sign-in page. Passwords need at least 12 characters."
            : "Give them the email and password yourself; the app sends no emails yet. Passwords need at least 12 characters."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid gap-4 @min-[720px]:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="add-name">Name</Label>
            <Input id="add-name" name="name" required autoComplete="off" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="add-email">Email</Label>
            <Input id="add-email" name="email" type="email" required autoComplete="off" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="add-role">Role</Label>
            <NativeSelect id="add-role" name="role" defaultValue="office" className="w-full">
              <RoleOptions />
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="add-password">Password</Label>
            <Input id="add-password" name="password" type="password" minLength={12} required autoComplete="new-password" />
          </div>
          <div className="flex items-center gap-3 @min-[720px]:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Adding" : "Add person"}
            </Button>
            {state && (
              <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-[0.875rem]" : "text-[0.875rem] text-destructive"}>
                {state.ok ? "Added. They can sign in now." : state.error}
              </p>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function SetPassword({ person, onClose }: { person: StaffMember | null; onClose: () => void }) {
  const [state, action, pending] = useActionState<Result | null, FormData>(async (previous, form) => {
    const result = await updatePassword(previous, form);
    if (result.ok) onClose();
    return result;
  }, null);
  return (
    <Dialog open={person !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {person && (
          <form action={action} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Set a password for {person.name}</DialogTitle>
              <DialogDescription>Tell them the new password yourself. It needs at least 12 characters. They are told by email that it changed, when mail is on.</DialogDescription>
            </DialogHeader>
            <input type="hidden" name="userId" value={person.id} />
            <div className="grid gap-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" name="password" type="password" minLength={12} required autoComplete="new-password" />
            </div>
            {state && !state.ok && (
              <p role="alert" className="text-[0.875rem] text-destructive">
                {state.error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving" : "Save password"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
