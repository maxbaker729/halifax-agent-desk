// One daily allowance per person (Self nullifier), shared by all of that person's agents.
// Only served answers (HTTP 200) count, so a 402 price quote or a 404 miss is free.
import type { MiddlewareHandler } from "hono";

export function dailyLimit(limit: number, now: () => Date = () => new Date()): MiddlewareHandler {
  const counts = new Map<string, number>();
  let day = "";
  return async (c, next) => {
    const today = now().toISOString().slice(0, 10);
    if (today !== day) { counts.clear(); day = today; }
    const who = c.get("agent")?.nullifier;
    if (!who) throw new Error("dailyLimit must run after identityGate");
    if ((counts.get(who) ?? 0) >= limit) {
      return c.json({ error: "Daily limit reached for this person", limit }, 429);
    }
    await next();
    if (c.res.status === 200) counts.set(who, (counts.get(who) ?? 0) + 1);
  };
}
