// The CRM's records (docs/superpowers/specs/2026-12-26-real-records-design.md). A stage on the line, a
// balance, a count or "days waiting" is worked out from these, never stored. Money is whole cents, days
// are "YYYY-MM-DD", and nothing is deleted, so the foreign keys restrict deletes.
//
// `number` is the running number people read (C-0001, J-0001…). `seq` only keeps rows in the order they
// were written, where nothing else about them says it.

import { sql } from "drizzle-orm";
import { boolean, check, date, integer, pgTable, primaryKey, serial, text, timestamp, type AnyPgColumn } from "drizzle-orm/pg-core";
import { created, updated, user } from "./auth-schema.ts";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const runningNumber = () => serial("number").notNull().unique();
const day = (name: string) => date(name, { mode: "string" });

/** A check that a column holds one of `values` (an empty column passes). */
const oneOf = (name: string, column: AnyPgColumn, values: readonly string[]) =>
  check(name, sql`${column} in (${sql.raw(values.map((value) => `'${value}'`).join(", "))})`);

// The values each status column may hold.
const ITEM_STATUSES = ["not_needed", "to_order", "ordered", "received", "sent_for_approval", "approved"] as const;
const JOB_STAGE = ["active", "installed", "completed", "cancelled"] as const;
const JOB_DRAWINGS_STATUS = ["not_started", "sent", "approved", "changes_requested"] as const;
const JOB_LETTERING_STATUS = ["waiting", "provided", "layout_sent", "approved", "changes_requested"] as const;
const JOB_MEASUREMENT_STATUS = ["to_do", "done"] as const;
const JOB_PERMIT_STATUS = ["not_applied", "applied", "approved"] as const;
const JOB_ORDER_STATUS = ["not_ordered", "ordered"] as const;
const JOB_INSTALLATION_STATUS = ["not_scheduled", "scheduled", "installed"] as const;
const JOB_MAKING_STATUS = ["tender", "accepted", "working"] as const;
const JOB_ICON_KIND = ["ceramic", "mosaic", "etching"] as const;
const JOB_PAYMENT_ROUTE = ["xero", "cash", "part_cash"] as const;
const LEAD_SOURCE = ["Marketing visit", "Referral", "Website", "Walk-in", "Funeral director"] as const;
const LEAD_STANDING = ["new", "called", "appointment", "proposal", "won", "lost"] as const;
const APPOINTMENT_KIND = ["Yard visit", "Home visit", "Concept review"] as const;
const APPOINTMENT_STATE = ["coming", "done", "cancelled"] as const;
const PROPOSAL_STATE = ["pending", "accepted", "declined"] as const;
const NOTE_AUTHOR_ROLE = ["owner", "office", "drafter", "site", "production"] as const;
const CONTAINER_STATUS = ["planning", "confirmed", "shipped", "customs", "arrived"] as const;
const FACTORY_CHANGE_FROM_SIDE = ["us", "factory"] as const;
const FACTORY_CHANGE_STANDING = ["waiting", "accepted", "declined", "update"] as const;

export const client = pgTable("client", {
  id: id(),
  number: runningNumber(),
  family: text("family").notNull(),
  contact: text("contact").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull().default(""),
  address: text("address").notNull().default(""),
  createdAt: created(),
  updatedAt: updated(),
});

/** The factories and other suppliers, one table. */
export const factory = pgTable("factory", {
  id: id(),
  number: runningNumber(),
  name: text("name").notNull(),
  supplies: text("supplies").notNull(),
  place: text("place").notNull(),
  contact: text("contact").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  leadWeeks: integer("lead_weeks").notNull(),
  // Typed for now; worked out once orders to suppliers exist.
  openOrders: integer("open_orders").notNull().default(0),
  /** One of the factories a monument can be tendered to. */
  makesMonuments: boolean("makes_monuments").notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
});

