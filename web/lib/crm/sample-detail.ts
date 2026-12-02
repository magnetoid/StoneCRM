// What a real job record will hold and the sample jobs don't: who the grave is for, the stone and
// pieces, and staff notes. Invented, but worked out from each job's own id and dates, so it is the same
// on every load and agrees with the job's tracks. Notes never mention money: every role reads them.

import type { Job } from "./dashboard.ts";
import { givenNamesOf, type StockItem } from "./sample.ts";

export type Note = { date: string; by: "Office" | "Drafter" | "Site" | "Production"; text: string };

export type SampleDetail = {
  /** Who the grave is for. */
  deceased: string;
  died: string;
  stone: string;
  /** What the family ordered, piece by piece. */
  pieces: string[];
  lettering: string;
  /** Newest first. */
  notes: Note[];
};

const DAY = 24 * 60 * 60 * 1000;
const before = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
const pick = <T>(list: readonly T[], n: number): T => list[n % list.length];

const STONE_PARTS = ["Granite slab", "Headstone blank", "Base"];
const HEADSTONES = ["wave top", "arched", "plain", "two slabs"];
const LETTERING = ["Gold", "Silver", "Gold", "Black enamel"];
const PHOTOS = ["oval, 180 × 240 mm", "rectangle, 130 × 180 mm"];
const ICONS = ["ceramic", "mosaic", "etching"];

export function sampleDetail(job: Job, stock: StockItem[]): SampleDetail {
  const n = Number(job.id.replace(/\D/g, "")) || 0;
  const first = job.contact.split(" ")[0];

  const given = givenNamesOf(job.family).filter((g) => g !== first);
  const deceased = `${pick(given.length ? given : ["Maria", "John"], n * 7 + 3)} ${job.family}`;
  const died = before(job.contractDate, 60 + ((n * 37) % 240));

  const slabs = [...new Set(stock.filter((s) => s.kind === "Granite slab").map((s) => s.material))];
  const setAside = stock.find((s) => STONE_PARTS.includes(s.kind) && s.setAsideFor.includes(job.id));
  const stone = setAside?.material ?? pick(slabs.length ? slabs : ["Black Galaxy"], n * 5 + 1);

  const lawn = /lawn/i.test(job.section);
  const lettering = pick(LETTERING, n);
  const pieces = [
    `Headstone, ${pick(HEADSTONES, n * 3)}`,
    ...(lawn ? ["Base"] : ["Kerbing", "Ledger"]),
    `${lettering} lettering`,
    ...(job.photo.status !== "not_needed" ? [`Photo, ${pick(PHOTOS, n)}`] : []),
    ...(job.icon.status !== "not_needed" ? [`Icon, ${pick(ICONS, n)}`] : []),
    ...(/orthodox/i.test(job.section) ? ["Kandilli box"] : []),
    n % 2 ? "Two vases" : "One vase",
  ];

  const notes: Note[] = [{ date: job.contractDate, by: "Office", text: `Signed with ${first}. ${stone}, ${lettering.toLowerCase()} lettering.` }];
  const note = (date: string, by: Note["by"], text: string) => notes.push({ date, by, text });

  const d = job.drawings;
  if (d.status === "sent") note(d.since, "Drafter", `Drawings emailed to ${first}.`);
  if (d.status === "approved") note(d.since, "Office", `${first} approved the drawings.`);
  if (d.status === "changes_requested") note(d.since, "Office", `${first} would like the headstone a little taller. Back to the drafter.`);

  const m = job.measurement;
  if (m.status === "done") {
    note(m.since, "Site", m.footings ? "Measured the grave. Soft ground at the foot end: footings needed." : "Measured the grave. Ground is firm, no footings.");
  }

  const l = job.lettering;
  if (l.status === "provided") note(l.since, "Office", `${first} sent the lettering.`);
  if (l.status === "layout_sent") note(l.since, "Drafter", `Lettering layout sent to ${first}.`);
  if (l.status === "approved") note(l.since, "Office", "Lettering approved.");
  if (l.status === "changes_requested") note(l.since, "Office", `${first} wants the dates a size smaller.`);

  if (job.permit.status === "applied") note(job.permit.since, "Office", `Permit applied for at ${job.cemetery}.`);
  if (job.permit.status === "approved") note(job.permit.since, "Office", `${job.cemetery} approved the permit.`);
  if (job.order.status === "ordered") note(job.order.since, "Production", `Ordered${job.order.code ? `, code ${job.order.code}` : ""}.`);
  if (job.installation.status === "installed" && job.installation.date) {
    note(job.installation.date, "Site", `Installed. Photos sent to ${first}.`);
  }

  // Newest first; on the same day, the later step first.
  const ordered = notes
    .map((note, i) => ({ note, i }))
    .sort((a, b) => b.note.date.localeCompare(a.note.date) || b.i - a.i)
    .map((x) => x.note);
  return { deceased, died, stone, pieces, lettering, notes: ordered };
}
