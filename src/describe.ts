// What agents read to learn how to call the Desk: /llms.txt and /openapi.json.
import type { Config } from "./config.js";
import { ASSETS } from "./payment.js";
import { ATTRIBUTION, DISCLAIMER, LICENCE } from "./lookup.js";

export function llmsTxt(c: Config): string {
  const assets = ASSETS[c.caip2].map((a) => `${a.symbol} (${a.asset})`).join(" or ");
  return `# Halifax Agent Desk

> Property-assessment answers for houses in the Halifax Regional Municipality (Nova Scotia, Canada), for AI agents with a verified human behind them. US$0.01 per answer over x402 on Celo.

## Call it

GET ${c.publicUrl}/v1/house?address=<civic number, street, community>
Example: ${c.publicUrl}/v1/house?address=12%20Example%20Ave%2C%20Dartmouth

1. Identity first: sign the request with a Self Agent ID key (headers x-self-agent-*; see https://docs.self.xyz/docs/agent-id/quickstart). Unsigned or unverified agents get 403 and no price.
2. Then pay: a verified agent's first call gets 402 with the price, US$0.01 (amount 10000) in ${assets} on ${c.caip2}. Pay with x402 (@x402/fetch) and retry.
3. A miss (no account at that address) answers 404 and is never charged. Check for free first with GET ${c.publicUrl}/v1/match?address=... (signed, unpaid).
4. Each person (one human behind any number of agents) gets ${c.dailyLimit} answers per UTC day, shared across their agents; then 429.

## The answer

JSON: matches[] (up to 3) with assessed_value, taxable_assessed_value (the capped value tax is charged on), capped, cap_gap, history by tax year, tax_estimate.now_about and after_sale_about (in CAD; PVSC removes the cap for the year following a non-family sale), plus match_count, more_matches and match_type (exact | loose | other_community). Unknown values are null with a note, never guessed.

${DISCLAIMER}

## Source

${ATTRIBUTION}. Licence: ${LICENCE}. Not affiliated with PVSC.

- OpenAPI: ${c.publicUrl}/openapi.json
- Recent decisions (no addresses): ${c.publicUrl}/api/recent
`;
}

export function openapi(c: Config): object {
  const address = { name: "address", in: "query", required: true, schema: { type: "string" }, example: "12 Example Ave, Dartmouth" };
  const selfHeaders = ["x-self-agent-signature", "x-self-agent-timestamp"].map((name) => ({ name, in: "header", required: true, schema: { type: "string" }, description: "Self Agent ID request signature (see https://docs.self.xyz/docs/agent-id/quickstart)" }));
  return {
    openapi: "3.1.0",
    info: { title: "Halifax Agent Desk", version: "0.1.0", description: `Halifax (HRM) property-assessment answers for Self-verified agents, US$0.01 each over x402 on Celo (${c.caip2}). ${ATTRIBUTION}.` },
    servers: [{ url: c.publicUrl }],
    paths: {
      "/v1/house": {
        get: {
          summary: "One paid answer for an address",
          parameters: [address, ...selfHeaders],
          responses: {
            "200": { description: "The answer (settled; see the payment-response header)" },
            "402": { description: "Payment required: price in the payment-required header" },
            "403": { description: "Not a Self-verified agent" },
            "404": { description: "No account at that address (not charged)" },
            "429": { description: "This person's daily limit is used up" },
            "503": { description: "Agent verification unavailable; try again" },
          },
        },
      },
      "/v1/match": {
        get: { summary: "Free check that an address matches (signed, unpaid)", parameters: [address, ...selfHeaders], responses: { "200": { description: "{ matched, count, match_type }" }, "403": { description: "Not a Self-verified agent" } } },
      },
    },
  };
}
