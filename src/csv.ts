import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

/** Splits one CSV line (double-quoted fields, "" escapes). PVSC rows have no embedded newlines. */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Streams a CSV file as header-keyed rows, never loading it whole. */
export async function* readCsv(path: string): AsyncGenerator<Record<string, string>> {
  const rl = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  let header: string[] | null = null;
  for await (const raw of rl) {
    const line = raw.replace(/^﻿/, "");
    if (!line) continue;
    const f = splitCsvLine(line);
    if (!header) { header = f.map((h) => h.trim()); continue; }
    const row: Record<string, string> = {};
    header.forEach((h, i) => { row[h] = (f[i] ?? "").trim(); });
    yield row;
  }
}
