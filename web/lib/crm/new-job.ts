// The new-job form's fields and the checks it makes before (one day) saving. Nothing saves yet: the
// form shows these problems, or says that a sample doesn't keep what was typed.

export type NewJob = {
  family: string;
  contact: string;
  phone: string;
  email: string;
  deceased: string;
  died: string;
  cemetery: string;
  section: string;
  grave: string;
  stone: string;
  /** What else the family ordered, in their words. */
  pieces: string;
  lettering: string;
  contractDate: string;
  /** Dollars as typed: "12,500", "$12500.50". */
  price: string;
  deposit: string;
  method: string;
};

/** Typed dollars as whole cents, or null when it isn't an amount. */
export function cents(typed: string): number | null {
  const plain = typed.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(plain)) return null;
  return Math.round(Number(plain) * 100);
}

/** What stops the job being saved, in the order the form asks for it. */
export function newJobProblems(form: NewJob): string[] {
  const problems: string[] = [];
  const blank = (value: string) => value.trim() === "";
  if (blank(form.family)) problems.push("Write the family name.");
  if (blank(form.contact)) problems.push("Write who to talk to.");
  if (blank(form.phone) && blank(form.email)) problems.push("Give a phone number or an email.");
  if (blank(form.cemetery)) problems.push("Choose the cemetery.");
  if (blank(form.grave)) problems.push("Write the grave number.");
  if (form.died && form.contractDate && form.died > form.contractDate) problems.push("The date of death is after the contract date.");
  const price = cents(form.price);
  if (!price) problems.push("Write the price in dollars, like 12,500.");
  const deposit = blank(form.deposit) ? 0 : cents(form.deposit);
  if (deposit === null) problems.push("Write the deposit in dollars, like 2,500.");
  else if (price && deposit > price) problems.push("The deposit is more than the price.");
  return problems;
}
