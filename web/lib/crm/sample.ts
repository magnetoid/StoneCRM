// Made-up jobs for the CRM's pages, until the CRM has a database. Every name and number here is
// invented; no real client data belongs in this file. Dates are counted back from `today`, so the
// pages always look current. The 32 written jobs tell the dashboard's stories; the generated ones
// (a fixed seed, so every load is the same) give the other pages two years of history.

import type { Container, Job, Making } from "./dashboard.ts";
import { designDone } from "./line.ts";

const DAY = 24 * 60 * 60 * 1000;

/** A small seeded random number generator (mulberry32): the same numbers on every load. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Invented families in the communities the company works with, each with given names from the same
// community. None is a client. Every family name is used once, so a name always means one family.
const COMMUNITIES: { families: string[]; given: string[] }[] = [
  {
    families: [
      "Andreou", "Athanasiou", "Christou", "Economou", "Fotiou", "Galanis", "Hatzis", "Kallis", "Karras", "Kontos",
      "Lambrou", "Manolis", "Mavros", "Nikolaidis", "Pappas", "Raptis", "Sarris", "Theodorou", "Zervas",
    ],
    given: ["Andreas", "Eleni", "Ioanna", "Stelios", "Vasilis", "Katerina", "Panagiota", "Michalis", "Despina", "Theo"],
  },
  {
    families: [
      "Babic", "Djordjevic", "Ivanovic", "Jankovic", "Kostic", "Lazic", "Lukic", "Marinkovic", "Nikolic", "Pavlovic",
      "Radovic", "Ristic", "Simic", "Stevanovic", "Todorovic", "Vukovic", "Zivkovic",
    ],
    given: ["Dusan", "Milica", "Nemanja", "Snezana", "Bojan", "Ljiljana", "Dragana", "Milos", "Jasna", "Vladimir"],
  },
  {
    families: [
      "Abboud", "Chidiac", "Daher", "Fakhoury", "Ghanem", "Habib", "Issa", "Jabbour", "Khalil", "Maalouf", "Nader",
      "Rizk", "Saad", "Sleiman", "Tannous", "Yazbek",
    ],
    given: ["Georges", "Leila", "Rami", "Mona", "Charbel", "Hiba", "Elie", "Nadine", "Walid", "Maya"],
  },
  {
    families: [
      "Bianchi", "Colombo", "Conti", "Esposito", "Ferrari", "Gallo", "Greco", "Mancini", "Marino", "Moretti", "Ricci",
      "Romano", "Russo", "Santoro",
    ],
    given: ["Marco", "Lucia", "Paolo", "Giulia", "Antonio", "Francesca", "Salvatore", "Carmela", "Giuseppe", "Teresa"],
  },
  {
    families: [
      "Angelovski", "Dimovski", "Jovanovski", "Nikolovski", "Petrovski", "Ristovski", "Spasovski", "Stefanovski",
      "Stojanov", "Trajkovski",
    ],
    given: ["Toni", "Vera", "Biljana", "Zlatko", "Aleksandar", "Suzana", "Dragi", "Elena", "Goce", "Marija"],
  },
];
// The families in turn from each community, so every stretch of the jobs mixes them.
const FAMILIES = Array.from({ length: Math.max(...COMMUNITIES.map((c) => c.families.length)) }, (_, i) =>
  COMMUNITIES.flatMap(({ families, given }) => (i < families.length ? [{ family: families[i], given }] : [])),
).flat();

/**
 * The given names of the community a sample family name comes from, for inventing a relative. The
 * dashboard's 32 written families aren't in the lists above, so those go by the name's ending.
 */
export function givenNamesOf(family: string): string[] {
  const listed = COMMUNITIES.find((c) => c.families.includes(family));
  if (listed) return listed.given;
  const [greek, serbian, lebanese, , macedonian] = COMMUNITIES;
  if (/ic$/.test(family)) return serbian.given;
  if (/(ski|ov)$/.test(family)) return macedonian.given;
  if (/(ou|is|os|as)$/.test(family)) return greek.given;
  return lebanese.given;
}

