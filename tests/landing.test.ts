import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { buildDatabase } from "../scripts/build-data.js";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { openDb } from "../src/db.js";

let db: DatabaseSync;
beforeAll(async () => {
  const out = join(mkdtempSync(join(tmpdir(), "had-")), "t.db");
  await buildDatabase(join(import.meta.dirname, "fixtures/pvsc"), out);
  db = openDb(out);
});

const env = { X402_API_KEY: "k", SELLER_PAY_TO: "0x2222222222222222222222222222222222222222", LOG_PATH: join(tmpdir(), "had-landing.jsonl") };
const noVerify = { verify: async () => { throw new Error("unused"); } };
const noFacilitator = { verify: async () => { throw new Error("unused"); }, settle: async () => { throw new Error("unused"); }, getSupported: async () => ({ kinds: [], extensions: [], signers: {} }) };

describe("landing page", () => {
  it("serves_the_facts_a_judge_needs", async () => {
    const app = createApp({ config: loadConfig(env), db, verifier: noVerify, facilitator: noFacilitator });
    const r = await app.request("http://desk.test/");
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain("Contains information licensed under the Open Data &amp; Information Government Licence – PVSC &amp; Participating Municipalities");
    expect(html).toContain("https://www.pvsc.ca/en/home/datazone/datazone-license.aspx");
    expect(html).toContain("Not affiliated with PVSC");
    expect(html).toContain("US$0.01");
    expect(html).toContain("curl -i");
    expect(html).toContain("/v1/house?address=");
    expect(html).toContain('name="viewport"');
    expect(html).toContain("prefers-color-scheme: dark");
  });

  it("leads_with_the_question_the_example_and_the_findings", async () => {
    const app = createApp({ config: loadConfig(env), db, verifier: noVerify, facilitator: noFacilitator });
    const html = await (await app.request("http://desk.test/")).text();
    expect(html).toContain("What will this house really cost in tax?");
    expect(html).toContain("15 Hummingbird Lane");
    expect(html).toContain("118,735");
    expect(html).toContain("135,024");
    expect(html).toContain("Playfair Display");
    expect(html).toContain('id="try-bot"');
    expect((await app.request("http://desk.test/logo.svg")).status).toBe(200);
  });

  it("serves_its_script", async () => {
    const app = createApp({ config: loadConfig(env), db, verifier: noVerify, facilitator: noFacilitator });
    const js = await (await app.request("http://desk.test/app.js")).text();
    expect(js).toContain("/api/recent");
  });

  it("recent_carries_public_ids", async () => {
    const app = createApp({ config: loadConfig({ ...env, X402_NETWORK: "mainnet", DESK_AGENT_ID: "12", BUYER_AGENT_ID: "34" }), db, verifier: noVerify, facilitator: noFacilitator });
    const body = await (await app.request("http://desk.test/api/recent")).json();
    expect(body.ids).toEqual({ desk8004: "12", buyerSelf: "34" });
    expect(body.network).toBe("mainnet");
  });

  it("agent_registration_served", async () => {
    const app = createApp({ config: loadConfig({ ...env, PUBLIC_URL: "https://desk.example" }), db, verifier: noVerify, facilitator: noFacilitator });
    const j = await (await app.request("http://desk.test/agent-registration.json")).json();
    expect(j.type).toBe("https://eips.ethereum.org/EIPS/eip-8004#registration-v1");
    expect(j.services[0]).toEqual({ name: "web", endpoint: "https://desk.example" });
  });
});
