// The answer an agent gets for one address query.
import type { DatabaseSync } from "node:sqlite";
import { parseCandidates, type Parse } from "./address.js";
import { estimateTax, type Rate } from "./tax.js";

export const ATTRIBUTION = "Contains information licensed under the Open Data & Information Government Licence – PVSC & Participating Municipalities";
export const LICENCE = "https://www.pvsc.ca/en/home/datazone/datazone-license.aspx";
export const DISCLAIMER = "Estimates from public data, not a tax bill.";
export const AFTER_SALE_RULE = "PVSC removes the cap for the year following a non-family sale";

type Amount = number | { low: number; high: number } | null;

export type Match = {
  aan: string;
  address: string;
  community: string;
  residential: boolean;
  tax_year: number;
  assessed_value: number | null;
  taxable_assessed_value: number | null;
  capped: boolean | null;
  cap_gap: number | null;
  capped_note?: string;
  history: { tax_year: number; assessed: number | null; taxable: number | null }[];
  tax_estimate: { now_about: Amount; after_sale_about: Amount; rate_year: string | null; rate_note: string };
  after_sale_rule: string;
};

export type MatchType = "exact" | "loose" | "other_community" | "none";

export type Answer = {
  query: string;
  matches: Match[];
  match_count: number;
  more_matches: boolean;
  match_type: MatchType;
  note?: string;
  unit_note?: string;
  source: string;
  licence: string;
  estimate_disclaimer: string;
};

type PropRow = { aan: string; civic: string; additional: string; street: string; suffix: string; direction: string; community: string; residential: number };
type ValueRow = { tax_year: number; assessed: number | null; taxable: number | null };

function findAans(db: DatabaseSync, parses: Parse[]): { aans: string[]; type: MatchType; asked: string | null } {
  const q = (col: "key" | "loose", value: string, community: string | null) => {
    const sql = `SELECT DISTINCT aan FROM address_index WHERE ${col} = ?${community ? " AND community = ?" : ""} ORDER BY aan`;
    return (db.prepare(sql).all(...(community ? [value, community] : [value])) as { aan: string }[]).map((r) => r.aan);
  };
  const usable = parses.filter((p) => p.civic);
  // 1. Exact key, in the community asked for (or anywhere, if none was given).
  // 2. Same civic number and street name, any street type (PVSC's odd suffixes).
  // 3. A community was given but nothing is there: the same address elsewhere, flagged.
  for (const col of ["key", "loose"] as const) {
    for (const p of usable) {
      const aans = q(col, p[col], p.community);
      if (aans.length) return { aans, type: col === "key" ? "exact" : "loose", asked: p.community };
    }
  }
  for (const col of ["key", "loose"] as const) {
    for (const p of usable.filter((x) => x.community)) {
      const aans = q(col, p[col], null);
      if (aans.length) return { aans, type: "other_community", asked: p.community };
    }
  }
  return { aans: [], type: "none", asked: null };
}

function describe(p: PropRow): string {
  const street = [`${p.civic}${p.additional}`, p.street, p.suffix, p.direction].filter(Boolean).join(" ");
  return `${street}, ${p.community}`;
}

function match(db: DatabaseSync, aan: string, rates: Rate[]): Match {
  const p = db.prepare("SELECT aan, civic, additional, street, suffix, direction, community, residential FROM property WHERE aan = ?").get(aan) as PropRow;
  const history = db.prepare("SELECT tax_year, assessed, taxable FROM value WHERE aan = ? ORDER BY tax_year").all(aan) as ValueRow[];
  const cur = history[history.length - 1];
  const a = cur.assessed, t = cur.taxable;
  const valid = a !== null && t !== null && a > 0 && t > 0;
  const capped = valid ? t! < a! : null;
  const residential = p.residential === 1;
  const now = estimateTax(p.community, residential, valid ? t : null, rates);
  const after = estimateTax(p.community, residential, valid ? a : null, rates);
  return {
    aan,
    address: describe(p),
    community: p.community,
    residential,
    tax_year: cur.tax_year,
    assessed_value: a,
    taxable_assessed_value: t,
    capped,
    cap_gap: capped === null ? null : capped ? a! - t! : 0,
    ...(capped === null ? { capped_note: "PVSC lists a zero or blank value for this account, so whether it is capped is unknown." } : {}),
    history: history.map((h) => ({ tax_year: h.tax_year, assessed: h.assessed, taxable: h.taxable })),
    tax_estimate: { now_about: now.about, after_sale_about: after.about, rate_year: now.rate_year, rate_note: now.note },
    after_sale_rule: AFTER_SALE_RULE,
  };
}

export function lookupHouse(db: DatabaseSync, query: string, max = 3): Answer {
  const base = { query, source: ATTRIBUTION, licence: LICENCE, estimate_disclaimer: DISCLAIMER };
  const parses = parseCandidates(query);
  const unit = parses[0]?.unit ?? null;
  const unitNote = unit ? { unit_note: `PVSC's file lists no unit numbers, so unit ${unit} can't be told apart from other accounts at this civic address.` } : {};
  if (!parses.some((p) => p.civic)) {
    return { ...base, matches: [], match_count: 0, more_matches: false, match_type: "none", note: "Give a civic number and a street, e.g. \"12 Example Ave, Dartmouth\".", ...unitNote };
  }
  const found = findAans(db, parses);
  const rates = db.prepare("SELECT area, fiscal_year, residential_rate FROM rate").all() as Rate[];
  const notes: Record<MatchType, string | undefined> = {
    exact: undefined,
    loose: "No exact match with that street type; these accounts share the civic number and street name.",
    other_community: `No match in ${found.asked ?? "that community"}; the same address appears in another community.`,
    none: "No account at that address in PVSC's HRM file.",
  };
  const note = notes[found.type];
  return {
    ...base,
    matches: found.aans.slice(0, max).map((aan) => match(db, aan, rates)),
    match_count: found.aans.length,
    more_matches: found.aans.length > max,
    match_type: found.type,
    ...(note ? { note } : {}),
    ...unitNote,
  };
}
