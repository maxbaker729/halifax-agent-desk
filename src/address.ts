// Turns a typed address and PVSC's address columns into the same lookup key.
//
// The suffix table is built from the values PVSC actually uses in the HRM 2026 rows
// of "Assessed Value and Taxable Assessed Value History" (counted 2026-11-27): the
// target of every entry is a value present in PVSC's `Civic Street Suffix` column.
// Unknown suffixes are left as typed; the loose key (no suffix) still finds them as
// candidates, so an odd PVSC value (CLO, GRE, WATER AC…) is never guessed at.

export type Parse = {
  key: string; // civic+additional | street | suffix | direction
  loose: string; // civic+additional | street (no suffix, no direction)
  civic: string | null;
  unit: string | null;
  community: string | null;
};

// Full words people type → the abbreviation PVSC stores.
const SUFFIX: Record<string, string> = {
  ROAD: "RD", RD: "RD",
  DRIVE: "DR", DR: "DR",
  STREET: "ST", ST: "ST",
  AVENUE: "AVE", AVE: "AVE", AV: "AVE",
  CRESCENT: "CRES", CRES: "CRES",
  COURT: "CRT", CRT: "CRT", CT: "CRT",
  LANE: "LANE", LN: "LANE",
  HIGHWAY: "HWY", HWY: "HWY",
  WAY: "WAY",
  PLACE: "PL", PL: "PL",
  TERRACE: "TERR", TERR: "TERR", TER: "TERR",
  RUN: "RUN",
  BOULEVARD: "BLVD", BLVD: "BLVD",
  CLOSE: "CLOSE",
  RIDGE: "RIDGE",
  GROVE: "GROVE",
  CIRCLE: "CIR", CIR: "CIR",
  HILL: "HILL",
  TRAIL: "TRAIL", TRL: "TRAIL",
  ROW: "ROW",
  PARKWAY: "PKY", PKY: "PKY", PKWY: "PKY",
  LOOP: "LOOP",
  GATE: "GATE",
  WALK: "WALK",
  PASS: "PASS",
  GREEN: "GREEN",
  CROSS: "CROSS",
  HEIGHTS: "HTS", HTS: "HTS",
  PATH: "PATH",
  LANDING: "LANDNG", LANDNG: "LANDNG",
  SQUARE: "SQ", SQ: "SQ",
  WOODS: "WOODS",
  HOLLOW: "HOLLOW",
  ISLAND: "ISLAND",
  POINT: "PT", PT: "PT",
  CREST: "CREST",
  COVE: "COVE",
  TURN: "TURN",
};

// PVSC filler values that mean "no suffix".
const NO_SUFFIX = new Set(["", "NOT APPL", "UNKNOWN"]);

const DIRECTION: Record<string, string> = {
  N: "N", NORTH: "N", S: "S", SOUTH: "S", E: "E", EAST: "E", W: "W", WEST: "W",
};

const UNIT_WORD = "(?:APT|APARTMENT|UNIT|SUITE|STE|#)";

