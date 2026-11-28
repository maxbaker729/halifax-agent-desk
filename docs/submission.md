# Submission: Verified Agent Payments (Self Agent ID track)

**SUBMITTED 2026-11-28** on loops.house, track Verified Agent Payments | Self Agent ID: https://www.loops.house/explore-projects/halifax-agent-desk-94e89 (editable until Mon 7 Dec 09:00 GMT).

Fill in as each step is done. Every field below is something the track asks for.

| Field | Value |
|---|---|
| Agent wallet (one for the event: = ERC-8004 owner = PayTo) | `0x8f2817786c681A3a7FCf7d8bA68Ba7b502E48F98` ("Hackathon payout") |
| Attribution tag (issued at enrollment) | `celo_c50b371fcb62` |
| Repository | https://github.com/maxbaker729/halifax-agent-desk |
| Live service (Celo mainnet since 2026-11-28) | https://halifax-agent-desk.fly.dev |
| Self Agent ID of the verified buyer agent (mainnet) | **235** → https://agent-api.self.xyz/api/agent/info/42220/235 (isVerified true, passport, proof fresh to 2027-11-28) |
| ERC-8004 identity of the Desk (mainnet) | **10165** → https://8004scan.io/agents/celo/10165 (owner = the agent wallet) |
| ERC-8004 registration tx (with attribution tag) | [0x4431e554…9388](https://celoscan.io/tx/0x4431e554fe4748303cf30ca4e9a56671e36d71e1fb2af1a2c0b3355410769388) (tag `celo_c50b371fcb62` verified) |
| x402 settlement through Celo's facilitator (mainnet) | [0x4b94c611…4c96](https://celoscan.io/tx/0x4b94c6115c9bb5e4571f427481b2ced278a60790d822802b60743c21c1254c96): 0.01 USDC, demo agent 235's wallet → payout, 2026-11-28 03:12 UTC |
| PayTo address registered on loops.house | `0x8f2817786c681A3a7FCf7d8bA68Ba7b502E48F98` _(Max: confirm it's entered on the entry)_ |
| Second agent of the same person (shared limit) | **236** → https://agent-api.self.xyz/api/agent/info/42220/236 |
| Identity check, file and line | [`src/gate/identity.ts#L37`](https://github.com/maxbaker729/halifax-agent-desk/blob/main/src/gate/identity.ts#L37) |
| Per-person limit shared across agents | [`src/gate/limit.ts`](https://github.com/maxbaker729/halifax-agent-desk/blob/main/src/gate/limit.ts) (keyed by the Self nullifier) |
| Demo video | https://youtu.be/8OHUIdEHgNg (1:25: bot 403, agent 235 pays + answer, agent 236 → 429) |
| X post (tags @selfxyz and @Celo) | https://x.com/MaxBakerspm/status/2126716944266961378 |
| Real user | _(who, how reached, their agentId or wallet, the tx)_ |

## How identity changes what the Desk does

1. **Unsigned or unverified agent → 403**, before any price is shown
   (`SelfAgentVerifier`: signature over the raw request, then the registry: human-backed,
   fresh proof).
2. **Verified agent → 402 with the price**, pays US$0.01 over x402, gets the answer.
3. **Same person, any number of agents → one shared daily allowance**, keyed by the
   person's Self nullifier → 429 when used up.
4. A miss (no account at the address) → 404, never charged (x402 settles only after a
   successful answer).

Note for judges: the verifier runs with `.sybilLimit(10)`, not 0, because Self's SDK
reads the person's nullifier (which keys the shared limit) only when its per-person cap
is on; 10 is Self's own mainnet maximum, so the cap refuses nobody. See
`docs/spike-findings.md`.

## Self-check against the rules (re-read loops.house before submitting)

- [x] Celo mainnet
- [x] Self agentId `isVerified: true` (235; submit it)
- [x] At least one x402 payment hash through Celo's facilitator
- [x] File and line of the identity check
- [ ] Demo shows the verified agent paying and the unverified one refused; two agents of one person share the limit
- [x] ERC-8004 identity (10165), registered from the agent wallet
- [ ] Attribution tag on every transaction our code sends; PayTo registered
- [ ] Public repo; code written from 20 Nov
- [ ] X post by Max with clip, repo link, @selfxyz, @Celo
