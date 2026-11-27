import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { SelfAgent, SelfAgentVerifier } from "@selfxyz/agent-sdk";
import { decodePaymentRequiredHeader, decodePaymentResponseHeader } from "@x402/core/http";
import type { FacilitatorClient } from "@x402/core/http";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { buildDatabase } from "../scripts/build-data.js";
import { createApp } from "../src/app.js";
import { selfSignedFetch } from "../src/client/signed-fetch.js";
import { loadConfig, type Config } from "../src/config.js";
import { openDb } from "../src/db.js";
import { recentDecisions } from "../src/log.js";

const BASE = "http://desk.test";
const TESTNET_USDC = "0x01C5C0122039549AD1493B8220cABEdD739BC44E";
const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const MAINNET_USDC = "0xcebA9300f2b948710d2653dD7B07f33A8B32118C";
const PAY_TO = "0x2222222222222222222222222222222222222222";

let db: DatabaseSync;
beforeAll(async () => {
  const out = join(mkdtempSync(join(tmpdir(), "had-")), "t.db");
  await buildDatabase(join(import.meta.dirname, "fixtures/pvsc"), out);
  db = openDb(out);
});

function config(over: Record<string, string> = {}): Config {
  return loadConfig({
    X402_NETWORK: "testnet", X402_API_KEY: "k", SELLER_PAY_TO: PAY_TO, DAILY_LIMIT: "100",
    LOG_PATH: join(mkdtempSync(join(tmpdir(), "had-log-")), "d.jsonl"), PUBLIC_URL: BASE, ...over,
  });
}

/** A facilitator that accepts every payment and records settlements. */
function fakeFacilitator(network = "eip155:11142220") {
  const settled: string[] = [];
  const f: FacilitatorClient & { settled: string[] } = {
    settled,
    getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: network as `${string}:${string}` }], extensions: [], signers: {} }),
    verify: async (payload) => ({ isValid: true, payer: (payload.payload as { authorization?: { from?: string } }).authorization?.from }),
    settle: async (payload, req) => { settled.push(req.payTo); return { success: true, transaction: "0x" + "ab".repeat(32), network: req.network, payer: "0xpayer" }; },
  };
  return f;
}

/** Self's real verifier, with only the chain reads replaced: this agent is human-backed. */
function verifierFor(nullifier: bigint, agentId = 5n) {
  const v = SelfAgentVerifier.create().network("testnet").sybilLimit(10).requireSelfProvider(false).build();
  Object.assign(v as object, {
    checkOnChain: async () => ({ isVerified: true, isProofFresh: true, agentId, agentCount: 1n, nullifier, providerAddress: "", proofExpiresAtTimestamp: 0n }),
  });
  return v;
}

function payingAgent(app: { request: (i: Request) => Response | Promise<Response> }) {
  const agent = new SelfAgent({ privateKey: generatePrivateKey(), network: "testnet" });
  const client = new x402Client();
  client.register("eip155:*", new ExactEvmScheme(privateKeyToAccount(generatePrivateKey())));
  const toApp = ((input: RequestInfo | URL, init?: RequestInit) => app.request(new Request(input, init))) as typeof fetch;
  return wrapFetchWithPayment(selfSignedFetch(agent, toApp), client);
}

const unverified = { verify: async () => ({ valid: false, agentAddress: "", agentKey: "", agentId: 0n, agentCount: 0n, nullifier: 0n, error: "Agent not verified on-chain" }) };

