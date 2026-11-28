# Submission text (paste into loops.house → Submit)

**Logo:** `docs/brand/logo.png`

**Project name:** Halifax Agent Desk

**Tagline** (under 250 characters):

> Halifax property answers for AI agents with a verified human behind them. 1¢ per answer over x402 on Celo; Self Agent ID decides who's served, and anonymous bots never see a price.

**Description:**

In Nova Scotia, three out of four Halifax property accounts are taxed on a capped value below market, and the cap comes off the year after a non-family sale. Buyers who budget from the seller's tax bill budget too low.

The Halifax Agent Desk sells that answer to AI agents: for any civic address in the Halifax Regional Municipality, the assessed (market) value, the taxable (capped) value, the gap, the history since 2022, and an approximate municipal tax now and after a sale. Built from PVSC's public open data (172,718 accounts).

Identity decides what the Desk does:

1. An unsigned or unverified agent gets 403 and never sees a price.
2. A Self-verified agent is quoted US$0.01 (USD₮ or USDC), pays over x402 through Celo's facilitator, and gets the answer.
3. One person's agents share one daily allowance, keyed by the Self nullifier, so a second agent of the same person can't double it (429).
4. A miss (no account at that address) is never charged.

- Live: https://halifax-agent-desk.fly.dev
- Demo video: https://youtu.be/8OHUIdEHgNg
- Code: https://github.com/maxbaker729/halifax-agent-desk
- Identity check: https://github.com/maxbaker729/halifax-agent-desk/blob/main/src/gate/identity.ts#L37
- Self Agent ID (verified buyer, mainnet): 235, plus 236 (same person, shared limit)
- ERC-8004 (the Desk, mainnet): 10165
- x402 settlement (mainnet): https://celoscan.io/tx/0x4b94c6115c9bb5e4571f427481b2ced278a60790d822802b60743c21c1254c96
- Starter kit for other teams' agents: https://github.com/maxbaker729/halifax-agent-desk/tree/main/agents

Contains information licensed under the Open Data & Information Government Licence – PVSC & Participating Municipalities. Not affiliated with PVSC.
