# Halifax Agent Desk

An entry for Celo's **Agents Open for Business** hackathon, Self Agent ID track
("Verified Agent Payments").

AI agents ask about a house in the Halifax Regional Municipality and get back, as
data: the assessed value, the taxable (capped) value, the gap between them, the
value history, and an approximate tax now and after a sale. Only agents with a
verified real person behind them (Self Agent ID) are served. They pay US$0.01 per
answer over x402 on Celo. Anonymous bots are refused before they see a price.

Built from PVSC's public open data. Not affiliated with PVSC.

> Contains information licensed under the Open Data & Information Government
> Licence – PVSC & Participating Municipalities
> ([licence](https://www.pvsc.ca/en/home/datazone/datazone-license.aspx)).

## How it works

`GET /v1/house?address=…` passes, in order:

1. **Identity**: the request must be signed with a Self Agent ID key; the Desk checks the
   signature over the raw request and the Self registry (human-backed, fresh proof).
   [`src/gate/identity.ts#L37`](src/gate/identity.ts#L37). Unsigned or unverified → 403.
2. **One allowance per person**, shared by all of that person's agents (keyed by the Self
   nullifier): [`src/gate/limit.ts`](src/gate/limit.ts). Used up → 429.
3. **Payment**: US$0.01 over x402 on Celo ([`src/payment.ts`](src/payment.ts)). A miss
   (404) is never charged.
4. **The answer** ([`src/lookup.ts`](src/lookup.ts)).

Call it from your own agent: [`agents/README.md`](agents/README.md).
Agents can read `/llms.txt` and `/openapi.json`.

## Status

Built and tested; test-network run, deploy and mainnet registration in progress.
Deadline Mon 7 Dec 2026, 09:00 GMT.

## Docs

| File | What it is |
|---|---|
| `docs/superpowers/specs/2026-11-27-halifax-agent-desk-design.md` | The design |
| `docs/superpowers/plans/2026-11-27-halifax-agent-desk.md` | The build plan |
| `docs/hackathon-rules.md` | The track's requirements and judging |
| `docs/sponsor-reference.md` | Technical facts from the Celo, Self, x402 and ERC-8004 docs |
| `docs/data-source.md` | The Nova Scotia data, its licence and the attribution line |
| `docs/spike-findings.md` | How Self signing and x402 payment fit together (and the one adapter needed) |
| `docs/submission.md` | The track's submission fields |

## Run it

Node 24 or later.

```bash
npm install
npm test
```

Settings come from the environment (copy `.env.example` to `.env`). Never commit
`.env`, keys or `data/*.db`.
