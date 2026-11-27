# Sponsor technical reference

Copied from the sponsors' docs on 2026-11-27. These change: re-check the source
before relying on an address or a package version.

## Celo networks

| | Mainnet | Testnet (Celo Sepolia) |
|---|---|---|
| CAIP-2 | `eip155:42220` | `eip155:11142220` |
| RPC | `https://forno.celo.org` | `https://forno.celo-sepolia.celo-testnet.org` |
| Explorer | `https://celoscan.io` | |

## x402 (pay per request)

Source: https://x402.celo.org/skill.md, example repo https://github.com/celo-org/x402-celo-example

- Facilitator API: mainnet `https://api.x402.celo.org`, testnet `https://api.x402.sepolia.celo.org`.
  Dashboard `https://x402.celo.org`.
- **The human gets the API key:** connect a wallet at x402.celo.org → Create API key →
  sign (no gas). Take **Sign in with GitHub** to get mainnet free credits (up to 100
  settlements). Key looks like `x402_...`, shown once → `X402_API_KEY` in `.env`.
- After free credits: gas at cost + 0.3% of the payment, from a prepaid USDC balance.
- Seller packages: `@x402/hono` (or `@x402/express`) + `@x402/core` + `@x402/evm` + `viem`.
  **v2 scoped packages only**; the legacy `x402-express` has no Celo. TypeScript.
- Buyer packages: `@x402/fetch` + `@x402/evm` + `viem`.
- **Always pass an explicit price object** `{ amount, asset, extra: { name, version } }`.
  A bare `"$0.01"` silently prices in USDC.
- Amounts are strings in base units. USDC/USD₮/USA₮ have 6 decimals: $0.01 = `"10000"`.
- `payTo` = our own receiving wallet (Max's "Hackathon payout" address).
- Testnet has **USDC only**. Develop on testnet with USDC, then price in USD₮ on mainnet.

| Asset | Network | Address | `extra.name` | `extra.version` |
|---|---|---|---|---|
| USDC | mainnet | `0xcebA9300f2b948710d2653dD7B07f33A8B32118C` | `USDC` | `2` |
| USD₮ | mainnet | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` | `Tether USD` | `1` |
| USDC | testnet | `0x01C5C0122039549AD1493B8220cABEdD739BC44E` | `USDC` | `2` |

⚠️ USD₮ has an 18-decimal "fee-currency adapter" with the same name and symbol at
`0x0E2A3e05bc9A16F5292A6170456A710cb89C6f72`. Never price against it (a 10^12 error).

Testnet money: USDC from https://faucet.circle.com (pick Celo Sepolia); CELO from
https://faucet.celo.org. Hackathon mainnet faucets: CELO code `PM2M4C`
(0.25 CELO/claim), USD₮ code `QXO4ND` (0.10 USD₮/claim), at app.faucetdrops.io, open until 7 Dec.

## Self Agent ID (proof a real person is behind an agent)

Source: https://docs.self.xyz/docs/agent-id/overview, SDK `@selfxyz/agent-sdk`,
code https://github.com/selfxyz/self-agent-id

- The human scans a QR code with the **Self app** (passport scanned once, by NFC, on
  the phone). The proof is made on the phone; no personal data leaves it.
- The registry mints a soulbound NFT binding the agent's key to the person's
  "nullifier" (one per human). The agent **signs every request** with its own key.
- **Verified** = `hasHumanProof && isProofFresh`. Proofs expire at
  min(document expiry, registration + 365 days).
- Services verify with `SelfAgentVerifier` (defaults to 1 agent per person;
  `.sybilLimit(0)` = no limit while testing).
- Registries: mainnet `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944`,
  testnet `0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379`. Mainnet allows up to 10 agents per person.
- Testnet takes **mock passports only**; mainnet takes real ones only.
- Registration modes: `linked` (agent key linked to the human's wallet, which owns
  the NFT) suits Max: he has MetaMask.
- Judges check: `GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>`
- Claude Code setup the sponsor publishes:
  `claude mcp add --transport http self-agent-id https://agent-api.self.xyz/api/mcp`,
  `claude mcp add --transport http self-docs https://mcp.self.xyz/mcp`,
  `npx @selfxyz/skills add agent-id`

## ERC-8004 (public agent registry)

Source: https://docs.celo.org/build-on-celo/build-with-ai/8004, explorer https://8004scan.io

| | Identity Registry | Reputation Registry |
|---|---|---|
| Mainnet | `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` |
| Testnet | `0x8004A818BFB912233c491871b3d84c89A494BD9e` | `0x8004B663056A597Dffe9eCcC1965A193B7388713` |

Self's registry also implements ERC-8004 (with a proof-of-human extension). It's
unclear whether the hackathon's "registers its agent on ERC-8004" means the
canonical registry above. **Plan: register on both** (it's one cheap transaction),
or ask in the Telegram group.

## Attribution tags

Source: https://github.com/celo-org/attribution-tags, SDK `@celo/attribution-tags`
(ERC-8021). A suffix appended to the calldata of every transaction **our code
sends**. It can't be added later, so wire it in before the first mainnet transaction.
The tag is issued when Max enrolls. x402 payments don't carry tags yet: register
the PayTo address at sign-up instead.

## Help

Hackathon Telegram: t.me/celoagenthackathons · Self Discord: discord.com/invite/selfxyz ·
Celopedia: celopedia.celo.org
