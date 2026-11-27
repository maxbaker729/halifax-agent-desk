// Prints a Desk answer in plain words.
type Amount = number | { low: number; high: number } | null;
type AnswerLike = {
  note?: string;
  matches?: {
    address: string; aan: string; tax_year: number; assessed_value: number | null; taxable_assessed_value: number | null;
    capped: boolean | null; cap_gap: number | null; tax_estimate: { now_about: Amount; after_sale_about: Amount };
  }[];
  more_matches?: boolean;
  match_count?: number;
  estimate_disclaimer?: string;
  source?: string;
};

const cad = (n: number | null | undefined) => (n == null ? "unknown" : `$${n.toLocaleString("en-CA")}`);
const amt = (a: Amount) => (a == null ? "no estimate" : typeof a === "number" ? `about ${cad(a)}` : `about ${cad(a.low)} to ${cad(a.high)}`);

export function printAnswer(body: AnswerLike): void {
  if (body.note) console.log(`Note: ${body.note}`);
  for (const m of body.matches ?? []) {
    console.log(`\n${m.address} (account ${m.aan}, ${m.tax_year})`);
    console.log(`  Assessed (market) value:  ${cad(m.assessed_value)}`);
    console.log(`  Taxable (capped) value:   ${cad(m.taxable_assessed_value)}${m.capped ? `   capped: gap ${cad(m.cap_gap)}` : ""}`);
    console.log(`  Municipal tax now:        ${amt(m.tax_estimate.now_about)}`);
    console.log(`  After a non-family sale:  ${amt(m.tax_estimate.after_sale_about)}`);
  }
  if (body.more_matches) console.log(`\n...and ${(body.match_count ?? 0) - (body.matches?.length ?? 0)} more accounts at this address.`);
  console.log(`\n${body.estimate_disclaimer ?? ""} ${body.source ?? ""}`);
}