/** Numbers Australia keeps for made-up works (ACMA): (0x) 5550 xxxx rings no one. */
const fictionPhone = (area: "02" | "03", n: number) => `${area} 5550 ${String(n).padStart(4, "0")}`;
const CEMETERIES: [string, string][] = [
  ["Rookwood", "Orthodox 6"], ["Rookwood", "Orthodox 7"], ["Rookwood", "Serbian Orthodox 6"],
  ["Rookwood", "Antiochian Orthodox"], ["Rookwood", "Maronite"], ["Rookwood", "Catholic 12"],
  ["Botany", "General Lawn 12"], ["Botany", "Orthodox 3"], ["Woronora", "Olive Grove"],
  ["Woronora", "Lawn 5"], ["Macquarie Park", "Lawn 3"], ["Macquarie Park", "Orthodox 2"],
  ["Pinegrove", "Lawn 7"], ["Liverpool", "Catholic 4"],
];
const METHODS = ["Xero", "Direct debit", "Bank transfer", "Card"];

/** The two factories in China that tender for monuments (both on Suppliers). */
export const FACTORIES = ["Eastern Granite Works", "Coastal Stone Factory"] as const;

/** Days ago that container `n` (18 to 26) arrived: one about every 75 days. */
const arrivedDaysAgo = (n: number) => 100 + (26 - n) * 75;
/** The most jobs the sample puts in one of those containers, so none is loaded past the weight limit. */
const ROOM = 7;