export const job = pgTable(
  "job",
  {
    id: id(),
    number: runningNumber(),
    clientId: text("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "restrict" }),
    cemetery: text("cemetery").notNull(),
    section: text("section").notNull(),
    grave: text("grave").notNull(),
    stage: text("stage", { enum: JOB_STAGE }).notNull().default("active"),
    contractDate: day("contract_date").notNull(),
    priceCents: integer("price_cents").notNull(),

    // Who the grave is for, and what the family ordered.
    deceased: text("deceased").notNull().default(""),
    died: day("died"),
    stone: text("stone").notNull().default(""),
    pieces: text("pieces").array().notNull().default([]),
    lettering: text("lettering").notNull().default(""),

    // The tracks: where each stands and the day it got there.
    drawingsStatus: text("drawings_status", { enum: JOB_DRAWINGS_STATUS })
      .notNull()
      .default("not_started"),
    drawingsSince: day("drawings_since").notNull(),
    letteringStatus: text("lettering_status", { enum: JOB_LETTERING_STATUS })
      .notNull()
      .default("waiting"),
    letteringSince: day("lettering_since").notNull(),
    photoStatus: text("photo_status", { enum: ITEM_STATUSES }).notNull().default("not_needed"),
    photoSince: day("photo_since").notNull(),
    iconStatus: text("icon_status", { enum: ITEM_STATUSES }).notNull().default("not_needed"),
    iconSince: day("icon_since").notNull(),
    measurementStatus: text("measurement_status", { enum: JOB_MEASUREMENT_STATUS }).notNull().default("to_do"),
    measurementSince: day("measurement_since").notNull(),
    footings: boolean("footings").notNull().default(false),
    /** The day a site visit is booked for. */
    measurementBooked: day("measurement_booked"),
    permitStatus: text("permit_status", { enum: JOB_PERMIT_STATUS }).notNull().default("not_applied"),
    permitSince: day("permit_since").notNull(),
    orderStatus: text("order_status", { enum: JOB_ORDER_STATUS }).notNull().default("not_ordered"),
    orderSince: day("order_since").notNull(),
    orderCode: text("order_code"),
    installationStatus: text("installation_status", { enum: JOB_INSTALLATION_STATUS })
      .notNull()
      .default("not_scheduled"),
    installationDate: day("installation_date"),

    // The factories' side, before a container: all empty until the job is tendered.
    makingStatus: text("making_status", { enum: JOB_MAKING_STATUS }),
    makingSince: day("making_since"),
    /** The factory that accepted the job. */
    makingFactoryId: text("making_factory_id").references(() => factory.id, { onDelete: "restrict" }),
    /** The ids of the factories asked to tender. */
    makingAsked: text("making_asked").array(),
    makingReplies: integer("making_replies"),
    makingStarts: day("making_starts"),
    makingReadyBy: day("making_ready_by"),
    makingAttention: text("making_attention"),

    // The wider record: plain fields with no rule yet. Money here is for owner and office only.
    numberOfJobs: integer("number_of_jobs"),
    description: text("description"),
    graveChecked: boolean("grave_checked").notNull().default(false),
    photoSize: text("photo_size"),
    photoShape: text("photo_shape"),
    iconKind: text("icon_kind", { enum: JOB_ICON_KIND }),
    permitPaid: boolean("permit_paid").notNull().default(false),
    permitPriceCents: integer("permit_price_cents"),
    invoiceNumber: text("invoice_number"),
    feesIncluded: boolean("fees_included"),
    paymentRoute: text("payment_route", { enum: JOB_PAYMENT_ROUTE }),
    xeroEntry: text("xero_entry"),
    contractor: text("contractor"),
    contractorCostCents: integer("contractor_cost_cents"),

    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    oneOf("job_stage_check", t.stage, JOB_STAGE),
    oneOf("job_drawings_status_check", t.drawingsStatus, JOB_DRAWINGS_STATUS),
    oneOf("job_lettering_status_check", t.letteringStatus, JOB_LETTERING_STATUS),
    oneOf("job_photo_status_check", t.photoStatus, ITEM_STATUSES),
    oneOf("job_icon_status_check", t.iconStatus, ITEM_STATUSES),
    oneOf("job_measurement_status_check", t.measurementStatus, JOB_MEASUREMENT_STATUS),
    oneOf("job_permit_status_check", t.permitStatus, JOB_PERMIT_STATUS),
    oneOf("job_order_status_check", t.orderStatus, JOB_ORDER_STATUS),
    oneOf("job_installation_status_check", t.installationStatus, JOB_INSTALLATION_STATUS),
    oneOf("job_making_status_check", t.makingStatus, JOB_MAKING_STATUS),
    oneOf("job_icon_kind_check", t.iconKind, JOB_ICON_KIND),
    oneOf("job_payment_route_check", t.paymentRoute, JOB_PAYMENT_ROUTE),
  ],
);

export const lead = pgTable(
  "lead",
  {
    id: id(),
    number: runningNumber(),
    clientId: text("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "restrict" }),
    source: text("source", { enum: LEAD_SOURCE }).notNull(),
    cameIn: day("came_in").notNull(),
    note: text("note").notNull().default(""),
    standing: text("standing", { enum: LEAD_STANDING }).notNull().default("new"),
    lostReason: text("lost_reason"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [oneOf("lead_source_check", t.source, LEAD_SOURCE), oneOf("lead_standing_check", t.standing, LEAD_STANDING)],
);

export const appointment = pgTable(
  "appointment",
  {
    id: id(),
    leadId: text("lead_id")
      .notNull()
      .references(() => lead.id, { onDelete: "restrict" }),
    day: day("day").notNull(),
    /** "14:00". */
    time: text("time").notNull(),
    kind: text("kind", { enum: APPOINTMENT_KIND }).notNull(),
    state: text("state", { enum: APPOINTMENT_STATE }).notNull().default("coming"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [oneOf("appointment_kind_check", t.kind, APPOINTMENT_KIND), oneOf("appointment_state_check", t.state, APPOINTMENT_STATE)],
);

export const proposal = pgTable(
  "proposal",
  {
    id: id(),
    leadId: text("lead_id")
      .notNull()
      .references(() => lead.id, { onDelete: "restrict" }),
    what: text("what").notNull(),
    amountCents: integer("amount_cents").notNull(),
    sent: day("sent").notNull(),
    state: text("state", { enum: PROPOSAL_STATE }).notNull().default("pending"),
    /** The job it became: empty until accepted. */
    jobId: text("job_id").references(() => job.id, { onDelete: "restrict" }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [oneOf("proposal_state_check", t.state, PROPOSAL_STATE)],
);

export const payment = pgTable("payment", {
  id: id(),
  seq: serial("seq").notNull(),
  jobId: text("job_id")
    .notNull()
    .references(() => job.id, { onDelete: "restrict" }),
  amountCents: integer("amount_cents").notNull(),
  method: text("method").notNull(),
  day: day("day").notNull(),
  note: text("note").notNull().default(""),
  /** Empty for practice records. */
  recordedBy: text("recorded_by").references(() => user.id, { onDelete: "restrict" }),
  voidedAt: timestamp("voided_at", { withTimezone: true }),
  voidReason: text("void_reason"),
  createdAt: created(),
});

/** A staff note on a job or a lead. */
export const note = pgTable(
  "note",
  {
    id: id(),
    jobId: text("job_id").references(() => job.id, { onDelete: "restrict" }),
    leadId: text("lead_id").references(() => lead.id, { onDelete: "restrict" }),
    text: text("text").notNull(),
    /** Empty for practice records, which are signed by role alone. */
    authorId: text("author_id").references(() => user.id, { onDelete: "restrict" }),
    authorRole: text("author_role", { enum: NOTE_AUTHOR_ROLE }).notNull(),
    writtenAt: timestamp("written_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("note_one_record_check", sql`num_nonnulls(${t.jobId}, ${t.leadId}) = 1`), oneOf("note_author_role_check", t.authorRole, NOTE_AUTHOR_ROLE)],
);

export const container = pgTable(
  "container",
  {
    id: id(),
    /** The company's own number. */
    number: integer("number").notNull().unique(),
    factoryId: text("factory_id")
      .notNull()
      .references(() => factory.id, { onDelete: "restrict" }),
    status: text("status", { enum: CONTAINER_STATUS }).notNull().default("planning"),
    /** The day it got to where it is. */
    since: day("since").notNull(),
    loadsOn: day("loads_on"),
    confirmedOn: day("confirmed_on"),
    shippedOn: day("shipped_on"),
    customsOn: day("customs_on"),
    arrivedOn: day("arrived_on"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [oneOf("container_status_check", t.status, CONTAINER_STATUS)],
);

/** One job's load, in a container or waiting for one. A job travels once. */
export const loadLine = pgTable(
  "load_line",
  {
    id: id(),
    jobId: text("job_id")
      .notNull()
      .unique()
      .references(() => job.id, { onDelete: "restrict" }),
    /** Empty while the job waits for a container. */
    containerId: text("container_id").references(() => container.id, { onDelete: "restrict" }),
    factoryId: text("factory_id")
      .notNull()
      .references(() => factory.id, { onDelete: "restrict" }),
    product: text("product").notNull(),
    plannedCrates: integer("planned_crates").notNull(),
    plannedWeightKg: integer("planned_weight_kg").notNull(),
    plannedReady: day("planned_ready").notNull(),
    confirmedCrates: integer("confirmed_crates"),
    confirmedWeightKg: integer("confirmed_weight_kg"),
    confirmedReady: day("confirmed_ready"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [check("load_line_confirmed_check", sql`num_nonnulls(${t.confirmedCrates}, ${t.confirmedWeightKg}, ${t.confirmedReady}) in (0, 3)`)],
);

export const factoryChange = pgTable(
  "factory_change",
  {
    id: id(),
    seq: serial("seq").notNull(),
    containerId: text("container_id")
      .notNull()
      .references(() => container.id, { onDelete: "restrict" }),
    day: day("day").notNull(),
    fromSide: text("from_side", { enum: FACTORY_CHANGE_FROM_SIDE }).notNull(),
    what: text("what").notNull(),
    standing: text("standing", { enum: FACTORY_CHANGE_STANDING }).notNull(),
    replyText: text("reply_text"),
    replyDay: day("reply_day"),
    createdAt: created(),
  },
  (t) => [
    oneOf("factory_change_from_side_check", t.fromSide, FACTORY_CHANGE_FROM_SIDE),
    oneOf("factory_change_standing_check", t.standing, FACTORY_CHANGE_STANDING),
    check("factory_change_reply_check", sql`num_nonnulls(${t.replyText}, ${t.replyDay}) in (0, 2)`),
  ],
);

export const stockItem = pgTable(
  "stock_item",
  {
    id: id(),
    number: runningNumber(),
    kind: text("kind").notNull(),
    material: text("material").notNull(),
    widthMm: integer("width_mm"),
    depthMm: integer("depth_mm"),
    heightMm: integer("height_mm"),
    onHand: integer("on_hand").notNull(),
    onOrder: integer("on_order").notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [check("stock_item_size_check", sql`num_nonnulls(${t.widthMm}, ${t.depthMm}, ${t.heightMm}) in (0, 3)`)],
);

/** Stock set aside for a job. */
export const stockHold = pgTable(
  "stock_hold",
  {
    stockItemId: text("stock_item_id")
      .notNull()
      .references(() => stockItem.id, { onDelete: "restrict" }),
    jobId: text("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "restrict" }),
  },
  (t) => [primaryKey({ columns: [t.stockItemId, t.jobId] })],
);

/** Who changed which field of which record, from what to what. Rows are never changed. */
export const history = pgTable("history", {
  id: serial("id").primaryKey(),
  recordType: text("record_type").notNull(),
  recordId: text("record_id").notNull(),
  field: text("field").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  byUserId: text("by_user_id").references(() => user.id, { onDelete: "restrict" }),
  byName: text("by_name").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});
