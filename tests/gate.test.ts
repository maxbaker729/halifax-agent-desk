import { describe, expect, it } from "vitest";
import { Hono } from "hono";
import { identityGate, SELF_AGENT_LIMIT, type Verifier } from "../src/gate/identity.js";
import { dailyLimit } from "../src/gate/limit.js";

type Params = Parameters<Verifier["verify"]>[0];

const ok = (nullifier: bigint, agentId = 7n) => ({
  valid: true, agentAddress: "0xabc", agentKey: "0x00", agentId, agentCount: 1n, nullifier,
});

function fakeVerifier(answer: (p: Params) => unknown): Verifier & { seen: Params[] } {
  const seen: Params[] = [];
  return { seen, verify: async (p: Params) => { seen.push(p); return answer(p) as Awaited<ReturnType<Verifier["verify"]>>; } };
}

const SIGNED = { "x-self-agent-signature": "0xsig", "x-self-agent-timestamp": "1764270000000" };

function app(v: Verifier, limit?: ReturnType<typeof dailyLimit>, status = 200) {
  const a = new Hono();
  a.use("/v1/*", identityGate(v));
  if (limit) a.use("/v1/*", limit);
  a.all("/v1/house", (c) => c.json({ agent: c.get("agent") }, status as 200));
  return a;
}

describe("identityGate", () => {
  it("unsigned_403", async () => {
    const v = fakeVerifier(() => ok(1n));
    const r = await app(v).request("/v1/house?address=x");
    expect(r.status).toBe(403);
    const body = await r.json();
    expect(body.error).toBe("Verified agents only. Register with Self Agent ID: https://docs.self.xyz/docs/agent-id/quickstart");
    expect(body.reason).toMatch(/signature/i);
    expect(v.seen).toHaveLength(0);
  });

  it("unverified_403_keeps_reason", async () => {
    const v = fakeVerifier(() => ({ ...ok(0n), valid: false, agentId: 0n, error: "Agent not verified on-chain" }));
    const r = await app(v).request("/v1/house?address=x", { headers: SIGNED });
    expect(r.status).toBe(403);
    expect((await r.json()).reason).toBe("Agent not verified on-chain");
  });

  it("verifier_throws_503", async () => {
    const v = fakeVerifier(() => { throw new Error("RPC down"); });
    const r = await app(v).request("/v1/house?address=x", { headers: SIGNED });
    expect(r.status).toBe(503);
    expect((await r.json()).error).toBe("Agent verification unavailable, try again later");
  });

  it("missing_nullifier_fails_closed_503", async () => {
    const r = await app(fakeVerifier(() => ok(0n))).request("/v1/house?address=x", { headers: SIGNED });
    expect(r.status).toBe(503);
  });

  it("verified_sets_agent", async () => {
    const r = await app(fakeVerifier(() => ok(42n, 9n))).request("/v1/house?address=x", { headers: SIGNED });
    expect(r.status).toBe(200);
    expect((await r.json()).agent).toEqual({ agentId: "9", nullifier: "42", address: "0xabc" });
  });

  it("passes_method_path_query_and_headers", async () => {
    const v = fakeVerifier(() => ok(1n));
    await app(v).request("http://desk.test/v1/house?address=12%20Example", { headers: { ...SIGNED, "x-self-agent-keytype": "ed25519", "x-self-agent-key": "0xkey" } });
    expect(v.seen[0]).toMatchObject({ signature: "0xsig", timestamp: "1764270000000", method: "GET", url: "/v1/house?address=12%20Example", keytype: "ed25519", agentKey: "0xkey" });
  });

  it("raw_body_passed_unmodified", async () => {
    const v = fakeVerifier(() => ok(1n));
    const raw = '{ "address" :  "12 Example Ave"  }';
    const r = await app(v).request("/v1/house", { method: "POST", headers: { ...SIGNED, "content-type": "application/json" }, body: raw });
    expect(r.status).toBe(200);
    expect(v.seen[0].body).toBe(raw);
  });

  it("self_limit_is_the_mainnet_maximum", () => {
    // Above 0 so the verifier reads the person's nullifier; 10 is Self's mainnet cap per person.
    expect(SELF_AGENT_LIMIT).toBe(10);
  });
});

describe("dailyLimit", () => {
  const byNullifier: Record<string, bigint> = { "0xA": 42n, "0xB": 42n, "0xC": 77n };
  const v = fakeVerifier((p) => ok(byNullifier[p.signature]));
  const signedAs = (sig: string) => ({ headers: { ...SIGNED, "x-self-agent-signature": sig } });

  it("two_agents_same_nullifier_share_limit", async () => {
    const a = app(v, dailyLimit(2));
    expect((await a.request("/v1/house", signedAs("0xA"))).status).toBe(200);
    expect((await a.request("/v1/house", signedAs("0xB"))).status).toBe(200);
    const r = await a.request("/v1/house", signedAs("0xA"));
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: "Daily limit reached for this person", limit: 2 });
    expect((await a.request("/v1/house", signedAs("0xC"))).status).toBe(200); // another person
  });

  it("only_served_answers_count", async () => {
    const a = app(v, dailyLimit(1), 402);
    for (let i = 0; i < 3; i++) expect((await a.request("/v1/house", signedAs("0xA"))).status).toBe(402);
  });

  it("limit_resets_next_utc_day", async () => {
    let now = new Date("2026-12-01T23:59:00Z");
    const a = app(v, dailyLimit(1, () => now));
    expect((await a.request("/v1/house", signedAs("0xA"))).status).toBe(200);
    expect((await a.request("/v1/house", signedAs("0xA"))).status).toBe(429);
    now = new Date("2026-12-02T00:00:01Z");
    expect((await a.request("/v1/house", signedAs("0xA"))).status).toBe(200);
  });
});
