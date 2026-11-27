// Approximate municipal residential tax: value × HRM's residential rate per $100.
// HRM publishes one row each for Halifax, Dartmouth and Bedford, and county urban,
// suburban and rural rows. The roll doesn't say which county service area a property
// is in, so any other community gets the range of the three county rows.

export type Rate = { area: string; fiscal_year: string; residential_rate: number };
export type Estimate = { about: number | { low: number; high: number } | null; rate_year: string | null; note: string };

const CITY_ROWS = new Set(["HALIFAX", "DARTMOUTH", "BEDFORD"]);
const COUNTY_ROWS = ["COUNTY URBAN", "COUNTY SUBURBAN", "COUNTY RURAL"];
const EXTRAS = "area rates and flat charges extra";

const dollars = (value: number, rate: number) => Math.round((value * rate) / 100);
const title = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export function estimateTax(community: string | null, residential: boolean, value: number | null, rates: Rate[]): Estimate {
  if (!residential) {
    return { about: null, rate_year: null, note: "No estimate: not a residential dwelling in PVSC's dwelling file, and other property types pay different rates." };
  }
  if (value === null || !(value > 0)) {
    return { about: null, rate_year: null, note: "No estimate: PVSC lists a zero or blank value for this account." };
  }
  const byArea = new Map(rates.map((r) => [r.area, r]));
  if (community && CITY_ROWS.has(community)) {
    const r = byArea.get(community);
    if (!r) return { about: null, rate_year: null, note: `No estimate: no published rate for ${title(community)} in the province's rate file.` };
    return {
      about: dollars(value, r.residential_rate),
      rate_year: r.fiscal_year,
      note: `${title(community)} residential rate ${r.residential_rate} per $100 (${r.fiscal_year}, the latest published); ${EXTRAS}.`,
    };
  }
  const county = COUNTY_ROWS.map((a) => byArea.get(a)).filter((r): r is Rate => !!r);
  if (county.length !== COUNTY_ROWS.length) {
    return { about: null, rate_year: null, note: "No estimate: no published rate for HRM's county service areas in the province's rate file." };
  }
  const lo = Math.min(...county.map((r) => r.residential_rate));
  const hi = Math.max(...county.map((r) => r.residential_rate));
  return {
    about: { low: dollars(value, lo), high: dollars(value, hi) },
    rate_year: county[0].fiscal_year,
    note: `Range of HRM's county urban, suburban and rural residential rates, ${lo}–${hi} per $100 (${county[0].fiscal_year}, the latest published): the roll doesn't say which service area applies; ${EXTRAS}.`,
  };
}
