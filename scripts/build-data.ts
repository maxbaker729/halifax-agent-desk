// Builds data/halifax.db from PVSC's public CSVs (HRM only).
//   npm run build-data -- <source folder> <output .db>
// The source folder holds bt58-qu28.csv (values), a859-xvcs.csv (dwellings) and
// ure8-3w7m.csv (Nova Scotia municipal tax rates).
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { addressKey, communityKey, looseKey } from "../src/address.js";
import { readCsv } from "../src/csv.js";
import { INDEXES, SCHEMA } from "../src/db.js";

export type BuildReport = { properties: number; values: number; rates: number };

const HRM_PREFIX = "HALIFAX REGIONAL";
const HRM_RATE_AREA_TYPE = "Halifax Regional";
const VALUES = "bt58-qu28.csv";
const DWELLINGS = "a859-xvcs.csv";
const RATES = "ure8-3w7m.csv";
const VALUES_URL = "https://data.novascotia.ca/d/bt58-qu28";
const RATES_URL = "https://data.novascotia.ca/d/ure8-3w7m";

const int = (s: string): number | null => (s === "" || !/^-?\d+(\.\d+)?$/.test(s) ? null : Math.round(Number(s)));
const real = (s: string): number | null => (s === "" || Number.isNaN(Number(s)) ? null : Number(s));

type Addr = { year: number; civic: string; additional: string; street: string; suffix: string; direction: string; city: string; lat: number | null; lon: number | null };

function pvscRefreshed(srcDir: string, file: string): string {
  const p = join(srcDir, file.replace(".csv", ".meta.json"));
  if (!existsSync(p)) return "unknown";
  const m = JSON.parse(readFileSync(p, "utf8")) as { rowsUpdatedAt?: number };
  return m.rowsUpdatedAt ? new Date(m.rowsUpdatedAt * 1000).toISOString().slice(0, 10) : "unknown";
}

export async function buildDatabase(srcDir: string, outPath: string): Promise<BuildReport> {
  for (const f of [VALUES, DWELLINGS, RATES]) {
    if (!existsSync(join(srcDir, f))) throw new Error(`Missing ${f} in ${srcDir}`);
  }
  rmSync(outPath, { force: true });
  const db = new DatabaseSync(outPath);
  db.exec(SCHEMA);

  // 1. Dwellings: an account listed here is a residential dwelling.
  const dwellings = new Set<string>();
  for await (const r of readCsv(join(srcDir, DWELLINGS))) {
    if (r["Municipal Unit"].startsWith(HRM_PREFIX)) dwellings.add(r["Assessment Account Number"]);
  }

  // 2. Values: every HRM row; remember each account's address from its latest year.
  const addr = new Map<string, Addr>();
  const insValue = db.prepare("INSERT OR REPLACE INTO value (aan, tax_year, assessed, taxable) VALUES (?, ?, ?, ?)");
  let currentYear = 0;
  db.exec("BEGIN");
  for await (const r of readCsv(join(srcDir, VALUES))) {
    if (!r["Municipal Unit"].startsWith(HRM_PREFIX)) continue;
    const aan = r["Assessment Account Number"];
    const year = int(r["Tax Year"]);
    if (!aan || year === null) continue;
    currentYear = Math.max(currentYear, year);
    insValue.run(aan, year, int(r["Assessed Value"]), int(r["Taxable Assessed Value"]));
    const prev = addr.get(aan);
    if (!prev || year >= prev.year) {
      addr.set(aan, {
        year, civic: r["Civic Number"], additional: r["Civic Additional"], street: r["Civic Street Name"],
        suffix: r["Civic Street Suffix"], direction: r["Civic Direction"], city: r["Civic City Name"],
        lat: real(r["Y Map Coordinate"]), lon: real(r["X Map Coordinate"]),
      });
    }
  }
  db.exec("COMMIT");

  // 3. Only accounts on the current roll are kept; history comes along with them.
  const insProp = db.prepare("INSERT INTO property (aan, civic, additional, street, suffix, direction, community, lat, lon, residential) VALUES (?,?,?,?,?,?,?,?,?,?)");
  const insIdx = db.prepare("INSERT INTO address_index (key, loose, community, aan) VALUES (?, ?, ?, ?)");
  let properties = 0;
  db.exec("BEGIN");
  for (const [aan, a] of addr) {
    if (a.year !== currentYear) continue;
    properties++;
    insProp.run(aan, a.civic, a.additional, a.street, a.suffix, a.direction, a.city, a.lat, a.lon, dwellings.has(aan) ? 1 : 0);
    if (a.civic) {
      insIdx.run(addressKey(a.civic, a.additional, a.street, a.suffix, a.direction), looseKey(a.civic, a.additional, a.street), communityKey(a.city), aan);
    }
  }
  db.exec("DELETE FROM value WHERE aan NOT IN (SELECT aan FROM property)");
  db.exec("COMMIT");

  // 4. Rates: HRM's rows for the latest fiscal year in the file.
  const rateRows: { area: string; year: string; rate: number }[] = [];
  for await (const r of readCsv(join(srcDir, RATES))) {
    const rate = real(r["Residential"]);
    if (r["Area Type"] === HRM_RATE_AREA_TYPE && rate !== null) rateRows.push({ area: r["Area"].toUpperCase(), year: r["Year"], rate });
  }
  const latest = rateRows.map((r) => r.year).sort().at(-1);
  const insRate = db.prepare("INSERT INTO rate (area, fiscal_year, residential_rate, source) VALUES (?, ?, ?, ?)");
  const rates = rateRows.filter((r) => r.year === latest);
  for (const r of rates) insRate.run(r.area, r.year, r.rate, RATES_URL);

  // 5. Meta.
  const values = (db.prepare("SELECT count(*) n FROM value").get() as { n: number }).n;
  const capped = (db.prepare("SELECT count(*) n FROM value WHERE tax_year = ? AND assessed > 0 AND taxable > 0 AND taxable < assessed").get(currentYear) as { n: number }).n;
  const insMeta = db.prepare("INSERT INTO meta (k, v) VALUES (?, ?)");
  for (const [k, v] of Object.entries({
    current_tax_year: String(currentYear),
    properties: String(properties),
    capped_current: String(capped),
    values_source: `${VALUES} (${VALUES_URL}), PVSC refreshed ${pvscRefreshed(srcDir, VALUES)}`,
    dwellings_source: `${DWELLINGS} (https://data.novascotia.ca/d/a859-xvcs), PVSC refreshed ${pvscRefreshed(srcDir, DWELLINGS)}`,
    rates_source: `${RATES} (${RATES_URL})`,
    rate_fiscal_year: latest ?? "",
    built_at: new Date().toISOString(),
  })) insMeta.run(k, v);

  db.exec(INDEXES);
  db.exec("VACUUM");
  db.close();
  return { properties, values, rates: rates.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [src, out] = process.argv.slice(2);
  if (!src || !out) {
    console.error("Usage: npm run build-data -- <source folder> <output .db>");
    process.exit(1);
  }
  const t = Date.now();
  const r = await buildDatabase(src, out);
  console.log(`Built ${out}: ${r.properties} properties, ${r.values} values, ${r.rates} rates (${((Date.now() - t) / 1000).toFixed(0)} s)`);
}
