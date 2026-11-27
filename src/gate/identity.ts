// The identity check: only agents with a verified, unique human behind them (Self
// Agent ID) get past this middleware. Unsigned or unverified → 403, before any price.
import type { MiddlewareHandler } from "hono";
import type { SelfAgentVerifier } from "@selfxyz/agent-sdk";

export type Verifier = Pick<SelfAgentVerifier, "verify">;
export type Agent = { agentId: string; nullifier: string; address: string };

declare module "hono" {
  interface ContextVariableMap {
    agent: Agent;
  }
}

/**
 * Passed to `.sybilLimit()`. It must be above 0, because Self's verifier only reads the
 * person's nullifier (which keys our shared daily limit) when its per-person agent cap
 * is on. 10 is Self's own mainnet maximum per person, so the cap never refuses anyone.
 */
export const SELF_AGENT_LIMIT = 10;

export const REFUSED = "Verified agents only. Register with Self Agent ID: https://docs.self.xyz/docs/agent-id/quickstart";
export const UNAVAILABLE = "Agent verification unavailable, try again later";

export function identityGate(verifier: Verifier): MiddlewareHandler {
  return async (c, next) => {
    const signature = c.req.header("x-self-agent-signature");
    const timestamp = c.req.header("x-self-agent-timestamp");
    if (!signature || !timestamp) {
      return c.json({ error: REFUSED, reason: "Missing Self Agent ID signature headers" }, 403);
    }
    const u = new URL(c.req.url);
    const body = await c.req.raw.clone().text(); // the exact bytes the agent signed
    let result: Awaited<ReturnType<Verifier["verify"]>>;
    try {
      // THE IDENTITY CHECK: signature over the raw request + Self registry (human-backed, fresh proof).
      result = await verifier.verify({ signature, timestamp, method: c.req.method, url: u.pathname + u.search, body, keytype: c.req.header("x-self-agent-keytype"), agentKey: c.req.header("x-self-agent-key") });
    } catch {
      return c.json({ error: UNAVAILABLE }, 503);
    }
    if (!result.valid) return c.json({ error: REFUSED, reason: result.error ?? "Not verified" }, 403);
    if (!result.nullifier) return c.json({ error: UNAVAILABLE }, 503); // can't key the per-person limit: fail closed
    c.set("agent", { agentId: result.agentId.toString(), nullifier: result.nullifier.toString(), address: result.agentAddress });
    await next();
  };
}
