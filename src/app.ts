// The Desk: routes, and the order of checks on the paid answer.
import { Hono, type MiddlewareHandler } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import type { DatabaseSync } from "node:sqlite";
import type { FacilitatorClient } from "@x402/core/http";
import { decodePaymentResponseHeader } from "@x402/core/http";
import type { Config } from "./config.js";
import { meta } from "./db.js";
import { llmsTxt, openapi } from "./describe.js";
import { identityGate, type Verifier } from "./gate/identity.js";
import { dailyLimit } from "./gate/limit.js";
import { logDecision, recentDecisions, type Decision } from "./log.js";
import { lookupHouse } from "./lookup.js";
import { paymentGate } from "./payment.js";
import { registrationJson } from "./registration.js";

declare module "hono" {
  interface ContextVariableMap {
    community: string;
  }
}

export type Deps = { config: Config; db: DatabaseSync; verifier: Verifier; facilitator: FacilitatorClient };

const DECISIONS: Record<number, Decision["decision"]> = { 200: "served", 403: "refused", 404: "not_found", 429: "limited", 503: "unavailable" };

/** Records the outcome of every paid-route request, once it is known. */
function decisionLog(logPath: string): MiddlewareHandler {
  return async (c, next) => {
    await next();
    const s = c.res.status;
    const paid = !!(c.req.header("payment-signature") || c.req.header("x-payment"));
    const decision = DECISIONS[s] ?? (s === 402 && !paid ? null : "payment_failed"); // an unpaid 402 is a price quote
    if (!decision) return;
    let tx: string | null = null;
    const pr = c.res.headers.get("payment-response");
    if (s === 200 && pr) {
      try { tx = decodePaymentResponseHeader(pr).transaction || null; } catch { tx = null; }
    }
    logDecision(logPath, { at: new Date().toISOString(), decision, agentId: c.get("agent")?.agentId ?? null, community: c.get("community") ?? null, tx });
  };
}

export function createApp({ config, db, verifier, facilitator }: Deps): Hono {
  const app = new Hono();
  const m = meta(db);

  // The paid answer: log ← identity → per-person limit → payment → lookup.
  app.use("/v1/house", decisionLog(config.logPath), identityGate(verifier), dailyLimit(config.dailyLimit), paymentGate(config, facilitator));
  app.get("/v1/house", (c) => {
    const answer = lookupHouse(db, c.req.query("address") ?? "");
    if (answer.matches[0]) c.set("community", answer.matches[0].community);
    return c.json(answer, answer.matches.length ? 200 : 404); // 404 → x402 cancels settlement
  });

  // Free pre-check, same identity rule, no payment.
  app.use("/v1/match", identityGate(verifier));
  app.get("/v1/match", (c) => {
    const a = lookupHouse(db, c.req.query("address") ?? "");
    return c.json({ matched: a.match_count > 0, count: a.match_count, match_type: a.match_type });
  });

  app.get("/api/recent", (c) => c.json({ network: config.network, ids: config.ids, decisions: recentDecisions(config.logPath, 50) }));
  app.get("/health", (c) => c.json({ ok: true, properties: Number(m.properties), tax_year: Number(m.current_tax_year), network: config.network, built_at: m.built_at }));
  app.get("/llms.txt", (c) => c.text(llmsTxt(config)));
  app.get("/openapi.json", (c) => c.json(openapi(config)));
  app.get("/agent-registration.json", (c) => c.json(registrationJson(config)));
  app.use("/*", serveStatic({ root: "./public" }));
  return app;
}
