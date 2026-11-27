import { appendFileSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { logDecision, recentDecisions, type Decision } from "../src/log.js";

const tmp = () => join(mkdtempSync(join(tmpdir(), "had-log-")), "sub", "d.jsonl");
const d = (at: string, decision: Decision["decision"] = "served"): Decision => ({ at, decision, agentId: "9", community: "DARTMOUTH", tx: null });

describe("decision log", () => {
  it("log_never_contains_address", () => {
    const p = tmp();
    logDecision(p, { ...d("2026-12-01T10:00:00Z"), address: "12 EXAMPLE AVE", query: "12 Example Ave" } as Decision);
    const line = readFileSync(p, "utf8");
    expect(line).not.toMatch(/EXAMPLE/i);
    expect(JSON.parse(line)).toEqual(d("2026-12-01T10:00:00Z"));
  });

  it("recent_returns_latest_first", () => {
    const p = tmp();
    for (let i = 1; i <= 5; i++) logDecision(p, d(`2026-12-01T10:0${i}:00Z`, i % 2 ? "served" : "refused"));
    const r = recentDecisions(p, 3);
    expect(r.map((x) => x.at)).toEqual(["2026-12-01T10:05:00Z", "2026-12-01T10:04:00Z", "2026-12-01T10:03:00Z"]);
  });

  it("missing_file_is_empty", () => {
    expect(recentDecisions(tmp())).toEqual([]);
  });

  it("skips_a_torn_last_line", () => {
    const p = tmp();
    logDecision(p, d("2026-12-01T10:00:00Z"));
    appendFileSync(p, '{"at":"2026-12-01T1');
    expect(recentDecisions(p)).toHaveLength(1);
  });
});
