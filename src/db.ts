import { DatabaseSync } from "node:sqlite";

export const SCHEMA = `
CREATE TABLE property (
  aan TEXT PRIMARY KEY, civic TEXT, additional TEXT, street TEXT, suffix TEXT,
  direction TEXT, community TEXT, lat REAL, lon REAL, residential INTEGER NOT NULL
);
CREATE TABLE value (
  aan TEXT NOT NULL, tax_year INTEGER NOT NULL, assessed INTEGER, taxable INTEGER,
  PRIMARY KEY (aan, tax_year)
);
CREATE TABLE address_index (key TEXT NOT NULL, loose TEXT NOT NULL, community TEXT NOT NULL, aan TEXT NOT NULL);
CREATE TABLE rate (area TEXT NOT NULL, fiscal_year TEXT NOT NULL, residential_rate REAL NOT NULL, source TEXT NOT NULL);
CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
`;

export const INDEXES = `
CREATE INDEX address_key ON address_index(key);
CREATE INDEX address_loose ON address_index(loose);
`;

/** Opens the built Halifax database read-only. */
export function openDb(path: string): DatabaseSync {
  return new DatabaseSync(path, { readOnly: true });
}

export function meta(db: DatabaseSync): Record<string, string> {
  const rows = db.prepare("SELECT k, v FROM meta").all() as { k: string; v: string }[];
  return Object.fromEntries(rows.map((r) => [r.k, r.v]));
}
