// Re-counts the CSV independently of the build and compares with the database.
//   npm run verify-data -- [source folder] [db]
// Prints OK or each mismatch, and exits 1 on any mismatch.
import { homedir } from "node:os";
import { join } from "node:path";
import { meta, openDb } from "../src/db.js";
import { readCsv } from "../src/csv.js";

const src = process.argv[2] ?? join(homedir(), "Documents/MonRole/atlantic-data/ns");
const dbPath = process.argv[3] ?? "data/halifax.db";
const db = openDb(dbPath);
const m = meta(db);
const year = Number(m.current_tax_year);
const problems: string[] = [];

let rows = 0, capped = 0;
const samples: Record<string, string>[] = [];
const seen = new Set<string>();
for await (const r of readCsv(join(src, "bt58-qu28.csv"))) {
  if (!r["Municipal Unit"].startsWith("HALIFAX REGIONAL") || Number(r["Tax Year"]) !== year) continue;
  rows++;
  seen.add(r["Assessment Account Number"]);
  const a = Number(r["Assessed Value"]), t = Number(r["Taxable Assessed Value"]);
  if (a > 0 && t > 0 && t < a) capped++;
  // Hand-check samples: rows 1, 50,000 and 150,000 of the current year.
  if (rows === 1 || rows === 50000 || rows === 150000) samples.push(r);
}

const count = (sql: string, ...p: (string | number)[]) => (db.prepare(sql).get(...p) as { n: number }).n;
const check = (what: string, csv: number, dbv: number) => {
  console.log(`${what}: csv ${csv}, db ${dbv}`);
  if (csv !== dbv) problems.push(`${what} differs`);
};
check(`HRM accounts ${year}`, rows, count("SELECT count(*) n FROM property"));
check(`distinct accounts ${year}`, seen.size, count("SELECT count(*) n FROM property"));
check(`capped ${year}`, capped, count("SELECT count(*) n FROM value WHERE tax_year = ? AND assessed > 0 AND taxable > 0 AND taxable < assessed", year));
check("meta properties", rows, Number(m.properties));
check("meta capped", capped, Number(m.capped_current));
check("rates", 6, count("SELECT count(*) n FROM rate"));

for (const s of samples) {
  const aan = s["Assessment Account Number"];
  const v = db.prepare("SELECT assessed, taxable FROM value WHERE aan = ? AND tax_year = ?").get(aan, year) as { assessed: number; taxable: number } | undefined;
  const p = db.prepare("SELECT street, community FROM property WHERE aan = ?").get(aan) as { street: string; community: string } | undefined;
  const ok = v && p && v.assessed === Number(s["Assessed Value"]) && v.taxable === Number(s["Taxable Assessed Value"]) && p.street === s["Civic Street Name"] && p.community === s["Civic City Name"];
  console.log(`sample ${aan}: ${ok ? "matches" : "MISMATCH"}`);
  if (!ok) problems.push(`sample ${aan}`);
}

if (problems.length) {
  console.log("FAILED:", problems.join("; "));
  process.exit(1);
}
console.log("OK");
