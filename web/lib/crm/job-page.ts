// One job, and one family, in full: the rows behind /jobs/<id> and /clients/<family>. The jobs reach
// here through dataFor(role, …), so for roles without money every price and payment is 0.

import { balance, type Container, type CrmData, type Job } from "./dashboard.ts";
import { formatDate, jobStep, sampleEmail } from "./pages.ts";

export type TrackRow = { label: string; status: string; since?: string };
export type Event = { date: string; what: string };

/** "changes_requested" → "Changes requested". */
const words = (status: string) => status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");

const box = (job: Job, data: CrmData) => data.containers.find((c) => c.number === job.container);

/** Where a container stands, in words. */
const CONTAINER_STATUS: Record<Container["status"], string> = { loading: "not yet shipped", shipped: "at sea", customs: "with customs", arrived: "arrived" };

/** Each production track: where it stands and the day it got there. */
export function jobTracks(job: Job, data: CrmData): TrackRow[] {
  const container = box(job, data);
  const m = job.measurement;
  return [
    { label: "Drawings", status: words(job.drawings.status), since: job.drawings.since },
    { label: "Lettering", status: words(job.lettering.status), since: job.lettering.since },
    { label: "Photo", status: words(job.photo.status), since: job.photo.since },
    { label: "Icon", status: words(job.icon.status), since: job.icon.since },
    {
      label: "Site measurement",
      status:
        m.status === "done"
          ? m.footings ? "Done, footings needed" : "Done, no footings"
          : m.booked ? `To do, visit booked for ${formatDate(m.booked)}` : "To do",
      since: m.since,
    },
    { label: "Permit", status: job.permit.status === "applied" ? "Applied for" : words(job.permit.status), since: job.permit.since },
    {
      label: "Order",
      status: job.order.status === "ordered" ? `Ordered${job.order.code ? `, ${job.order.code}` : ""}` : "Not ordered",
      since: job.order.since,
    },
    { label: "Container", status: container ? `No. ${container.number}, ${CONTAINER_STATUS[container.status]}` : "Not yet", since: container?.since },
    { label: "Installation", status: words(job.installation.status), since: job.installation.date },
  ];
}

const DRAWINGS: Partial<Record<Job["drawings"]["status"], string>> = {
  sent: "Drawings sent to the family",
  approved: "Drawings approved",
  changes_requested: "Changes asked for on the drawings",
};
const LETTERING: Partial<Record<Job["lettering"]["status"], string>> = {
  provided: "Lettering received",
  layout_sent: "Lettering layout sent",
  approved: "Lettering approved",
  changes_requested: "Changes asked for on the lettering",
};
const ITEM_DONE = ["ordered", "received", "sent_for_approval", "approved"];

/**
 * What happened, newest first, from the contract on; and what is booked. The sample keeps only the last
 * change on each track, so this is each track's latest step, not every step.
 */
export function jobTimeline(job: Job, data: CrmData, today: string): { timeline: Event[]; coming: Event[] } {
  const events: Event[] = [{ date: job.contractDate, what: "Contract signed" }];
  const at = (date: string, what?: string) => what && events.push({ date, what });

  at(job.drawings.since, DRAWINGS[job.drawings.status]);
  at(job.lettering.since, LETTERING[job.lettering.status]);
  for (const [name, track] of [["Photo", job.photo], ["Icon", job.icon]] as const) {
    if (ITEM_DONE.includes(track.status)) at(track.since, `${name} ${words(track.status).toLowerCase()}`);
  }
  if (job.measurement.status === "done") at(job.measurement.since, job.measurement.footings ? "Site measured, footings needed" : "Site measured");
  if (job.permit.status !== "not_applied") at(job.permit.since, job.permit.status === "applied" ? "Permit applied for" : "Permit approved");
  if (job.order.status === "ordered") at(job.order.since, `Ordered from China${job.order.code ? ` (${job.order.code})` : ""}`);
  const container = box(job, data);
  if (container) at(container.since, `Container ${container.number} ${CONTAINER_STATUS[container.status]}`);

  const coming: Event[] = [];
  const visit = job.measurement.status === "to_do" ? job.measurement.booked : undefined;
  if (visit) (visit >= today ? coming : events).push({ date: visit, what: "Site visit booked" });
  const { status, date } = job.installation;
  if (status === "installed" && date) at(date, "Installed");
  if (status === "scheduled" && date) (date >= today ? coming : events).push({ date, what: "Installation booked" });

  coming.sort((a, b) => a.date.localeCompare(b.date));
  // Newest first; on the same day, the later step first.
  const timeline = events
    .map((event, i) => ({ event, i }))
    .sort((a, b) => b.event.date.localeCompare(a.event.date) || b.i - a.i)
    .map((x) => x.event);
  return { timeline, coming };
}

export function jobPage(data: CrmData, id: string, today: string) {
  const job = data.jobs.find((j) => j.id === id);
  if (!job) return null;
  return { job, step: jobStep(job, data, today), tracks: jobTracks(job, data), ...jobTimeline(job, data, today) };
}

/** A family's address: "Haddad-Nasr" → "haddad-nasr". Each family name is one family. */
export const clientSlug = (family: string) =>
  family
    .toLowerCase()
    .replace(/[^a-z]+/g, "-")
    .replace(/^-|-$/g, "");

export function clientPage(data: CrmData, slug: string, today: string) {
  const jobs = data.jobs.filter((j) => clientSlug(j.family) === slug).sort((a, b) => b.contractDate.localeCompare(a.contractDate));
  if (!jobs.length) return null;
  const [newest] = jobs;
  return {
    family: newest.family,
    contact: newest.contact,
    phone: newest.phone,
    email: sampleEmail(newest.contact),
    jobs: jobs.map((job) => ({ job, step: jobStep(job, data, today) })),
    balanceCents: jobs.filter((j) => j.stage !== "cancelled").reduce((s, j) => s + Math.max(0, balance(j)), 0),
    payments: jobs.flatMap((job) => job.payments.map((p) => ({ ...p, job }))).sort((a, b) => b.date.localeCompare(a.date)),
  };
}
