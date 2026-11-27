import { describe, expect, it } from "vitest";
import { addressKey, communityKey, looseKey, normaliseAddress, parseCandidates } from "../src/address.js";

describe("normaliseAddress", () => {
  it("same_key_from_query_and_pvsc_columns", () => {
    const q = normaliseAddress("12 Example Avenue, Dartmouth");
    expect(q.key).toBe(addressKey("12", "", "EXAMPLE", "AVE", ""));
    expect(q.community).toBe(communityKey("DARTMOUTH"));
    expect(q.civic).toBe("12");
  });

  it("normalises_postal_and_province", () => {
    const a = normaliseAddress("12 Example Avenue, Dartmouth, NS B2W 1A1");
    const b = normaliseAddress("12 Example Avenue, Dartmouth, Nova Scotia, Canada");
    const c = normaliseAddress("12 Example Ave Dartmouth NS B2W1A1");
    for (const x of [a, b, c]) {
      expect(x.key).toBe(addressKey("12", "", "EXAMPLE", "AVE", ""));
      expect(x.community).toBe("DARTMOUTH");
    }
  });

  it("suffix_and_direction_abbreviations", () => {
    const pairs: [string, string][] = [
      ["STREET", "ST"], ["AVENUE", "AVE"], ["DRIVE", "DR"], ["ROAD", "RD"],
      ["CRESCENT", "CRES"], ["COURT", "CRT"], ["PLACE", "PL"], ["TERRACE", "TERR"],
      ["BOULEVARD", "BLVD"], ["HIGHWAY", "HWY"], ["LN", "LANE"],
    ];
    for (const [word, abbr] of pairs) {
      expect(normaliseAddress(`5 Oak ${word}`).key).toBe(addressKey("5", "", "OAK", abbr, ""));
    }
    expect(normaliseAddress("5 Main Street West").key).toBe(addressKey("5", "", "MAIN", "ST", "W"));
    expect(normaliseAddress("5 Main St N").key).toBe(addressKey("5", "", "MAIN", "ST", "N"));
  });

  it("pvsc_side_suffix_synonyms_meet", () => {
    // PVSC itself has both COURT and CRT, AV and AVE, and filler values meaning "none".
    expect(addressKey("5", "", "OAK", "COURT", "")).toBe(addressKey("5", "", "OAK", "CRT", ""));
    expect(addressKey("5", "", "OAK", "AV", "")).toBe(addressKey("5", "", "OAK", "AVE", ""));
    expect(addressKey("5", "", "OAK", "NOT APPL", "")).toBe(addressKey("5", "", "OAK", "", ""));
    expect(addressKey("5", "", "OAK", "UNKNOWN", "")).toBe(addressKey("5", "", "OAK", "", ""));
  });

  it("unit_prefix", () => {
    const want = addressKey("12", "", "EXAMPLE", "AVE", "");
    for (const s of ["apt 3 - 12 example ave", "3-12 Example Ave", "Unit 3, 12 Example Ave", "12 Example Ave Apt 3", "#3 12 Example Ave"]) {
      const x = normaliseAddress(s);
      expect(x.unit, s).toBe("3");
      expect(x.key, s).toBe(want);
    }
  });

  it("civic_additional_letter_and_half", () => {
    expect(normaliseAddress("12A Example Ave").key).toBe(addressKey("12", "A", "EXAMPLE", "AVE", ""));
    expect(normaliseAddress("12 A Example Ave").key).toBe(addressKey("12", "A", "EXAMPLE", "AVE", ""));
    expect(normaliseAddress("12 1/2 Example Ave").key).toBe(addressKey("12", "1/2", "EXAMPLE", "AVE", ""));
  });

  it("no_community", () => {
    const x = normaliseAddress("12 Example Ave");
    expect(x.community).toBeNull();
  });

  it("community_after_suffix_without_comma", () => {
    const x = normaliseAddress("12 Example Ave Cole Harbour");
    expect(x.key).toBe(addressKey("12", "", "EXAMPLE", "AVE", ""));
    expect(x.community).toBe("COLE HARBOUR");
  });

  it("punctuation_and_case", () => {
    expect(normaliseAddress("12 peggy's cove rd.").key).toBe(addressKey("12", "", "PEGGY'S COVE", "RD", ""));
    expect(normaliseAddress("12 Saint Margarets Bay Rd").key).toBe(addressKey("12", "", "ST MARGARETS BAY", "RD", ""));
    expect(normaliseAddress("  12   EXAMPLE   ave  ").key).toBe(addressKey("12", "", "EXAMPLE", "AVE", ""));
  });

  it("no_civic_number_gives_null_civic", () => {
    const x = normaliseAddress("Example Ave, Dartmouth");
    expect(x.civic).toBeNull();
  });
});

describe("parseCandidates", () => {
  it("no_suffix_no_comma_tries_trailing_words_as_community", () => {
    // "12 Example Lower Sackville": the suffix is missing, so the community can't be
    // split off by rule; the candidates try each split, longest street first.
    const c = parseCandidates("12 Example Lower Sackville");
    const pairs = c.map((p) => [p.loose, p.community]);
    expect(pairs).toContainEqual([looseKey("12", "", "EXAMPLE"), "LOWER SACKVILLE"]);
    expect(pairs[0]).toEqual([looseKey("12", "", "EXAMPLE LOWER SACKVILLE"), null]);
  });
});