/** Upper case, apostrophes dropped, other punctuation to spaces, spaces collapsed. */
function clean(s: string): string {
  return s
    .toUpperCase()
    .replace(/['’`]/g, "")
    .replace(/[^A-Z0-9/#\- ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanStreet(s: string): string {
  const words = clean(s).replace(/[-/]/g, " ").split(" ").filter(Boolean);
  if (words[0] === "SAINT") words[0] = "ST";
  if (words[0] === "MT") words[0] = "MOUNT";
  return words.join(" ");
}

function cleanSuffix(s: string): string {
  const v = clean(s);
  if (NO_SUFFIX.has(v)) return "";
  return SUFFIX[v] ?? v;
}

function cleanDirection(s: string): string {
  const v = clean(s);
  return DIRECTION[v] ?? v;
}

function civicPart(civic: string, additional: string): string {
  const a = clean(additional).replace(/\s+/g, "");
  return clean(civic).replace(/\s+/g, "") + (a === "HALF" ? "1/2" : a);
}

export function communityKey(city: string): string {
  return cleanStreet(city);
}

export function looseKey(civic: string, additional: string, street: string): string {
  return `${civicPart(civic, additional)}|${cleanStreet(street)}`;
}

export function addressKey(civic: string, additional: string, street: string, suffix: string, direction: string): string {
  return `${looseKey(civic, additional, street)}|${cleanSuffix(suffix)}|${cleanDirection(direction)}`;
}

const POSTAL = /\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/g;

/** Drops postal codes, the province and the country, and splits off a unit number. */
function strip(input: string): { parts: string[]; unit: string | null } {
  let s = input.toUpperCase().replace(POSTAL, " ");
  let unit: string | null = null;

  // Leading unit: "APT 3 - 12 …", "UNIT 3, 12 …", "#3 12 …"
  let m = s.match(new RegExp(`^\\s*${UNIT_WORD}\\s*([A-Z0-9]+)\\s*[-,]?\\s*(?=\\d)`));
  if (m) {
    unit = m[1];
    s = s.slice(m[0].length);
  } else {
    // "3-12 …" (unit-civic)
    m = s.match(/^\s*([A-Z0-9]+)\s*-\s*(?=\d+\b)/);
    if (m) {
      unit = m[1];
      s = s.slice(m[0].length);
    }
  }
  // Trailing unit: "…, APT 3" or "… UNIT 3"
  const t = s.match(new RegExp(`[ ,]+${UNIT_WORD}\\s*([A-Z0-9]+)\\s*(?=,|$)`));
  if (!unit && t) {
    unit = t[1];
    s = s.slice(0, t.index) + s.slice((t.index ?? 0) + t[0].length);
  }

  const parts = s
    .split(",")
    .map((p) => clean(p).replace(/\b(NOVA SCOTIA|CANADA)\b/g, "").replace(/ NS$/, "").trim())
    .filter((p) => p && p !== "NS");
  return { parts, unit };
}

function civicOf(words: string[]): { civic: string | null; additional: string; rest: string[] } {
  const first = words[0] ?? "";
  const m = first.match(/^(\d+)([A-Z])?$/);
  if (!m) return { civic: null, additional: "", rest: words };
  let additional = m[2] ?? "";
  let rest = words.slice(1);
  if (!additional && (rest[0] === "1/2" || rest[0] === "HALF")) {
    additional = "1/2";
    rest = rest.slice(1);
  } else if (!additional && rest.length >= 3 && /^[A-H]$/.test(rest[0])) {
    additional = rest[0];
    rest = rest.slice(1);
  }
  return { civic: m[1], additional, rest };
}

function make(civic: string | null, additional: string, street: string[], suffix: string, direction: string, unit: string | null, community: string[] | null): Parse {
  const c = civic ?? "";
  const st = street.join(" ");
  return {
    key: addressKey(c, additional, st, suffix, direction),
    loose: looseKey(c, additional, st),
    civic: civic ? civicPart(civic, additional) : null,
    unit,
    community: community && community.length ? communityKey(community.join(" ")) : null,
  };
}

/**
 * Every reasonable reading of the input, most likely first. The lookup tries each
 * against the index and keeps only exact key matches, so a wrong reading costs
 * nothing but a miss.
 */
export function parseCandidates(input: string): Parse[] {
  const { parts, unit } = strip(input);
  if (!parts.length) return [];
  const words = parts[0].replace(/[-/](?!2\b)/g, " ").split(" ").filter(Boolean);
  const { civic, additional, rest } = civicOf(words);
  const commaCommunity = parts.length > 1 ? parts[1].split(" ") : null;
  const out: Parse[] = [];

  // Suffix positions, rightmost first. A direction may follow the suffix.
  for (let j = rest.length - 1; j >= 1; j--) {
    if (!(rest[j] in SUFFIX)) continue;
    let after = rest.slice(j + 1);
    let direction = "";
    if (after.length && after[0] in DIRECTION) {
      direction = after[0];
      after = after.slice(1);
    }
    if (commaCommunity && after.length) continue; // a comma said where the community starts
    out.push(make(civic, additional, rest.slice(0, j), rest[j], direction, unit, commaCommunity ?? (after.length ? after : null)));
  }

  // No suffix: the whole remainder is the street, or trailing words are the community.
  out.push(make(civic, additional, rest, "", "", unit, commaCommunity));
  if (!commaCommunity) {
    for (let k = 1; k <= Math.min(5, rest.length - 1); k++) {
      out.push(make(civic, additional, rest.slice(0, rest.length - k), "", "", unit, rest.slice(rest.length - k)));
    }
  }
  return out;
}

/** The most likely reading of the input. */
export function normaliseAddress(input: string): Parse {
  return parseCandidates(input)[0] ?? { key: "", loose: "", civic: null, unit: null, community: null };
}
