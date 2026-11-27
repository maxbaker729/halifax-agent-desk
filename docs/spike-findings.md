# Spike findings: do Self signing and x402 payment compose?

Status: **answered offline from the libraries' source and an in-process test
(2026-11-27); the live Celo Sepolia run (plan Task 1) is still owed** and will add a
transaction hash and the real facilitator's behaviour.

Packages: `@selfxyz/agent-sdk` 0.3.1, `@x402/hono` `@x402/fetch` `@x402/core` `@x402/evm` 2.32.0.

| # | Question | Answer | Evidence |
|---|---|---|---|
| 1 | Does `wrapFetchWithPayment(agent.fetch.bind(agent), client)` pass identity on both the 402 call and the paid retry? | **No, it throws.** x402 calls the inner fetch with a `Request`; `SelfAgent.fetch(url, options)` calls `url.startsWith` on it ("url.startsWith is not a function"). Even with a string URL it rebuilds headers from `options`, dropping x402's `PAYMENT-SIGNATURE`. | `node_modules/@x402/fetch/dist/esm/index.mjs` lines 17–95; `SelfAgent.js` `fetch()`; test `self_agent_fetch_alone_does_not_compose` |
| 1b | Does our adapter (`src/client/signed-fetch.ts`, signs the Request's own method/URL/body with the public `signRequest`, keeps its headers) compose? | **Yes**: both calls pass Self's real verifier (signature recovery + replay protection; only the chain reads faked), the retry is paid and settled. | test `paid_200_answer_and_logged_served_with_tx` |
| 1c | Replay protection on the quick retry | Self signatures are deterministic per (ms timestamp, method, URL, body); a retry inside the same millisecond would be rejected as a replay. The adapter waits for the next millisecond. | `signed-fetch.ts`; same test |
| 2 | Is the person's `nullifier` on `verify()`'s result? | **Only when the verifier's sybil limit is above 0.** With `.sybilLimit(0)` the SDK skips `getHumanNullifier` and returns `0n`. We use `.sybilLimit(10)` (Self's mainnet maximum per person, so it refuses nobody) and fail closed (503) on a zero nullifier. | `SelfAgentVerifier.js` `checkOnChain` (`if (this.maxAgentsPerHuman > 0)`); test `missing_nullifier_fails_closed_503` |
| 3 | With a 404 from the handler, is settlement skipped? | **Yes.** `@x402/hono` runs the handler first and settles only after; a response status ≥ 400 cancels settlement. | `@x402/hono/dist/esm/index.mjs` "payment-verified" branch; test `no_settle_on_404` |
| 4 | Does an unsigned request get 403 before any 402? | **Yes** (identity middleware runs before the payment middleware). | test `unsigned_403_no_price`; `curl` against `npm start` → 403, no `payment-required` header |
| 5 | Where is the transaction hash? | `payment-response` header, base64 JSON (`decodePaymentResponseHeader` from `@x402/core/http`) → `.transaction`. | test `paid_200_answer_and_logged_served_with_tx` |

**Consequence for the plan:** the fallback (HMAC ticket) is not needed. The demo agents
and the starter kit use `wrapFetchWithPayment(selfSignedFetch(agent), client)`.

**Still to confirm live (Task 1, needs the mock passport and the x402 key):** a real
testnet Self registration's nullifier is non-zero with `.sybilLimit(10)`; the real
facilitator verifies and settles a Sepolia USDC payment; a 404 uses no credit.
