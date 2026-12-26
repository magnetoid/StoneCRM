import { describe, expect, it } from "vitest";
import { dashboard, type Job } from "../web/lib/crm/dashboard.ts";
import { stageTone } from "../web/lib/crm/pages.ts";

const TODAY = "2026-11-30";

/** A job with nothing left to do for anyone, changed field by field in each test. */
function job(id: string, change: Partial<Job> = {}): Job {
  return {
    id,
    family: id,
    contact: "Contact",
    phone: "0400 000 000",
    clientId: id,
    email: "contact@example.com",
    cemetery: "Rookwood",
    section: "Orthodox 6",
    grave: "12",
    stage: "active",
    contractDate: "2026-06-01",
    priceCents: 20_000_00,
    payments: [{ amountCents: 20_000_00, date: "2026-06-01", method: "Xero" }],
    drawings: { status: "approved", since: "2026-06-10" },
    lettering: { status: "approved", since: "2026-06-20" },
    photo: { status: "not_needed", since: "2026-06-01" },
    icon: { status: "not_needed", since: "2026-06-01" },
    measurement: { status: "done", since: "2026-06-05", footings: false },
    permit: { status: "approved", since: "2026-07-01" },
    order: { status: "ordered", since: "2026-07-02", code: "TAN-260702-01" },
    installation: { status: "not_scheduled" },
    ...change,
  };
}

/** Installed on 1 October and not paid: overdue by the end of November. */
const unpaid = (id: string) =>
  job(id, { stage: "installed", payments: [], installation: { status: "installed", date: "2026-10-01" } });

const tone = (role: Parameters<typeof dashboard>[0], id: string, jobs: Job[]) =>
  dashboard(role, { jobs, containers: [] }, TODAY).figures.find((f) => f.id === id)?.tone;

describe("colours that say something", () => {
  it("colours a job's stage: amber while chasing payment, green when done, grey when cancelled", () => {
    expect(stageTone("active", true)).toBeUndefined();
    expect(stageTone("installed", true)).toBe("warn");
    expect(stageTone("completed", true)).toBe("good");
    expect(stageTone("cancelled", true)).toBe("muted");
  });

  it("shows an installed job as done to the roles that don't see payments", () => {
    expect(stageTone("installed", false)).toBe("good");
  });

  it("marks the owner's overdue payments red, only when there are some", () => {
    expect(tone("owner", "overdue", [unpaid("a")])).toBe("bad");
    expect(tone("owner", "overdue", [job("b")])).toBeUndefined();
  });

  it("marks the office's payments to chase amber, only when there are some", () => {
    expect(tone("office", "payments-to-chase", [unpaid("a")])).toBe("warn");
    expect(tone("office", "payments-to-chase", [job("b")])).toBeUndefined();
  });
});