export function sampleData(today: string): { jobs: Job[]; containers: Container[] } {
  const ago = (days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
  const code = (days: number, n: number) => `TAN-${ago(days).slice(2).replace(/-/g, "")}-${String(n).padStart(2, "0")}`;

  /** A job just signed: deposit paid, nothing else done yet. */
  const signed = (
    id: number,
    family: string,
    contact: string,
    [cemetery, section, grave]: [string, string, string],
    days: number,
    dollars: number,
    change: Partial<Job> = {},
  ): Job => {
    const since = ago(days);
    const priceCents = dollars * 100;
    const job: Job = {
      id: `job-${String(id).padStart(3, "0")}`,
      family,
      contact,
      phone: fictionPhone("02", id),
      cemetery,
      section,
      grave,
      stage: "active",
      contractDate: since,
      priceCents,
      payments: [{ amountCents: Math.round(priceCents * 0.2), date: since, method: "Xero" }],
      drawings: { status: "not_started", since },
      lettering: { status: "waiting", since },
      photo: { status: "not_needed", since },
      icon: { status: "not_needed", since },
      measurement: { status: "to_do", since, footings: false },
      permit: { status: "not_applied", since },
      order: { status: "not_ordered", since },
      installation: { status: "not_scheduled" },
      ...change,
    };
    // The deposit is paid when the contract is signed, whatever else the job's story changes.
    const [deposit, ...rest] = job.payments;
    return deposit ? { ...job, payments: [{ ...deposit, date: since }, ...rest] } : job;
  };

  /** Drawings and lettering approved and the site measured: the job is ready to go to China. */
  const approved = (drawn: number, lettered: number, measured: number, footings = false): Partial<Job> => ({
    drawings: { status: "approved", since: ago(drawn) },
    lettering: { status: "approved", since: ago(lettered) },
    measurement: { status: "done", since: ago(measured), footings },
  });

  /** Ordered from China and put in a container. */
  const ordered = (days: number, n: number, container: number, price: number): Partial<Job> => ({
    ...approved(days + 30, days + 10, days + 35),
    order: { status: "ordered", since: ago(days), code: code(days, n) },
    container,
    payments: [
      { amountCents: Math.round(price * 20), date: ago(days + 60), method: "Xero" },
      { amountCents: Math.round(price * 40), date: ago(days), method: "Direct debit" },
    ],
  });

  /** Installed `days` ago with `share` of the price paid. */
  const installed = (days: number, price: number, share: number, stage: Job["stage"] = "installed"): Partial<Job> => ({
    // Container 26 brought these: ordered about two months before it arrived.
    ...ordered(arrivedDaysAgo(26) + 60, 1, 26, price),
    stage,
    permit: { status: "approved", since: ago(days + 30) },
    installation: { status: "installed", date: ago(days) },
    payments: [
      { amountCents: Math.round(price * 20), date: ago(days + 130), method: "Xero" },
      { amountCents: Math.round(price * (share - 0.2) * 100), date: ago(days), method: "Direct debit" },
    ],
  });

  const rookwood = (section: string, grave: string): [string, string, string] => ["Rookwood", section, grave];
  const botany: [string, string, string] = ["Botany", "General Lawn 12", "1408"];
  const woronora: [string, string, string] = ["Woronora", "Olive Grove", "77"];
  const macquarie: [string, string, string] = ["Macquarie Park", "Lawn 3", "215"];

  const jobs: Job[] = [
    // New jobs: drawings to make, the site to measure, lettering to come from the family.
    signed(1, "Haddad", "Rania Haddad", rookwood("Antiochian Orthodox", "31"), 0, 18_900),
    signed(2, "Nikolaou", "Eleni Nikolaou", rookwood("Orthodox 6", "204"), 3, 24_500),
    signed(3, "Milosevic", "Dragan Milosevic", rookwood("Serbian Orthodox 6", "58"), 12, 16_200),
    signed(4, "Petrovic", "Ana Petrovic", rookwood("Serbian Orthodox 6", "61"), 9, 21_300, {
      drawings: { status: "changes_requested", since: ago(2) },
    }),
    // Drawings with the client.
    signed(5, "Aziz", "Samir Aziz", botany, 18, 12_400, { drawings: { status: "sent", since: ago(5) } }),
    signed(6, "Georgiou", "Maria Georgiou", rookwood("Orthodox 6", "212"), 25, 32_000, {
      drawings: { status: "sent", since: ago(12) },
      measurement: { status: "done", since: ago(15), footings: false },
    }),
    signed(7, "Khoury", "Elias Khoury", macquarie, 40, 27_800, { drawings: { status: "sent", since: ago(31) } }),
    // Lettering: waiting for it, layouts to make, layouts with the client.
    signed(8, "Lazarou", "Sophia Lazarou", woronora, 33, 19_600, {
      drawings: { status: "approved", since: ago(20) },
      lettering: { status: "waiting", since: ago(20) },
      measurement: { status: "done", since: ago(22), footings: false },
    }),
    signed(9, "Dimitriou", "Kostas Dimitriou", rookwood("Orthodox 6", "188"), 50, 38_500, {
      drawings: { status: "approved", since: ago(30) },
      lettering: { status: "provided", since: ago(4) },
      measurement: { status: "done", since: ago(35), footings: true },
    }),
    signed(10, "Papadakis", "Nikos Papadakis", rookwood("Orthodox 6", "190"), 55, 29_900, {
      drawings: { status: "approved", since: ago(38) },
      lettering: { status: "changes_requested", since: ago(1) },
      measurement: { status: "done", since: ago(40), footings: false },
    }),
    signed(11, "Markovic", "Jelena Markovic", rookwood("Serbian Orthodox 6", "64"), 60, 22_700, {
      drawings: { status: "approved", since: ago(41) },
      lettering: { status: "layout_sent", since: ago(8) },
      measurement: { status: "done", since: ago(45), footings: false },
    }),
    // Ready to order, with photos and icons still to order.
    signed(12, "Ioannou", "Andreas Ioannou", rookwood("Orthodox 6", "176"), 70, 41_000, {
      ...approved(50, 6, 52),
      photo: { status: "to_order", since: ago(6) },
    }),
    signed(13, "Saliba", "Joseph Saliba", rookwood("Maronite", "92"), 80, 26_300, {
      ...approved(60, 14, 61, true),
      icon: { status: "to_order", since: ago(14) },
    }),
    // In containers being loaded.
    signed(14, "Jovanovic", "Milan Jovanovic", rookwood("Serbian Orthodox 6", "70"), 85, 17_500, {
      ...ordered(20, 1, 31, 17_500),
      photo: { status: "sent_for_approval", since: ago(5) },
    }),
    signed(15, "Constantinou", "Irene Constantinou", rookwood("Orthodox 6", "168"), 90, 35_200, {
      ...ordered(25, 2, 30, 35_200),
      permit: { status: "applied", since: ago(10) },
      photo: { status: "ordered", since: ago(20) },
    }),
    signed(16, "Nassar", "Fadi Nassar", botany, 95, 23_900, { ...ordered(28, 3, 30, 23_900) }),
    // On the water.
    signed(17, "Stavrou", "Christos Stavrou", rookwood("Orthodox 6", "150"), 120, 31_400, {
      ...ordered(40, 1, 28, 31_400),
      permit: { status: "applied", since: ago(30) },
      icon: { status: "sent_for_approval", since: ago(3) },
    }),
    signed(18, "Kovacevic", "Petar Kovacevic", rookwood("Serbian Orthodox 6", "49"), 115, 20_800, {
      ...ordered(38, 2, 28, 20_800),
      permit: { status: "approved", since: ago(12) },
    }),
    signed(19, "Hanna", "George Hanna", macquarie, 110, 28_100, {
      ...ordered(36, 3, 28, 28_100),
      permit: { status: "approved", since: ago(16) },
      photo: { status: "received", since: ago(9) },
    }),
    signed(20, "Christodoulou", "Anna Christodoulou", woronora, 100, 33_600, {
      ...ordered(30, 1, 29, 33_600),
      permit: { status: "approved", since: ago(4) },
      photo: { status: "received", since: ago(11) },
    }),
    // Arrived: ready to install, booked, or held up by the permit.
    signed(21, "Mansour", "Tony Mansour", rookwood("Antiochian Orthodox", "40"), 150, 25_500, {
      ...ordered(60, 1, 27, 25_500),
      permit: { status: "approved", since: ago(20) },
    }),
    signed(22, "Vlahos", "Dimitra Vlahos", rookwood("Orthodox 6", "130"), 155, 44_000, {
      ...ordered(62, 2, 27, 44_000),
      measurement: { status: "done", since: ago(90), footings: true },
      permit: { status: "approved", since: ago(25) },
    }),
    signed(23, "Popovic", "Zoran Popovic", rookwood("Serbian Orthodox 6", "44"), 160, 19_200, {
      ...ordered(64, 3, 27, 19_200),
      permit: { status: "approved", since: ago(22) },
      installation: { status: "scheduled", date: ago(-3) },
    }),
    signed(24, "Karam", "Nadia Karam", botany, 158, 30_700, {
      ...ordered(63, 4, 27, 30_700),
      permit: { status: "approved", since: ago(21) },
      installation: { status: "scheduled", date: ago(-11) },
    }),
    signed(25, "Antoniou", "Petros Antoniou", rookwood("Orthodox 6", "122"), 165, 27_000, {
      ...ordered(66, 5, 27, 27_000),
      permit: { status: "applied", since: ago(40) },
    }),
    // Installed, chasing the balance.
    signed(26, "Ilic", "Vesna Ilic", rookwood("Serbian Orthodox 6", "38"), 200, 18_300, { ...installed(6, 18_300, 0.6) }),
    signed(27, "Panagiotou", "Yiannis Panagiotou", rookwood("Orthodox 6", "110"), 210, 36_900, { ...installed(22, 36_900, 0.6) }),
    signed(28, "Rahme", "Michel Rahme", macquarie, 230, 24_100, { ...installed(38, 24_100, 0.8) }),
    // Completed and cancelled.
    signed(29, "Demetriou", "Helen Demetriou", rookwood("Orthodox 6", "98"), 260, 29_500, { ...installed(60, 29_500, 1, "completed") }),
    signed(30, "Bitar", "Rita Bitar", botany, 280, 21_700, { ...installed(75, 21_700, 1, "completed") }),
    signed(31, "Stojanovic", "Goran Stojanovic", rookwood("Serbian Orthodox 6", "30"), 300, 17_900, { ...installed(90, 17_900, 1, "completed") }),
    signed(32, "Kyriakou", "Marina Kyriakou", woronora, 45, 22_000, { stage: "cancelled" }),
  ];

  jobs.push(...generated(jobs, signed, approved, ordered, ago, code));

  // The factory knows a job only by its code: a job ordered the same day as one before it, under the
  // same number, takes the next free one.
  const taken = new Set<string>();
  for (const job of jobs) {
    const given = job.order.code;
    if (!given) continue;
    const day = given.slice(0, -3);
    let n = Number(given.slice(-2));
    while (taken.has(`${day}-${String(n).padStart(2, "0")}`)) n++;
    job.order = { ...job.order, code: `${day}-${String(n).padStart(2, "0")}` };
    taken.add(job.order.code!);
  }

  // About half the site visits still to do are booked, in the next fortnight, never on a Sunday.
  jobs
    .filter((j) => j.stage === "active" && j.measurement.status === "to_do")
    .forEach((job, i) => {
      if (i % 2) return;
      const ahead = 1 + ((i * 3) % 10);
      const sunday = new Date(`${ago(-ahead)}T00:00:00Z`).getUTCDay() === 0;
      job.measurement = { ...job.measurement, booked: ago(-(ahead + (sunday ? 1 : 0))) };
    });

  // Every job signed off is out to tender with both factories, some replies already in, except the one
  // signed off last: it is still ready to order.
  const signedOff = (job: Job) => [job.drawings.since, job.lettering.since, job.measurement.since].sort().at(-1)!;
  const readyToOrder = jobs.filter((j) => j.stage === "active" && j.order.status === "not_ordered" && designDone(j));
  const newest = [...readyToOrder].sort((a, b) => signedOff(b).localeCompare(signedOff(a)))[0];
  readyToOrder
    .filter((job) => job !== newest)
    .forEach((job, i) => {
      job.making = { status: "tender", since: signedOff(job), askedOf: [...FACTORIES], replies: i % 3 };
    });

  const containers: Container[] = [
    ...Array.from({ length: 9 }, (_, i): Container => ({ number: 18 + i, status: "arrived", since: ago(arrivedDaysAgo(18 + i)) })),
    { number: 27, status: "arrived", since: ago(9) },
    { number: 28, status: "customs", since: ago(3) },
    { number: 29, status: "shipped", since: ago(5) },
    { number: 30, status: "loading", since: ago(12) },
    { number: 31, status: "loading", since: ago(2) },
  ];

  return { jobs, containers };
}

type Signed = (
  id: number,
  family: string,
  contact: string,
  place: [string, string, string],
  days: number,
  dollars: number,
  change?: Partial<Job>,
) => Job;

/**
 * About 70 more jobs from the invented names: mostly finished ones over the last two years, a few
 * installed and still owing, a few cancelled, and some more in progress.
 */
function generated(
  written: readonly Job[],
  signed: Signed,
  approved: (drawn: number, lettered: number, measured: number, footings?: boolean) => Partial<Job>,
  ordered: (days: number, n: number, container: number, price: number) => Partial<Job>,
  ago: (days: number) => string,
  code: (days: number, n: number) => string,
): Job[] {
  const random = seeded(20261201);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  const price = () => Math.round((14_000 + random() * 32_000) / 100) * 100;
  let next = 0;
  const person = () => {
    if (next >= FAMILIES.length) throw new Error("More sample jobs than invented family names: add some names.");
    const { family, given } = FAMILIES[next++];
    return { family, contact: `${pick(given)} ${family}` };
  };
  const place = (): [string, string, string] => {
    const [cemetery, section] = pick(CEMETERIES);
    return [cemetery, section, String(between(1, 420))];
  };
  type Who = { family: string; contact: string; place: [string, string, string] };
  const jobs: Job[] = [];
  const add = (days: number, dollars: number, change: Partial<Job>, who?: Who) => {
    const { family, contact, place: grave } = who ?? { ...person(), place: place() };
    jobs.push(signed(written.length + jobs.length + 1, family, contact, grave, days, dollars, change));
  };
  /** Jobs in each container so far, the written ones included. */
  const inContainer = new Map<number, number>();
  for (const job of written) if (job.container !== undefined) inContainer.set(job.container, (inContainer.get(job.container) ?? 0) + 1);
  /** The family of an earlier job, back for the grave beside it. */
  const besides = (earlier: Job): Who => ({
    family: earlier.family,
    contact: earlier.contact,
    place: [earlier.cemetery, earlier.section, String(Number(earlier.grave) + 1)],
  });

  /** The newest container that arrived at least a week before an installation `days` ago and has room; it takes the job. */
  const take = (days: number) => {
    const n = [26, 25, 24, 23, 22, 21, 20, 19, 18].find((c) => arrivedDaysAgo(c) >= days + 7 && (inContainer.get(c) ?? 0) < ROOM) ?? 18;
    inContainer.set(n, (inContainer.get(n) ?? 0) + 1);
    return n;
  };
  // The jobs installed lately and still owing are on the dashboards, so they claim their containers first and
  // their stories run the usual length; the finished jobs further back take the room that is left.
  const OWING = [8, 17, 26, 41, 55, 70];
  const owingFrom = OWING.map(take);

  /** Installed `days` ago, from container `n`, with `share` of the price paid. */
  const finished = (days: number, dollars: number, share: number, stage: Job["stage"], who?: Who, n = take(days)) => {
    const orderedAgo = arrivedDaysAgo(n) + 60;
    const contractAgo = orderedAgo + between(80, 110);
    const cents = dollars * 100;
    const payments: Job["payments"] = [
      { amountCents: Math.round(cents * 0.2), date: ago(contractAgo), method: pick(METHODS) },
      { amountCents: Math.round(cents * 0.4), date: ago(orderedAgo), method: pick(METHODS) },
    ];
    if (share > 0.6) payments.push({ amountCents: Math.round(cents * (share - 0.6)), date: ago(days), method: pick(METHODS) });
    add(contractAgo, dollars, {
      ...approved(orderedAgo + 30, orderedAgo + 10, orderedAgo + 40, random() < 0.25),
      stage,
      photo: random() < 0.3 ? { status: "received", since: ago(orderedAgo) } : { status: "not_needed", since: ago(contractAgo) },
      icon: random() < 0.15 ? { status: "received", since: ago(orderedAgo) } : { status: "not_needed", since: ago(contractAgo) },
      order: { status: "ordered", since: ago(orderedAgo), code: code(orderedAgo, between(1, 9)) },
      container: n,
      permit: { status: "approved", since: ago(days + between(10, 30)) },
      installation: { status: "installed", date: ago(days) },
      payments,
    }, who);
  };

  // Finished: about one every two weeks, back two years.
  for (let i = 0; i < 44; i++) finished(15 + i * 15 + between(0, 9), price(), 1, "completed");
  // Installed, still owing.
  OWING.forEach((days, i) => finished(days, price(), pick([0.6, 0.8]), "installed", undefined, owingFrom[i]));
  // Cancelled after the deposit.
  for (const days of [34, 96, 188]) add(days, price(), { stage: "cancelled" });
  // In progress: new, drawings with the family, lettering, ready to order, being loaded.
  for (const days of [1, 4, 8]) add(days, price(), {});
  for (const days of [14, 21]) add(days, price(), { drawings: { status: "sent", since: ago(days - 6) } });
  for (const days of [26, 31]) add(days, price(), { drawings: { status: "approved", since: ago(days - 18) } });
  add(35, price(), { drawings: { status: "approved", since: ago(22) }, measurement: { status: "done", since: ago(9), footings: true } });
  add(38, price(), { ...approved(20, 3, 25), lettering: { status: "provided", since: ago(3) } });
  add(44, price(), { ...approved(24, 6, 30), lettering: { status: "layout_sent", since: ago(6) } });
  for (const days of [66, 72]) add(days, price(), { ...approved(45, 9, 50, days === 72) });
  { const dollars = price(); add(88, dollars, { ...ordered(15, 4, 31, dollars) }); }
  // Families who came back for the grave beside the first: one finished twice, one with drawings out,
  // one ready to order, one just signed. Last, so the jobs above keep their numbers.
  finished(110, price(), 1, "completed", besides(jobs[43]));
  add(19, price(), { drawings: { status: "sent", since: ago(9) } }, besides(jobs[36]));
  add(68, price(), { ...approved(47, 8, 52) }, besides(jobs[29]));
  add(5, price(), {}, besides(jobs[24]));
  // At the factories: ordered, not yet in a container. Last, so every job above keeps its number.
  const atFactory = (signedAgo: number, orderedAgo: number, n: number, making: Making) => {
    const dollars = price();
    add(signedAgo, dollars, {
      ...approved(orderedAgo + 20, orderedAgo + 5, orderedAgo + 25),
      order: { status: "ordered", since: ago(orderedAgo), code: code(orderedAgo, n) },
      making,
      payments: [
        { amountCents: Math.round(dollars * 20), date: ago(signedAgo), method: "Xero" },
        { amountCents: Math.round(dollars * 40), date: ago(orderedAgo), method: "Direct debit" },
      ],
    });
  };
  const [eastern, coastal] = FACTORIES;
  atFactory(52, 6, 5, { status: "accepted", since: ago(6), factory: eastern, starts: ago(-4) });
  atFactory(58, 9, 6, { status: "accepted", since: ago(9), factory: coastal, starts: ago(-8) });
  atFactory(65, 20, 7, { status: "working", since: ago(15), factory: eastern, readyBy: ago(-12) });
  atFactory(72, 27, 8, { status: "working", since: ago(22), factory: coastal, readyBy: ago(-5), attention: "Running 6 days late" });
  atFactory(80, 33, 9, { status: "working", since: ago(28), factory: eastern, readyBy: ago(-20), attention: "Waiting on the lettering proof" });
  atFactory(90, 40, 3, { status: "working", since: ago(35), factory: eastern, readyBy: ago(-30) });
  return jobs;
}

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

/** Families who asked about a monument and haven't signed yet: the line's first three stages. */
export function sampleEnquiries(today: string): Enquiry[] {
  const ago = (days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
  /** `ahead` days from today, moved to Monday if it falls on a Sunday. */
  const on = (ahead: number) => (new Date(`${ago(-ahead)}T00:00:00Z`).getUTCDay() === 0 ? ago(-(ahead + 1)) : ago(-ahead));
  const saturday = (6 - new Date(`${today}T00:00:00Z`).getUTCDay() + 7) % 7;
  type Row = [string, string, number, string, LeadSource, Pick<Enquiry, "standing" | "appointment" | "proposal">];
  const visit = (ahead: number, time: string, kind: Appointment["kind"]) => ({ standing: "appointment" as const, appointment: { date: on(ahead), time, kind } });
  const proposal = (sentAgo: number, what: string, dollars: number) => ({ standing: "proposal" as const, proposal: { what, sent: ago(sentAgo), amountCents: dollars * 100 } });
  const rows: Row[] = [
    ["Galatis", "Irini Galatis", 0, "Called about a single headstone in Blue Pearl", "Marketing visit", { standing: "new" }],
    ["Mitrovic", "Stefan Mitrovic", 1, "Bringing reference photos on Saturday", "Referral", visit(saturday, "10:00", "Yard visit")],
    ["Haddad-Nasr", "Joelle Haddad-Nasr", 2, "Wants a concept image before choosing the stone", "Website", visit(3, "14:00", "Concept review")],
    ["Pellegrino", "Anna Pellegrino", 3, "Double grave, asked for two options", "Funeral director", proposal(1, "Double monument, two options in Black Galaxy", 38_500)],
    ["Spiros", "Tasos Spiros", 5, "Inscription in Greek and English", "Walk-in", { standing: "called" }],
    ["Bogdanovic", "Mira Bogdanovic", 6, "Viewing stones in the yard next week", "Marketing visit", visit(8, "10:30", "Yard visit")],
    ["Moussa", "Karim Moussa", 8, "Matching an existing family monument", "Referral", visit(2, "15:30", "Home visit")],
    ["Vitale", "Rosa Vitale", 9, "Concept sent, waiting to hear back", "Website", proposal(6, "Single headstone, Blue Pearl", 14_800)],
    ["Kalogeropoulos", "Dina Kalogeropoulos", 12, "Asked about photo plaques", "Marketing visit", { standing: "called" }],
    ["Stankovic", "Luka Stankovic", 15, "Wants the price for Steel Grey and Black Galaxy", "Website", proposal(10, "Double headstone, Steel Grey or Black Galaxy", 22_400)],
    ["Tsoukalas", "Giorgos Tsoukalas", 0, "Filled in the form for a double headstone", "Website", { standing: "new" }],
    ["Mladenovic", "Nada Mladenovic", 1, "Met us at the Rookwood open day", "Marketing visit", { standing: "new" }],
    ["Aoun", "Ziad Aoun", 2, "The funeral home passed on the family's details", "Funeral director", { standing: "new" }],
    ["Lombardi", "Franco Lombardi", 4, "Came by the yard, coming back with his sister", "Walk-in", visit(5, "11:00", "Yard visit")],
    ["Kostovski", "Sanja Kostovski", 7, "Liked the cross designs at the open day", "Marketing visit", visit(10, "13:30", "Concept review")],
    ["Makris", "Eleni Makris", 11, "Single headstone with a ceramic photo", "Referral", proposal(4, "Single headstone with a ceramic photo, Black Galaxy", 16_900)],
    ["Sfeir", "Antoine Sfeir", 14, "Monument with kerb for his parents", "Funeral director", proposal(8, "Monument with kerb, Absolute Black", 41_200)],
    ["Caruso", "Lina Caruso", 18, "Book monument for her husband", "Walk-in", proposal(13, "Book monument, Imperial Red", 26_300)],
  ];
  return rows.map(([family, contact, days, note, source, standing], i) => ({
    id: `enquiry-${String(i + 1).padStart(2, "0")}`,
    family,
    contact,
    phone: fictionPhone("02", 1000 + i + 1),
    since: ago(days),
    note,
    source,
    ...standing,
  }));
}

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

/** Visits to the company's website over the last 30 days: an invented count until the site reports its own. */
export function sampleWebsiteVisits(): number {
  return 3_918;
}

/** What is in the yard. Quantities only: production sees this page, so no prices. */
export function sampleStock(): StockItem[] {
  const rows: [string, string, [number, number, number] | undefined, number, number, string[]][] = [
    ["Granite slab", "Blue Pearl", [2400, 1200, 80], 4, 2, ["job-012"]],
    ["Granite slab", "Steel Grey", [2400, 1200, 80], 6, 0, ["job-013"]],
    ["Granite slab", "Black Galaxy", [2400, 1200, 80], 3, 4, []],
    ["Granite slab", "Imperial Red", [2100, 1000, 80], 1, 0, []],
    ["Granite slab", "Absolute Black", [2400, 1200, 100], 5, 2, ["job-009"]],
    ["Granite slab", "Indian Aurora", [2100, 1000, 80], 2, 0, []],
    ["Headstone blank", "Blue Pearl", [900, 100, 700], 3, 0, []],
    ["Headstone blank", "Steel Grey", [900, 100, 700], 2, 3, ["job-010"]],
    ["Headstone blank", "Black Galaxy", [1000, 100, 800], 4, 0, []],
    ["Headstone blank", "Absolute Black", [800, 80, 600], 6, 0, []],
    ["Base", "Steel Grey", [1100, 380, 150], 5, 0, ["job-011"]],
    ["Base", "Black Galaxy", [1100, 380, 150], 2, 2, []],
    ["Kerb set", "Blue Pearl", [2200, 100, 150], 2, 0, []],
    ["Kerb set", "Steel Grey", [2200, 100, 150], 3, 1, []],
    ["Vase", "Bronze, 200 mm", undefined, 14, 10, ["job-012", "job-019"]],
    ["Vase", "Granite, Black Galaxy", undefined, 8, 0, []],
    ["Vase", "Granite, Blue Pearl", undefined, 6, 4, []],
    ["Photo frame", "Bronze oval", undefined, 9, 6, ["job-014"]],
    ["Photo frame", "Granite oval", undefined, 4, 0, []],
    ["Plaque", "Bronze, 400 × 300 mm", undefined, 3, 2, []],
    ["Plaque", "Bronze, 300 × 200 mm", undefined, 7, 0, []],
    ["Lamp", "Bronze, glass", undefined, 5, 5, []],
    ["Lamp", "Granite, Black Galaxy", undefined, 3, 0, []],
    ["Lettering", "Gold leaf, booklets", undefined, 40, 20, []],
    ["Lettering", "Silver leaf, booklets", undefined, 15, 0, []],
    ["Lettering", "Black enamel, tins", undefined, 12, 6, []],
    ["Fixings", "Stainless dowels, 16 mm", undefined, 300, 0, []],
    ["Fixings", "Monument adhesive, tubes", undefined, 24, 24, []],
  ];
  return rows.map(([kind, material, sizeMm, onHand, onOrder, setAsideFor], i) => ({
    id: `stock-${String(i + 1).padStart(2, "0")}`,
    kind,
    material,
    ...(sizeMm ? { sizeMm } : {}),
    onHand,
    onOrder,
    setAsideFor,
  }));
}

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

/** The makers the company orders from. Invented names and addresses; no prices. */
export function sampleSuppliers(): Supplier[] {
  const rows: [string, string, string, string, number, number][] = [
    ["Eastern Granite Works", "Monuments cut and polished to drawing", "Xiamen, China", "Lin Wei", 14, 9],
    ["Coastal Stone Factory", "Granite slabs and blanks", "Shuitou, China", "Chen Hui", 16, 3],
    ["Southern Bronze Foundry", "Bronze vases, lamps and plaques", "Melbourne, VIC", "Alan Brooks", 4, 5],
    ["Porcelain Portraits", "Ceramic photos and icons", "Sydney, NSW", "Teresa Marchetti", 3, 6],
    ["Fine Lettering Supply", "Gold and silver leaf, enamels", "Sydney, NSW", "Paul Grant", 1, 2],
    ["Marmi del Nord", "Marble statues and crosses", "Verona, Italy", "Luca Bassi", 20, 1],
    ["Harbourside Freight", "Container shipping from China", "Port Botany, NSW", "Kate Morrison", 6, 2],
    ["Western Footings", "Concrete footings and beams", "Smithfield, NSW", "Darko Ilievski", 2, 4],
    ["Monument Fixings Co.", "Dowels, adhesives, sealants", "Wetherill Park, NSW", "Sam Patel", 1, 1],
  ];
  return rows.map(([name, supplies, place, contact, leadWeeks, onOrder], i) => ({
    id: `supplier-${String(i + 1).padStart(2, "0")}`,
    name,
    supplies,
    place,
    contact,
    // Overseas makers are reached by email; there are no made-up numbers set aside abroad to borrow.
    phone: place.endsWith("NSW") ? fictionPhone("02", 2000 + i + 1) : place.endsWith("VIC") ? fictionPhone("03", 2000 + i + 1) : "Email only",
    email: `${contact.split(" ")[0].toLowerCase()}@example.com`,
    leadWeeks,
    onOrder,
  }));
}
