"use client";

// Signing up a job, from an enquiry or from scratch. A sample: it checks what it can and then says that
// nothing was saved. Saving comes with the CRM's database (step 2).

import { useState, type ComponentProps, type ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { newJobProblems, type NewJob } from "../../../lib/crm/new-job.ts";
import type { Enquiry } from "../../../lib/crm/sample.ts";
import { SampleShell } from "../../sample-shell";

const METHODS = ["Xero", "Bank transfer", "Card", "Cash"];
const LETTERING = ["Gold", "Silver", "Black enamel", "Other"];

const empty = (today: string): NewJob => ({
  family: "",
  contact: "",
  phone: "",
  email: "",
  deceased: "",
  died: "",
  cemetery: "",
  section: "",
  grave: "",
  stone: "",
  pieces: "",
  lettering: "Gold",
  contractDate: today,
  price: "",
  deposit: "",
  method: "Xero",
});

export function NewJobForm({
  enquiries,
  cemeteries,
  stones,
  today,
}: {
  enquiries: Enquiry[];
  cemeteries: string[];
  stones: string[];
  today: string;
}) {
  const [form, setForm] = useState<NewJob>(() => empty(today));
  const [from, setFrom] = useState("");
  const [checked, setChecked] = useState<string[] | null>(null);
  const set = (field: keyof NewJob) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setChecked(null);
  };

  function startFrom(id: string) {
    setFrom(id);
    setChecked(null);
    const enquiry = enquiries.find((e) => e.id === id);
    setForm((f) =>
      enquiry
        ? { ...f, family: enquiry.family, contact: enquiry.contact, phone: enquiry.phone }
        : { ...empty(today) },
    );
  }

  const field = (id: keyof NewJob, label: string, input: ReactNode) => (
    <div className="grid gap-1.5">
      <Label htmlFor={`new-${id}`}>{label}</Label>
      {input}
    </div>
  );
  const text = (id: keyof NewJob, label: string, props: ComponentProps<typeof Input> = {}) =>
    field(id, label, <Input id={`new-${id}`} value={form[id]} onChange={set(id)} autoComplete="off" {...props} />);
  const choose = (id: keyof NewJob, label: string, options: string[], placeholder?: string) =>
    field(
      id,
      label,
      <NativeSelect id={`new-${id}`} value={form[id]} onChange={set(id)} className="w-full">
        {placeholder !== undefined && <NativeSelectOption value="">{placeholder}</NativeSelectOption>}
        {options.map((o) => (
          <NativeSelectOption key={o} value={o}>
            {o}
          </NativeSelectOption>
        ))}
      </NativeSelect>,
    );

  return (
    <SampleShell
      title="New job"
      back={{ href: "/jobs", label: "Jobs" }}
      intro="Sign up a job once the family has signed the contract. Start from an enquiry to fill in who they are."
    >
      <form
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setChecked(newJobProblems(form));
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Start from an enquiry</CardTitle>
            <CardDescription>Families who asked about a monument and haven&apos;t signed yet.</CardDescription>
          </CardHeader>
          <CardContent className="max-w-[28rem]">
            <div className="grid gap-1.5">
              <Label htmlFor="new-from">Enquiry</Label>
              <NativeSelect id="new-from" value={from} onChange={(e) => startFrom(e.target.value)} className="w-full">
                <NativeSelectOption value="">None, a new family</NativeSelectOption>
                {enquiries.map((e) => (
                  <NativeSelectOption key={e.id} value={e.id}>
                    {e.contact}: {e.note}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </CardContent>
        </Card>

        <div className="grid items-start gap-5 @min-[980px]:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Client</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 @min-[640px]:grid-cols-2">
              {text("family", "Family name")}
              {text("contact", "Who to talk to")}
              {text("phone", "Phone", { type: "tel" })}
              {text("email", "Email", { type: "email" })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Grave</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 @min-[640px]:grid-cols-2">
              {text("deceased", "In memory of")}
              {text("died", "Date of death", { type: "date", max: today })}
              {choose("cemetery", "Cemetery", cemeteries, "Choose")}
              {text("section", "Section")}
              {text("grave", "Grave number")}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Monument</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 @min-[640px]:grid-cols-2">
              {choose("stone", "Stone", stones, "Not chosen yet")}
              {choose("lettering", "Lettering", LETTERING)}
              <div className="@min-[640px]:col-span-2">
                {field(
                  "pieces",
                  "What they ordered",
                  <Textarea id="new-pieces" value={form.pieces} onChange={set("pieces")} placeholder="Headstone, kerbing, two vases, photo…" />,
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contract and deposit</CardTitle>
              <CardDescription>Dollars, including GST.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 @min-[640px]:grid-cols-2">
              {text("contractDate", "Signed on", { type: "date", max: today })}
              {text("price", "Price", { inputMode: "decimal", placeholder: "12,500" })}
              {text("deposit", "Deposit paid", { inputMode: "decimal", placeholder: "2,500" })}
              {choose("method", "Paid by", METHODS)}
            </CardContent>
          </Card>
        </div>

        {checked && checked.length > 0 && (
          <Alert variant="destructive">
            <AlertTitle>Some things to fix first</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-5">
                {checked.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        {checked && checked.length === 0 && (
          <Alert>
            <AlertTitle>Everything needed is there</AlertTitle>
            <AlertDescription>
              Nothing was saved: this is sample data. Jobs are saved once the CRM has its database.
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit">Create job</Button>
          <span className="text-[0.8125rem] text-muted-foreground">A sample: it checks the form and keeps nothing.</span>
        </div>
      </form>
    </SampleShell>
  );
}
