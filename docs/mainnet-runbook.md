# Mainnet runbook

Every mainnet step is Max's: he holds the keys, scans the passport and signs. Claude
checks each step afterwards and records the IDs and hashes in `docs/submission.md`.
Do these only after the full test-network run works (`docs/testnet-run.md`).

**One agent wallet for the whole event** (loops.house enrollment rule): the address
entered at submission, the ERC-8004 owner (step 5) and the PayTo (step 6) must all be
the **same "Hackathon payout" address**, and the score is tied to it. Never register
the Desk from any other account. The attribution tag is `celo_c50b371fcb62` (issued at
enrollment; it changes if Max joins a team).

Before starting: the Desk is deployed with its permanent public address
(`PUBLIC_URL`), because step 5 writes that address on-chain.

| # | Max does | Max should see | Claude then checks |
|---|---|---|---|
| 1 | Self app: switch back to the **real passport** (Settings → Manage ID documents). | The real passport selected. | – |
| 2 | `npm run register:self -- --network mainnet --name verified`, open the link, scan with the Self app. | `Registered. agentId N`. | `GET https://agent-api.self.xyz/api/agent/info/42220/N` shows `isVerified: true`. N → `BUYER_AGENT_ID`. |
| 3 | Same with `--name second`. | A second agentId. | Same check; both share one person. |
| 4 | Put a few cents of USD₮ in the "Demo agent" wallet (hackathon faucet, code `QXO4ND`, app.faucetdrops.io). Add its private key to `.env.agents` yourself: `DEMO_PAYER_KEY=0x...` (export it from MetaMask; never paste it into a chat). | Balance on celoscan. | Balance read on-chain. |
| 5 | `npm run register:8004 -- --network mainnet`, open http://localhost:8790, connect the **"Hackathon payout"** account, approve in MetaMask. | `The Desk's ERC-8004 agentId is M` and a transaction link. | 8004scan.io/agents/celo/M; the tx carries the attribution tag (`verifyTx`). M → `DESK_AGENT_ID`. |
| 6 | On loops.house, register the PayTo address (the "Hackathon payout" address). | Saved on the hackathon page. | – |
| 7 | Tell Claude "switch to mainnet". | – | Host settings: `X402_NETWORK=mainnet`, `SELLER_PAY_TO=<payout address>`, `DESK_AGENT_ID`, `BUYER_AGENT_ID`; redeploy; `/health` says mainnet. |
| 8 | `npm run demo:verified -- --network mainnet --url <PUBLIC_URL> "15 Hummingbird Lane, Hammonds Plains"` | `HTTP 200`, the answer, `Paid US$0.01` and a celoscan link. | The settlement on celoscan; the landing page lists it. |
| 9 | `npm run demo:bot -- --url <PUBLIC_URL>` and, with the host's `DAILY_LIMIT=2` for the recording, `npm run demo:second -- --network mainnet --url <PUBLIC_URL>`. | `403 (no price shown)`; then `429` on the second agent. | Both in `/api/recent`; reset `DAILY_LIMIT=100` after recording. |
