import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { addressKey } from "../src/address.js";
import { buildDatabase, type BuildReport } from "../scripts/build-data.js";
import { openDb } from "../src/db.js";

const SRC = join(import.meta.dirname, "fixtures/pvsc");
let db: DatabaseSync;
let report: BuildReport;

beforeAll(async () => {
  const out = join(mkdtempSync(join(tmpdir(), "had-")), "t.db");
  report = await buildDatabase(SRC, out);
  db = openDb(out);
});

const one = (sql: string, ...p: (string | number)[]) => db.prepare(sql).get(...p) as Record<string, unknown> | undefined;

describe("buildDatabase", () => {
  it("hrm_only", () => {
    expect(one("SELECT * FROM property WHERE aan = ?", "09999999")).toBeUndefined();
    expect(one("SELECT count(*) n FROM value WHERE aan = ?", "09999999")!.n).toBe(0);
  });

  it("residential_flag_from_dwelling_file", () => {
    expect(one("SELECT residential FROM property WHERE aan = ?", "00000001")!.residential).toBe(1);
    expect(one("SELECT residential FROM property WHERE aan = ?", "00000007")!.residential).toBe(0);
  });

  it("values_by_year", () => {
    const rows = db.prepare("SELECT tax_year, assessed, taxable FROM value WHERE aan = ? ORDER BY tax_year").all("00000001");
    expect(rows).toHaveLength(5);
    expect(rows[0]).toEqual({ tax_year: 2022, assessed: 380000, taxable: 285000 });
    expect(rows[4]).toEqual({ tax_year: 2026, assessed: 455000, taxable: 316000 });
    const gap = db.prepare("SELECT tax_year FROM value WHERE aan = ? ORDER BY tax_year").all("00000008").map((r) => r.tax_year);
    expect(gap).toEqual([2022, 2023, 2025, 2026]);
  });

  it("condo_accounts_share_key", () => {
    const key = addressKey("100", "", "HARBOUR", "ST", "");
    const aans = db.prepare("SELECT aan FROM address_index WHERE key = ? ORDER BY aan").all(key).map((r) => r.aan);
    expect(aans).toEqual(["00000003", "00000004", "00000005", "00000006"]);
  });

  it("current_roll_only_indexed", () => {
    // An account last seen in 2023 is no longer on the roll: kept nowhere in the index.
    expect(one("SELECT * FROM address_index WHERE aan = ?", "00000011")).toBeUndefined();
    expect(one("SELECT * FROM property WHERE aan = ?", "00000011")).toBeUndefined();
  });

  it("rates_hrm_latest_year", () => {
    const rows = db.prepare("SELECT area, fiscal_year, residential_rate FROM rate ORDER BY area").all();
    expect(rows).toHaveLength(6);
    expect(rows.every((r) => r.fiscal_year === "2025/2026")).toBe(true);
    expect(rows.find((r) => r.area === "COUNTY RURAL")!.residential_rate).toBe(0.965);
  });

  it("meta_has_sources_and_counts", () => {
    const meta = Object.fromEntries(db.prepare("SELECT k, v FROM meta").all().map((r) => [r.k, r.v]));
    expect(meta.current_tax_year).toBe("2026");
    expect(meta.properties).toBe("11");
    expect(meta.capped_current).toBe("7");
    expect(meta.values_source).toContain("bt58-qu28");
    expect(meta.rates_source).toContain("ure8-3w7m");
    expect(meta.built_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(report).toEqual({ properties: 11, values: 19, rates: 6 });
  });

  it("opened_read_only", () => {
    expect(() => db.exec("DELETE FROM meta")).toThrow();
  });
});
