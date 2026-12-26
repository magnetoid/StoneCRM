// The records behind the CRM's pages beside the jobs and containers (dashboard.ts): what the database
// supplies, and what the invented sample (scripts/demo/) stands in with. Types only.

export type LeadSource = "Marketing visit" | "Referral" | "Website" | "Walk-in" | "Funeral director";
export type Appointment = { date: string; time: string; kind: "Yard visit" | "Home visit" | "Concept review" };
/** `amountCents` is left out for roles without money (`enquiriesFor`). */
export type Proposal = { what: string; sent: string; amountCents?: number };

/**
 * A lead: a family who asked about a monument and hasn't signed yet. `standing` is how far it has got:
 * new (to call back), called, an appointment booked, or a proposal sent and waiting. Only an
 * appointment lead has an `appointment`, only a proposal lead a `proposal`.
 */
export type Enquiry = {
  id: string;
  family: string;
  contact: string;
  phone: string;
  since: string;
  note: string;
  source: LeadSource;
  standing: "new" | "called" | "appointment" | "proposal";
  appointment?: Appointment;
  proposal?: Proposal;
};

export type StockItem = {
  id: string;
  kind: string;
  material: string;
  /** Width, depth and height in millimetres, for slabs and blanks. */
  sizeMm?: [number, number, number];
  onHand: number;
  onOrder: number;
  /** The jobs this stock is set aside for (job ids). */
  setAsideFor: string[];
};

export type Supplier = {
  id: string;
  name: string;
  supplies: string;
  place: string;
  contact: string;
  phone: string;
  email: string;
  /** Usual weeks from order to delivery. */
  leadWeeks: number;
  /** Orders open with them now. */
  onOrder: number;
};

export type Note = { date: string; by: "Owner" | "Office" | "Drafter" | "Site" | "Production"; text: string };

/** What a job record holds beyond its tracks: who the grave is for, the stone and pieces, staff notes. */
export type JobDetail = {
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
