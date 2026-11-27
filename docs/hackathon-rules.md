# Agents Open for Business: the rules that apply to us

Source: https://www.loops.house/agents-open-for-business (read 2026-11-27).
Re-read the page before submitting; it's the authority, not this note.

## Dates (Halifax time = GMT−4)

| When | What |
|---|---|
| Fri 20 Nov | Build opened. **Code must be written from 20 Nov on** |
| Tue 1 Dec, 10:00 | Stablecoin Corridors livestream (optional) |
| Thursdays, 08:00 | Celo DevRel office hours |
| Fri 4 Dec | AskBots review round 2: automated issues posted on every registered repo |
| **Mon 7 Dec, 05:00** | **Registration and submissions close** (09:00 GMT) |
| Fri 11 Dec | Winners announced |

## General rules (every track)

1. Celo **mainnet** only (testnet references in the repo are fine).
2. Every entry registers its agent on **ERC-8004**. Self Agent ID is recommended.
3. **Public GitHub repo at registration**, still reachable at judging.
4. An **attribution tag** on every transaction we want counted. x402 sellers also
   register their **PayTo address** at sign-up (x402 payments can't carry tags yet).
5. Code written during the hackathon, from 20 Nov.
6. Enter as many tracks as we like; win in up to two, one placement per track.
7. Gas we sponsor isn't counted as our contribution.

**Real users:** "A wallet outside your team and not funded by you or your main
funder." An agent wallet with its own ERC-8004 identity, registered by a different
team, also counts when it pays us. Arbitrage and self-trading score zero.

## Our track: Verified Agent Payments (Self Agent ID)

Prizes: 1st **$700**, 2nd **$300** (USD, paid in CELO to a registered wallet).

**Brief:** an agent or service where Self Agent ID decides who gets served, paid
or limited, with payments through x402 on Celo. Self's own idea list includes the
**Know-Your-Agent Gateway**: "an API gateway or x402 seller that serves, prices or
rate-limits agents depending on whether a real, unique person stands behind them."

**Requirements (miss one and we aren't scored in the track):**
- [ ] Agent registered with Self Agent ID on Celo mainnet; submit its `agentId`.
      Judges check `GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>`
- [ ] At least one x402 payment through Celo's native facilitator (submit the hash)
- [ ] Identity changes what the product does: the service checks the human proof with
      `SelfAgentVerifier` or a registry read before it serves, pays or limits an
      agent. **Link the file and line**
- [ ] Demo shows a verified agent paying or getting paid **and an unverified agent
      turned away**. If we limit anything per person, two agents from the same
      person share one limit
- [ ] ERC-8004 identity
- [ ] Public X post from a team member: what we built, a demo clip, the repo link,
      tagging @selfxyz and @Celo

**Common mistakes Self lists:** testnet (Celo Sepolia) takes mock passports only;
real passports work on mainnet. The verifier allows one agent per person by
default, so use `.sybilLimit(0)` while testing. Verify the raw request body, not
re-serialised JSON.

**Judging:** integration quality 30%, innovation and value proposition 30%,
a named user and a real job done 25%, real use 15%. Celo DevRel shortlists from
onchain data and the Loops judge's reading of the repo; Self judges the track.

**Demo tip from Self:** "show the rejection".

## Possible second track: Altana Smart Agentic Wallets

1st $750 + 25,000 XP, 2nd $250 + 10,000 XP. Agents that act from a non-custodial
Altana smart wallet under a session key a person grants (spend cap, contract
allowlist, expiry, enforced onchain, revocable). "Agents that pay their own way
over x402 inside that cap are in scope." This fits if **our demo buyer agent**
pays from an Altana wallet. Decide after the main track works.

## After

- Winners and projects with real users get co-marketing, mentorship, introductions.
- Prezenti Frontier grants: $45,000 pool for AI and agent infrastructure on Celo,
  up to $15,000 per grant, applications open until **29 Dec** at frontier.prezenti.xyz.

## Last round, for scale ("Agents on Open Rails", Oct–Nov 2026)

305 builders registered, 105 projects submitted, $5,000 over 11 prizes.
https://www.loops.house/agents-on-open-rails/winners
