// Made-up jobs for the dashboard preview, until the CRM has a database. Every name and number here
// is invented; no real client data belongs in this file. Dates are counted back from `today`, so the
// preview always looks current.

import type { Container, Job } from "./dashboard.ts";

const DAY = 24 * 60 * 60 * 1000;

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
    return {
      id: `job-${String(id).padStart(3, "0")}`,
      family,
      contact,
      phone: `0400 000 ${String(id).padStart(3, "0")}`,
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
    ...ordered(days + 70, 1, 26, price),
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

  const containers: Container[] = [
    { number: 27, status: "arrived", since: ago(9) },
    { number: 28, status: "shipped", since: ago(20) },
    { number: 29, status: "shipped", since: ago(5) },
    { number: 30, status: "loading", since: ago(12) },
    { number: 31, status: "loading", since: ago(2) },
  ];

  return { jobs, containers };
}
