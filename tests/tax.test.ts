import { describe, expect, it } from "vitest";
import { estimateTax, type Rate } from "../src/tax.js";

// The HRM rows of ure8-3w7m for 2025/2026, as read from the file on 2026-11-27.
const RATES: Rate[] = [
  { area: "HALIFAX", fiscal_year: "2025/2026", residential_rate: 1.115 },
  { area: "DARTMOUTH", fiscal_year: "2025/2026", residential_rate: 1.115 },
  { area: "BEDFORD", fiscal_year: "2025/2026", residential_rate: 1.115 },
  { area: "COUNTY URBAN", fiscal_year: "2025/2026", residential_rate: 1.115 },
  { area: "COUNTY SUBURBAN", fiscal_year: "2025/2026", residential_rate: 1.082 },
  { area: "COUNTY RURAL", fiscal_year: "2025/2026", residential_rate: 0.965 },
];

describe("estimateTax", () => {
  it("halifax_dartmouth_bedford_single_rate", () => {
    for (const c of ["HALIFAX", "DARTMOUTH", "BEDFORD"]) {
      const t = estimateTax(c, true, 316000, RATES);
      expect(t.about).toBe(3523); // 316,000 × 1.115 / 100 = 3,523.4
      expect(t.rate_year).toBe("2025/2026");
    }
  });

  it("other_community_range_of_three_county_rows", () => {
    const t = estimateTax("FALL RIVER", true, 220000, RATES);
    expect(t.about).toEqual({ low: 2123, high: 2453 }); // 0.965 % and 1.115 %
    expect(t.note).toMatch(/urban, suburban and rural/);
  });

  it("no_community_uses_the_county_range_too", () => {
    expect(estimateTax(null, true, 100000, RATES).about).toEqual({ low: 965, high: 1115 });
  });

  it("non_residential_null_with_note", () => {
    const t = estimateTax("HALIFAX", false, 900000, RATES);
    expect(t.about).toBeNull();
    expect(t.note).toMatch(/not a residential dwelling/i);
  });

  it("zero_or_missing_value_null_with_note", () => {
    expect(estimateTax("HALIFAX", true, 0, RATES).about).toBeNull();
    expect(estimateTax("HALIFAX", true, null, RATES).about).toBeNull();
  });

  it("missing_rate_rows_null_with_note", () => {
    const t = estimateTax("HALIFAX", true, 300000, []);
    expect(t.about).toBeNull();
    expect(t.rate_year).toBeNull();
    expect(t.note).toMatch(/no published rate/i);
  });

  it("note_names_rate_year_and_extras", () => {
    const t = estimateTax("DARTMOUTH", true, 300000, RATES);
    expect(t.note).toContain("2025/2026");
    expect(t.note).toContain("area rates and flat charges extra");
  });
});
