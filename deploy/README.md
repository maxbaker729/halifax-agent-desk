# Deploying the Desk (Fly.io)

One always-on machine in Montreal (`yul`), 512 MB, plus a 1 GB volume for the decision
log. About US$3.84 a month (docs.fly.io/about/pricing, checked 2026-11-27), normally
inside Fly's $5/month free usage once a card is on file. Public address:
**https://halifax-agent-desk.fly.dev** (this goes on-chain in the ERC-8004 registration,
so it doesn't change).

Max owns the Fly account. Claude runs the commands below from a terminal where Max has
logged in (`fly auth login`).

## First deploy

```bash
fly apps create halifax-agent-desk
fly volumes create desk_data --region yul --size 1 --app halifax-agent-desk --yes
grep -E '^(X402_API_KEY|SELLER_PAY_TO)=' .env | fly secrets import --app halifax-agent-desk
fly deploy
```

Secrets (`X402_API_KEY`, `SELLER_PAY_TO`) go in with `fly secrets import`, read straight
from `.env`, so they are never typed or printed. Everything else is in `fly.toml`.

`data/halifax.db` is baked into the image: build it first with
`npm run build-data -- ~/Documents/MonRole/atlantic-data/ns data/halifax.db` and
check it with `npm run verify-data`.

## Check

```bash
curl -s https://halifax-agent-desk.fly.dev/health
curl -i "https://halifax-agent-desk.fly.dev/v1/house?address=12%20Example%20Ave"   # 403
npm run demo:verified -- --url https://halifax-agent-desk.fly.dev "15 Hummingbird Lane, Hammonds Plains"
```

## Later

- Redeploy after a code change: `fly deploy`.
- Logs: `fly logs --app halifax-agent-desk`.
- Switch to mainnet: in `fly.toml` set `X402_NETWORK = "mainnet"`, `DESK_AGENT_ID`,
  `BUYER_AGENT_ID`; make sure `SELLER_PAY_TO` is the "Hackathon payout" address; `fly deploy`.
- Demo recording: `DAILY_LIMIT = "2"` in `fly.toml`, `fly deploy`; put it back to 100 after.
- After judging: `fly apps destroy halifax-agent-desk` stops all charges.
