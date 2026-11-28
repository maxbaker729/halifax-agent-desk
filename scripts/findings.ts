// Reproduces the "What the Desk found" numbers on the landing page from data/halifax.db.
//   npm run findings
import { openDb } from "../src/db.js";

const db = openDb(process.argv[2] ?? "data/halifax.db");
const year = Number((db.prepare("SELECT v FROM meta WHERE k='current_tax_year'").get() as { v: string }).v);
const rows = db.prepare(`SELECT v.assessed a, v.taxable t, p.community c, p.residential r
  FROM value v JOIN property p USING(aan) WHERE v.tax_year = ? AND v.assessed > 0 AND v.taxable > 0`).all(year) as { a: number; t: number; c: string; r: number }[];
const res = rows.filter((x) => x.r === 1);
const capped = res.filter((x) => x.t < x.a);
const median = (xs: number[]) => xs.sort((p, q) => p - q)[Math.floor(xs.length / 2)];
const city = capped.filter((x) => ["HALIFAX", "DARTMOUTH", "BEDFORD"].includes(x.c));
const rate = (db.prepare("SELECT residential_rate r FROM rate WHERE area = 'HALIFAX'").get() as { r: number }).r;
console.log(`Tax year ${year}`);
console.log(`Residential accounts: ${res.length}; capped: ${capped.length} (${Math.round((capped.length / res.length) * 100)}%)`);
console.log(`Median taxable/market among capped homes: ${median(capped.map((x) => x.t / x.a)).toFixed(3)}`);
console.log(`Median tax jump after a sale, Halifax/Dartmouth/Bedford (rate ${rate}): $${Math.round(median(city.map((x) => ((x.a - x.t) * rate) / 100)))} a year over ${city.length} capped homes`);
