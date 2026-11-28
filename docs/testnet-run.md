# Test-network run (Celo Sepolia)

Test money only. Filled in as each part runs.

## ERC-8004 registration (2026-11-27)

`PUBLIC_URL=https://halifax-agent-desk.fly.dev npm run register:8004-testnet`, using a
test-only owner key through the same `registerAgent()` the MetaMask page uses.

- Registry: `0x8004A818BFB912233c491871b3d84c89A494BD9e` (Celo Sepolia)
- agentId **1206**, owner `0x817EC86b8F5a25B43340b3ddd3766b5b9ea12086`,
  tokenURI `https://halifax-agent-desk.fly.dev/agent-registration.json` (read back from the registry)
- Transaction: https://celo-sepolia.blockscout.com/tx/0x726f53d3ce86a74bbfa524edc6c2c120985bd9f8884151ae4d2c1bdce9810264 (status success)
- Attribution tag read back with `verifyTx`: `celo_c50b371fcb62`

## Deployed (2026-11-28 01:40 UTC)

https://halifax-agent-desk.fly.dev on Fly.io (Toronto, `yyz`; Montreal is no longer a Fly
region). `X402_NETWORK=testnet`, `SELF_NETWORK=mainnet`.

- `/health` → 172,718 properties, tax year 2026
- Unsigned `GET /v1/house` → **403**, no price header; logged as refused
- **Self agentId 235** (mainnet, Max's real passport) signing `GET /v1/match` → **200**
  `{"matched":true,"count":1,"match_type":"exact"}`: the real Self registry check passes
- Agent 235 on `GET /v1/house` → **402** with the price header

## First paid answer (2026-11-28 ~01:55 UTC)

`npm run demo:verified -- --url https://halifax-agent-desk.fly.dev "15 Hummingbird Lane, Hammonds Plains"`

- Self agentId **235** (mainnet identity) → **HTTP 200**, the answer (assessed $694,300,
  taxable $267,200, gap $427,100; tax now about $2,578–2,979, after a sale about $6,700–7,741)
- Paid through Celo's facilitator (Sepolia): https://celo-sepolia.blockscout.com/tx/0xe39d0859800aadef97baae7b8f3c4690bd5d670599591b581911681feda5ecaf
  — receipt success; USDC Transfer 0.01 from the test payer `0x741E…b5b7` to the
  payout address `0x8f28…8F98`
- `demo:bot` → **403**, no price shown
- `/api/recent`: served (agent 235, Hammonds Plains, tx linked) and refused entries

## Shared limit (2026-11-28 01:56 UTC, host DAILY_LIMIT=2)

Second agent: Self agentId **236** (mainnet, same passport), verified.

- agent 235, an address with no account → **404**, not charged, not counted
- agent 236, call 1 → **200** (tx 0x13d67bf18b…), call 2 → **200** (tx 0x3c03e44ad5…), call 3 → **429**
- agent 235 then → **429** `{"error":"Daily limit reached for this person","limit":2}`:
  the limit follows the person (Self nullifier), not the agent
- Host put back to DAILY_LIMIT=100 afterwards
