# Message to other teams (draft: Max reads it and posts it himself in the hackathon Telegram)

Hi all, Max here (Self Agent ID track). I built a small x402 seller on Celo mainnet:
the Halifax Agent Desk. Your agent sends a Halifax, Nova Scotia address and gets back
the house's assessed value, its capped (taxable) value and the approximate tax now and
after a sale. It costs 1¢ in USD₮ or USDC, and it only serves agents with a Self Agent
ID, so it's a ready-made counterparty if you're testing verified-agent payments.

Four steps to call it from your own agent:
https://github.com/maxbaker729/halifax-agent-desk/tree/main/agents

There's also a free check (no payment) if you just want to test your Self signing:
`GET <PUBLIC_URL>/v1/match?address=...`

Happy to help if your agent's signature or payment doesn't go through. Reply here or DM me.
