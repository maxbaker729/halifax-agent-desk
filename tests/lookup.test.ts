import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { buildDatabase } from "../scripts/build-data.js";
import { openDb } from "../src/db.js";
import { ATTRIBUTION, DISCLAIMER, LICENCE, lookupHouse } from "../src/lookup.js";

let db: DatabaseSync;
beforeAll(async () => {
  const out = join(mkdtempSync(join(tmpdir(), "had-")), "t.db");
  await buildDatabase(join(import.meta.dirname, "fixtures/pvsc"), out);
  db = openDb(out);
});

describe("lookupHouse", () => {
  it("capped_house", () => {
    const a = lookupHouse(db, "10 Example Avenue, Dartmouth, NS");
    expect(a.matches).toHaveLength(1);
    const m = a.matches[0];
    expect(m.aan).toBe("00000001");
    expect(m.address).toBe("10 EXAMPLE AVE, DARTMOUTH");
    expect(m.tax_year).toBe(2026);
    expect(m.assessed_value).toBe(455000);
    expect(m.taxable_assessed_value).toBe(316000);
    expect(m.capped).toBe(true);
    expect(m.cap_gap).toBe(139000);
    expect(m.tax_estimate.now_about).toBe(3523); // 316,000 × 1.115 %
    expect(m.tax_estimate.after_sale_about).toBe(5073); // 455,000 × 1.115 %
    expect(m.history.map((h) => h.tax_year)).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect(a.match_type).toBe("exact");
    expect(a.more_matches).toBe(false);
  });

  it("uncapped_house", () => {
    const m = lookupHouse(db, "20 sample st halifax").matches[0];
    expect(m.capped).toBe(false);
    expect(m.cap_gap).toBe(0);
    expect(m.tax_estimate.after_sale_about).toBe(m.tax_estimate.now_about);
  });

  it("multi_account_address", () => {
    const a = lookupHouse(db, "100 Harbour St, Halifax");
    expect(a.matches).toHaveLength(3);
    expect(a.match_count).toBe(4);
    expect(a.more_matches).toBe(true);
    expect(a.matches.map((m) => m.aan)).toEqual(["00000003", "00000004", "00000005"]);
  });

  it("unit_given_but_pvsc_lists_none", () => {
    const a = lookupHouse(db, "Apt 3 - 100 Harbour St, Halifax");
    expect(a.unit_note).toMatch(/unit/i);
    expect(a.match_count).toBe(4);
  });

  it("no_match_empty", () => {
    const a = lookupHouse(db, "999 Nowhere Rd, Halifax");
    expect(a.matches).toEqual([]);
    expect(a.match_count).toBe(0);
  });

  it("no_civic_number_no_match_with_note", () => {
    const a = lookupHouse(db, "Example Ave, Dartmouth");
    expect(a.matches).toEqual([]);
    expect(a.note).toMatch(/civic number/i);
  });

  it("wrong_community_is_flagged_not_silent", () => {
    const a = lookupHouse(db, "10 Example Ave, Halifax");
    expect(a.match_type).toBe("other_community");
    expect(a.matches[0].address).toBe("10 EXAMPLE AVE, DARTMOUTH");
    expect(a.note).toMatch(/HALIFAX/);
  });

  it("missing_suffix_gives_loose_candidates", () => {
    const a = lookupHouse(db, "10 Example, Dartmouth");
    expect(a.match_type).toBe("loose");
    expect(a.matches[0].aan).toBe("00000001");
    expect(a.note).toMatch(/street type/i);
  });

  it("no_community_returns_candidates", () => {
    const a = lookupHouse(db, "10 Example Ave");
    expect(a.match_type).toBe("exact");
    expect(a.matches.map((m) => m.aan)).toEqual(["00000001"]);
  });

  it("letter_additional_is_its_own_house", () => {
    expect(lookupHouse(db, "12A Example Ave Dartmouth").matches.map((m) => m.aan)).toEqual(["00000012"]);
  });

  it("odd_values", () => {
    const over = lookupHouse(db, "40 Odd Lane, Halifax").matches[0];
    expect(over.capped).toBe(false);
    expect(over.cap_gap).toBe(0);
    const zero = lookupHouse(db, "50 Zero Rd, Halifax").matches[0];
    expect(zero.capped).toBeNull();
    expect(zero.cap_gap).toBeNull();
    expect(zero.capped_note).toMatch(/zero or blank/i);
    expect(zero.tax_estimate.now_about).toBeNull();
    const gap = lookupHouse(db, "30 Gap Rd, Fall River").matches[0];
    expect(gap.history.map((h) => h.tax_year)).toEqual([2022, 2023, 2025, 2026]);
    expect(gap.tax_estimate.now_about).toEqual({ low: 2123, high: 2453 });
  });

  it("non_residential_has_no_tax_estimate", () => {
    const m = lookupHouse(db, "5 Industrial Dr, Bedford").matches[0];
    expect(m.residential).toBe(false);
    expect(m.tax_estimate.now_about).toBeNull();
    expect(m.tax_estimate.rate_note).toMatch(/not a residential dwelling/i);
  });

  it("attribution_always_present", () => {
    for (const q of ["10 Example Ave Dartmouth", "999 Nowhere Rd", ""]) {
      const a = lookupHouse(db, q);
      expect(a.source).toBe("Contains information licensed under the Open Data & Information Government Licence – PVSC & Participating Municipalities");
      expect(a.licence).toBe("https://www.pvsc.ca/en/home/datazone/datazone-license.aspx");
      expect(a.estimate_disclaimer).toBe("Estimates from public data, not a tax bill.");
    }
    expect(ATTRIBUTION).toContain("PVSC");
    expect(LICENCE).toContain("pvsc.ca");
    expect(DISCLAIMER).toContain("not a tax bill");
  });

  it("after_sale_rule_text", () => {
    expect(lookupHouse(db, "10 Example Ave Dartmouth").matches[0].after_sale_rule).toBe("PVSC removes the cap for the year following a non-family sale");
  });
});
