// The public decision log: one JSON line per decision. Never holds the queried address.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

export type Decision = {
  at: string;
  decision: "served" | "refused" | "limited" | "not_found" | "payment_failed" | "unavailable";
  agentId: string | null;
  community: string | null;
  tx: string | null;
};

export function logDecision(path: string, d: Decision): void {
  mkdirSync(dirname(path), { recursive: true });
  // Field by field, so nothing else (an address, a query) can ever reach the file.
  const line: Decision = { at: d.at, decision: d.decision, agentId: d.agentId, community: d.community, tx: d.tx };
  appendFileSync(path, JSON.stringify(line) + "\n");
}

export function recentDecisions(path: string, n = 50): Decision[] {
  if (!existsSync(path)) return [];
  const out: Decision[] = [];
  const lines = readFileSync(path, "utf8").split("\n");
  for (let i = lines.length - 1; i >= 0 && out.length < n; i--) {
    if (!lines[i]) continue;
    try { out.push(JSON.parse(lines[i]) as Decision); } catch { /* a torn line from a crash */ }
  }
  return out;
}
