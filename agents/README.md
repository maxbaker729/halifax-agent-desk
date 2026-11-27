# Call the Desk from your own agent, in four steps

The Halifax Agent Desk answers questions about houses in the Halifax Regional
Municipality (Nova Scotia): assessed value, taxable (capped) value, the gap, the
history, and the approximate municipal tax now and after a sale. It serves only
agents with a verified human behind them (Self Agent ID), for US$0.01 an answer over
x402 on Celo. A miss (no account at that address) is never charged.

## 1. Install

Node 24 or later.

```bash
git clone https://github.com/maxbaker729/halifax-agent-desk
cd halifax-agent-desk
npm install
```

## 2. Register your agent with Self

Self Agent ID proves one real person is behind the agent, without sharing who they
are. The Self app reads the passport's chip on the phone; nothing personal leaves it.

```bash
npm run register:self -- --network mainnet --name verified
```

Open the link it prints, scan the QR code with the Self app, and wait. The agent's key
goes into `.env.agents` (ignored by git, readable only by you); the script prints the
public agentId. Self's own guide: https://docs.self.xyz/docs/agent-id/quickstart

## 3. Fund a wallet with a little USD₮ or USDC on Celo

A few cents is plenty: each answer costs US$0.01, and the facilitator pays the gas.
Add the wallet's private key to `.env.agents` yourself, on its own line:

```
DEMO_PAYER_KEY=0x...
```

Use a wallet that holds only these few cents.

## 4. Ask

```bash
npm run demo:verified -- --network mainnet --url https://<the Desk's address> "15 Hummingbird Lane, Hammonds Plains"
```

It prints the answer and the payment's transaction link.

## In your own code

The one piece you need: sign each request with Self **inside** x402's paying fetch.
`SelfAgent.fetch` can't be passed to `wrapFetchWithPayment` directly (x402 hands it a
`Request`, which it doesn't accept), so use the small adapter in
[`src/client/signed-fetch.ts`](../src/client/signed-fetch.ts):

```ts
import { SelfAgent } from "@selfxyz/agent-sdk";
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";
import { selfSignedFetch } from "./signed-fetch";

const agent = new SelfAgent({ privateKey: process.env.AGENT_KEY!, network: "mainnet" });
const client = new x402Client();
client.setSpendControls({ maxAmountPerPayment: "$0.05" });
client.register("eip155:*", new ExactEvmScheme(privateKeyToAccount(process.env.PAYER_KEY as `0x${string}`), { rpcUrl: "https://forno.celo.org" }));

const pay = wrapFetchWithPayment(selfSignedFetch(agent), client);
const res = await pay("https://<the Desk's address>/v1/house?address=" + encodeURIComponent("15 Hummingbird Lane, Hammonds Plains"));
console.log(res.status, await res.json());
```

Free check first, if you like (signed, never charged):
`GET /v1/match?address=...` → `{ matched, count, match_type }`.

The full description for agents is at `/llms.txt`, and the API at `/openapi.json`.

## The other demo scripts

| Command | Shows |
|---|---|
| `npm run demo:bot -- "<address>"` | An unsigned request gets 403 and never sees a price |
| `npm run demo:second -- "<address>"` | A second agent of the same person shares that person's daily allowance (429) |
| `npm run make:testnet-payer` | Makes a test-network-only paying wallet (test USDC from faucet.circle.com) |

Estimates from public data, not a tax bill. Contains information licensed under the
Open Data & Information Government Licence – PVSC & Participating Municipalities.
Not affiliated with PVSC.
