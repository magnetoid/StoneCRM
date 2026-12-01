// The pages that are in the menu but not built yet. Each says, in plain words, what it will hold, so
// staff can see where the CRM is going. Nothing here reads or saves data. The menu (menu.ts) and the
// roles table (auth/roles.ts) use the same slug as the page's use.

export type PlaceholderSlug =
  | "jobs"
  | "clients"
  | "installations"
  | "designs"
  | "payments"
  | "permits"
  | "cemeteries"
  | "containers"
  | "stock"
  | "suppliers"
  | "reports";

export type Placeholder = {
  slug: PlaceholderSlug;
  title: string;
  summary: string;
  points: string[];
  /** For a page that follows a process: its steps, in order. */
  steps?: { title: string; detail: string }[];
};

export const PLACEHOLDERS: readonly Placeholder[] = [
  {
    slug: "jobs",
    title: "Jobs",
    summary: "Every monument order, from the first enquiry to installed and paid.",
    points: [
      "The family, the deceased, and the cemetery, section and grave number",
      "Where the job is: design, contract, permit, production, installation, payment",
      "Notes, and a history of every change",
      "Prices and payments only for the owner and the office",
    ],
  },
  {
    slug: "clients",
    title: "Clients",
    summary: "The families you work for and how to reach them.",
    points: [
      "Name, phone, email and address",
      "Every job for a family, including inscriptions added years later",
      "Who to contact about approvals and sign-off",
    ],
  },
  {
    slug: "installations",
    title: "Installations",
    summary: "Site work by date: footings, installs and added inscriptions.",
    points: [
      "This week's and next week's work on site",
      "Footings needed, from the site measurement",
      "Jobs ready to install: permit approved and stone arrived",
    ],
  },
  {
    slug: "designs",
    title: "Designs",
    summary: "Where each design is, from the first idea to the family's sign-off.",
    points: [
      "Each job at its design step, with the drawing and the latest version sent",
      "What is waiting on the family, and what is waiting on the office",
    ],
    steps: [
      {
        title: "Customer consultation and initial concept",
        detail:
          "The customer may already know the design or stone. They can view stones, share reference photos or work it out with the office; where it helps, the team makes a concept with an AI image tool.",
      },
      {
        title: "Initial SketchUp design",
        detail: "The team draws the first design in SketchUp and sends it to the customer for review.",
      },
      {
        title: "Contract signed",
        detail: "The customer signs to lock in the price and the agreed design, before the site visit.",
      },
      {
        title: "On-site measurements and footing assessment",
        detail: "The team measures the site and decides whether footings are needed.",
      },
      {
        title: "Final detailed layout",
        detail:
          "The SketchUp design is updated with the site measurements: dimensions, scale and any footings.",
      },
      {
        title: "Final customer sign-off",
        detail: "The customer approves and signs off the final detailed design.",
      },
    ],
  },
  {
    slug: "payments",
    title: "Payments",
    summary: "Deposits, progress payments and what each family still owes.",
    points: [
      "Payments by job, with the date and how they were paid",
      "Balances to chase once a monument is installed",
      "Seen by the owner and the office only",
    ],
  },
  {
    slug: "permits",
    title: "Permits",
    summary: "Cemetery applications: not applied, applied, approved and paid.",
    points: [
      "Which jobs need a permit before their container leaves",
      "The approval the cemetery sends back",
      "Permit fees paid or still owing",
    ],
  },
  {
    slug: "cemeteries",
    title: "Cemeteries",
    summary: "The cemeteries you work in, their sections and their rules.",
    points: [
      "Each section and the rule book it follows",
      "The height and size limits the editor checks a design against",
      "The cemetery office's contacts and how it takes applications",
    ],
  },
  {
    slug: "containers",
    title: "Containers",
    summary: "Stone orders from the factory: loading, at sea and arrived.",
    points: [
      "Which jobs are in each container",
      "Departure and arrival dates",
      "Jobs still waiting for a container",
    ],
  },
  {
    slug: "stock",
    title: "Stock",
    summary: "What is in the yard: granite, vases, photos and plaques.",
    points: [
      "Slabs and finished pieces by colour and size",
      "Accessories on hand and on order",
      "What each job has set aside",
    ],
  },
  {
    slug: "suppliers",
    title: "Suppliers",
    summary: "The factory and the makers you order from.",
    points: [
      "Granite factory, bronze, ceramic photos and lettering",
      "Contacts, prices and lead times",
      "What is on order with each",
    ],
  },
  {
    slug: "reports",
    title: "Reports",
    summary: "How the business is going, for the owner.",
    points: [
      "Sales by month and by cemetery",
      "Money owed and overdue",
      "Jobs at each stage, and how long each stage takes",
    ],
  },
];

/** The placeholder with this slug. */
export function placeholder(slug: PlaceholderSlug): Placeholder {
  const found = PLACEHOLDERS.find((p) => p.slug === slug);
  if (!found) throw new Error(`No placeholder page "${slug}".`);
  return found;
}