describe("the app", () => {
  it("unsigned_403_no_price", async () => {
    const app = createApp({ config: config(), db, verifier: verifierFor(1n), facilitator: fakeFacilitator() });
    const r = await app.request(`${BASE}/v1/house?address=10%20Example%20Ave`);
    expect(r.status).toBe(403);
    expect(r.headers.get("payment-required")).toBeNull();
  });

  it("unverified_403_logged_refused", async () => {
    const c = config();
    const app = createApp({ config: c, db, verifier: unverified, facilitator: fakeFacilitator() });
    const r = await app.request(`${BASE}/v1/house?address=x`, { headers: { "x-self-agent-signature": "0x1", "x-self-agent-timestamp": "1" } });
    expect(r.status).toBe(403);
    expect(recentDecisions(c.logPath)[0]).toMatchObject({ decision: "refused", agentId: null, tx: null });
  });

  it("verified_unpaid_402_with_price", async () => {
    const app = createApp({ config: config(), db, verifier: verifierFor(1n), facilitator: fakeFacilitator() });
    const agent = new SelfAgent({ privateKey: generatePrivateKey(), network: "testnet" });
    const signed = selfSignedFetch(agent, ((i: RequestInfo | URL, init?: RequestInit) => app.request(new Request(i, init))) as typeof fetch);
    const r = await signed(`${BASE}/v1/house?address=10%20Example%20Ave`);
    expect(r.status).toBe(402);
    const req = decodePaymentRequiredHeader(r.headers.get("payment-required")!);
    expect(req.accepts).toHaveLength(1);
    expect(req.accepts[0]).toMatchObject({ scheme: "exact", network: "eip155:11142220", amount: "10000", asset: TESTNET_USDC, payTo: PAY_TO, extra: { name: "USDC", version: "2" } });
  });

  it("paid_200_answer_and_logged_served_with_tx", async () => {
    // The composition the spike asks about: Self signs BOTH the first request and the
    // paid retry (new timestamp each), and the real verifier accepts both.
    const c = config();
    const fac = fakeFacilitator();
    const app = createApp({ config: c, db, verifier: verifierFor(42n, 9n), facilitator: fac });
    const r = await payingAgent(app)(`${BASE}/v1/house?address=10%20Example%20Ave,%20Dartmouth`);
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.matches[0].aan).toBe("00000001");
    expect(fac.settled).toEqual([PAY_TO]);
    const settle = decodePaymentResponseHeader(r.headers.get("payment-response")!);
    expect(settle.transaction).toBe("0x" + "ab".repeat(32));
    expect(recentDecisions(c.logPath)[0]).toEqual({ at: expect.any(String), decision: "served", agentId: "9", community: "DARTMOUTH", tx: settle.transaction });
  });

  it("self_agent_fetch_alone_does_not_compose", async () => {
    // Why src/client/signed-fetch.ts exists: x402 hands the inner fetch a Request, and
    // SelfAgent.fetch drops its headers and signs the wrong URL, so the paid call fails.
    const fac = fakeFacilitator();
    const app = createApp({ config: config(), db, verifier: verifierFor(46n), facilitator: fac });
    const agent = new SelfAgent({ privateKey: generatePrivateKey(), network: "testnet" });
    const client = new x402Client();
    client.register("eip155:*", new ExactEvmScheme(privateKeyToAccount(generatePrivateKey())));
    const realFetch = globalThis.fetch;
    globalThis.fetch = ((i: RequestInfo | URL, init?: RequestInit) => app.request(new Request(i, init))) as typeof fetch;
    try {
      // SDK 0.3.1: SelfAgent.fetch calls url.startsWith on the Request x402 passes in.
      await expect(wrapFetchWithPayment(agent.fetch.bind(agent) as typeof fetch, client)(`${BASE}/v1/house?address=10%20Example%20Ave`)).rejects.toThrow(/startsWith/);
      expect(fac.settled).toEqual([]);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it("no_settle_on_404", async () => {
    const c = config();
    const fac = fakeFacilitator();
    const app = createApp({ config: c, db, verifier: verifierFor(43n), facilitator: fac });
    const r = await payingAgent(app)(`${BASE}/v1/house?address=999%20Nowhere%20Rd,%20Halifax`);
    expect(r.status).toBe(404);
    expect((await r.json()).matches).toEqual([]);
    expect(fac.settled).toEqual([]);
    expect(recentDecisions(c.logPath)[0]).toMatchObject({ decision: "not_found", tx: null });
  });

  it("limit_is_shared_and_counts_paid_answers", async () => {
    const c = config({ DAILY_LIMIT: "1" });
    const app = createApp({ config: c, db, verifier: verifierFor(44n), facilitator: fakeFacilitator() });
    const pay = payingAgent(app);
    expect((await pay(`${BASE}/v1/house?address=10%20Example%20Ave`)).status).toBe(200);
    expect((await payingAgent(app)(`${BASE}/v1/house?address=10%20Example%20Ave`)).status).toBe(429); // same person, other agent
    expect(recentDecisions(c.logPath)[0]).toMatchObject({ decision: "limited" });
  });

  it("match_is_free_behind_identity", async () => {
    const fac = fakeFacilitator();
    const app = createApp({ config: config(), db, verifier: verifierFor(45n), facilitator: fac });
    expect((await app.request(`${BASE}/v1/match?address=10%20Example%20Ave`)).status).toBe(403);
    const r = await payingAgent(app)(`${BASE}/v1/match?address=100%20Harbour%20St,%20Halifax`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ matched: true, count: 4, match_type: "exact" });
    expect(fac.settled).toEqual([]);
  });

  it("mainnet_offers_usdt_and_usdc", async () => {
    const app = createApp({ config: config({ X402_NETWORK: "mainnet" }), db, verifier: verifierFor(1n), facilitator: fakeFacilitator("eip155:42220") });
    const agent = new SelfAgent({ privateKey: generatePrivateKey(), network: "testnet" });
    const signed = selfSignedFetch(agent, ((i: RequestInfo | URL, init?: RequestInit) => app.request(new Request(i, init))) as typeof fetch);
    const r = await signed(`${BASE}/v1/house?address=x`);
    const accepts = decodePaymentRequiredHeader(r.headers.get("payment-required")!).accepts;
    expect(accepts.map((a) => [a.network, a.asset, a.amount, a.extra])).toEqual([
      ["eip155:42220", USDT, "10000", { name: "Tether USD", version: "1" }],
      ["eip155:42220", MAINNET_USDC, "10000", { name: "USDC", version: "2" }],
    ]);
  });

  it("health_reports_data_rows", async () => {
    const app = createApp({ config: config(), db, verifier: unverified, facilitator: fakeFacilitator() });
    const r = await app.request(`${BASE}/health`);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, properties: 11, tax_year: 2026, network: "testnet" });
  });

  it("recent_endpoint_shape", async () => {
    const c = config();
    const app = createApp({ config: c, db, verifier: unverified, facilitator: fakeFacilitator() });
    await app.request(`${BASE}/v1/house?address=x`, { headers: { "x-self-agent-signature": "0x1", "x-self-agent-timestamp": "1" } });
    const r = await app.request(`${BASE}/api/recent`);
    const body = await r.json();
    expect(body.network).toBe("testnet");
    expect(body.decisions[0]).toEqual({ at: expect.any(String), decision: "refused", agentId: null, community: null, tx: null });
  });

  it("llms_txt_states_price_and_rule", async () => {
    const app = createApp({ config: config(), db, verifier: unverified, facilitator: fakeFacilitator() });
    const t = await (await app.request(`${BASE}/llms.txt`)).text();
    expect(t).toContain("US$0.01");
    expect(t).toContain("Self Agent ID");
    expect(t).toContain(`${BASE}/v1/house?address=`);
    expect(t).toContain("Contains information licensed under the Open Data & Information Government Licence");
  });

  it("openapi_lists_paid_route", async () => {
    const app = createApp({ config: config(), db, verifier: unverified, facilitator: fakeFacilitator() });
    const o = await (await app.request(`${BASE}/openapi.json`)).json();
    expect(o.openapi).toMatch(/^3\./);
    expect(Object.keys(o.paths)).toEqual(expect.arrayContaining(["/v1/house", "/v1/match"]));
    expect(o.servers[0].url).toBe(BASE);
  });
});
