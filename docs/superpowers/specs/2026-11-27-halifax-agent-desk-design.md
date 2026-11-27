# Halifax Agent Desk: design

Date: 2026-11-27 · Owner: Max Baker · Status: **approved by Max, 2026-11-27**

Companion notes in this repo: `docs/hackathon-rules.md` (the track's requirements),
`docs/sponsor-reference.md` (addresses, packages, URLs), `docs/data-source.md`
(PVSC data and licence), `docs/max-checklist.md` (the steps only Max can do).

## 1. Intent: what and why

An entry for Celo's **Agents Open for Business** hackathon, **Self Agent ID track**,
built on what the author already knows: Nova Scotia property-assessment data.

The entry is a **paid data service for AI agents**: an agent working for a person
(a buyer, a broker's assistant, a mortgage tool) asks about a house in the Halifax
Regional Municipality and gets back, as data:

- the assessed (market) value and the taxable (capped) value, the gap between them,
  and whether the property is capped;
- the value history 2022–2026;
- an approximate municipal tax now, and an approximate tax after a sale (because the
  cap comes off the year after a non-family sale);
- the source and licence line.

Only agents with a **verified, unique real person behind them** (Self Agent ID) are
served. They pay **US$0.01 per answer** in USD₮ over **x402** on Celo mainnet.
Anonymous agents are refused before they see a price. One person's agents share a
daily limit.

**Why it is worth something to a real user:** in Nova Scotia the Capped Assessment
Program keeps a long-held home's taxable value below market; PVSC removes the cap
for the year following a sale (unless bought from a family member). A buyer who
budgets from the seller's tax bill budgets too low. In HRM in 2026, 130,411 of
172,718 accounts have a taxable value below assessed (computed from the PVSC file).
That gap is the "named user, real job done" the judges score at 25%.

**Why the identity gate is the product, not decoration:** public property sites are
scraped by unidentified bots. Serving people's agents while refusing anonymous
scrapers is a real need.
The track brief asks for exactly this; Self lists it as "Know-Your-Agent Gateway".

**Success:** a finished, eligible, working entry submitted on time with a demo that
shows the rejection; at least one real outside user; a public project a judge can read.

## 2. Goals, non-goals, anti-goals

**Goals**
1. Meet every Self-track requirement (see `docs/hackathon-rules.md`) on Celo mainnet
   by Sun 6 Dec night (deadline Mon 7 Dec 05:00 Halifax time).
2. A paid lookup that answers correctly for any HRM civic address in PVSC's file.
3. Identity decides who is served: verified → price → paid answer; unverified →
   refused; same person's second agent → shares one limit.
4. A demo a judge understands in under two minutes, rejection included.
5. A short landing page that explains the Desk to people and judges and shows recent
   decisions (served / refused / limited) as they happen.
6. Everything in a public GitHub repo a judge can read; the identity check is one
   clearly linkable line.

**Non-goals (not now)**
- Anything outside HRM. Other NS municipalities are a later extension (same data).
- A map, property pages, search UI for people: that is MyRoll's job.
- An MCP server or ChatGPT action. Nice later; not required for the track.
- The Altana second track. Decided after the main track works (by ~Thu 3 Dec).
- Accounts, logins, Stripe, card payments.

**Anti-goals (would make it a failure even if it "works")**
- A wrong number presented as fact. Estimates are labelled "about"; where the rate is
  unknown the answer gives no tax figure and says why (honest over guessed).
- Any private key, recovery phrase or API key in the repo, in logs, or in a chat.
- Claude sending a mainnet transaction or moving real crypto. Max signs every
  mainnet transaction himself.
- Touching MonRôle's production server, code, or databases.
- Self-trading or wash payments counted as "real use" (scores zero and looks bad).
- Implying PVSC endorses the Desk, or using PVSC's logo.

## 3. Constraints

- **Time:** 9 days. Code from 20 Nov onward only.
- **Rules:** mainnet only; ERC-8004 identity; attribution tag on every transaction our
  code sends; PayTo address registered; public repo at registration; X post.
- **Data licence:** PVSC Open Data & Information Government Licence: commercial use
  allowed; the attribution line on the page and in every answer, with a link to the
  licence; no PVSC endorsement or logo; no personal information (the file has no owner
  names). Tax rates: Nova Scotia Open Government Licence (data.novascotia.ca `ure8-3w7m`).
- **Sponsor SDKs are TypeScript:** `@x402/*` v2 (≥2.26 for USD₮ in the default asset
  table), `@selfxyz/agent-sdk`, `@celo/attribution-tags`, `viem`.
- **Money and keys:** Max holds every key. The server needs only public values plus
  `X402_API_KEY`. The demo agent's key lives in a local `.env` Max fills in.
- **Max runs each of his steps as one command** and explains the product on camera.

## 4. Approaches considered

1. **Standalone from public data (chosen).** Its own small Halifax database built from
   PVSC's public files, its own TypeScript server on a small cloud host.
   *Gains:* 100% Max's; every line visible to judges; nothing can break monrole.ca or
   myroll.ca; no partnership code. *Costs:* re-derives the cap and tax rules (small),
   and one more server to keep up for the hackathon.
2. **A door on MyRoll.** An agent endpoint on ns.myroll.ca's Python server with a
   gateway in front. *Gains:* reuses tested NS data and tax code. *Costs:* deploys to
   production; the core lives in a private repo judges can't read;
   shared code needs a partner's OK; still needs a TypeScript gateway for the SDKs.
3. **All-serverless on Cloudflare Workers + D1.** *Gains:* free, never sleeps.
   *Costs:* unverified whether Self's verifier runs in Workers; a dead end costs days.

Max asked which is better; **Claude's call: approach 1**, for ownership, judge
visibility and zero risk to production.

## 5. The design

### 5.1 Data (built once on the laptop, shipped with the server)

A build script reads PVSC's public CSVs already on disk at
`~/Documents/MonRole/atlantic-data/ns/` (the script takes the folder as an argument and
can re-download from data.novascotia.ca) and writes one read-only SQLite file,
`data/halifax.db`, holding only HRM:

- **property**: assessment account number (AAN), civic number / additional / direction /
  street / suffix / community, latitude, longitude, residential flag (from the
  Residential Dwelling Characteristics file: listed there = a dwelling).
- **value**: AAN, tax year (2022–2026), assessed value, taxable assessed value.
- **address index**: a normalised address key (upper case, suffix and direction
  abbreviations unified, punctuation stripped) → AAN, for lookups.
- **rate**: the HRM residential rates for the latest published fiscal year, from
  `ure8-3w7m`, with the year and source URL.
- **meta**: source file names, download dates, PVSC refresh date, row counts.

`npm run verify-data` checks row counts against the CSVs and a handful of hand-checked
addresses (fixtures), the way MonRôle's `verify_data.py` does.

**Tax estimate rule** (re-derived, not copied, from how the province publishes rates):
estimate = taxable value × residential rate / 100, only for residential properties.
HRM publishes rates for Halifax, Dartmouth and Bedford and for the county's urban,
suburban and rural service areas. A property whose community is HALIFAX, DARTMOUTH or
BEDFORD takes that row; any other community gets the **range** of the three county
rows, because the roll doesn't say which service area it's in. Non-residential: no
estimate, with the reason. The answer always says area rates and flat charges are
extra and names the rate year.

**After-sale estimate:** the assessed (market) value × the same rate, labelled "the
year after a non-family sale, when PVSC removes the cap"
(source: pvsc.ca/understand-your-assessment/capped-assessment-program).

### 5.2 The server (TypeScript, Hono on Node)

One public HTTPS service. Routes:

| Route | Who | What |
|---|---|---|
| `GET /` | people | Landing page (5.5) |
| `GET /v1/house?address=…` | agents, **gated** | The paid answer |
| `GET /llms.txt`, `GET /openapi.json` | agents | How to call it, the price, the gate |
| `GET /api/recent` | landing page | The last ~50 decisions, no personal data |
| `GET /health` | uptime | Data loaded, facilitator reachable |

**Order of checks on `/v1/house`** (this order is the point of the entry):

1. **Identity (the linkable line).** `SelfAgentVerifier` checks the request's Self
   signature over the raw request and reads the Self registry: the agent must be
   human-backed and its proof fresh. Unsigned or unverified → **403** with a plain
   message: "Verified agents only. Register with Self Agent ID: <link>." No price, no data.
2. **Per-person limit.** Keyed by the person's nullifier (not the agent or wallet), so
   two agents of one person share it. Default **100 answers per person per day**;
   over → **429**. `.sybilLimit(0)` (any number of agents per person) because the shared
   limit, not an agent cap, is what we enforce.
3. **Payment.** x402 `paymentMiddleware`: no payment → **402** with the price
   (`10000` base units of USD₮ on mainnet, `0x48065fbB…D5e`, `extra {name:"Tether USD",
   version:"1"}`; USDC on testnet); payment → facilitator verify + settle → continue.
4. **Answer.** Look up the address; return up to 3 matches (JSON below). No match →
   **404**, and **no charge**: the lookup runs before settlement where the middleware
   allows, otherwise a cheap free pre-check (`GET /v1/match?address=` behind the same
   identity gate but unpaid) is what the agent calls first. *(Builder: confirm which the
   x402 middleware supports; see 7.)*

Every decision (served / refused-unverified / limited / not-found / payment-failed)
is logged with time, agentId (public), decision, and the settlement hash when paid.
No addresses asked about are shown on the public page (an asked address can reveal
someone's interest in a house): the page shows the community only.

**Answer shape** (example values, not real data):

```json
{
  "query": "12 Example Ave Dartmouth",
  "matches": [{
    "aan": "01234567",
    "address": "12 EXAMPLE AVE, DARTMOUTH",
    "tax_year": 2026,
    "assessed_value": 455000,
    "taxable_assessed_value": 310000,
    "capped": true,
    "cap_gap": 145000,
    "history": [{"tax_year": 2022, "assessed": 380000, "taxable": 285000}],
    "tax_estimate": {"now_about": 3720, "after_sale_about": 5460,
                     "rate_year": "2025-2026", "rate_note": "Dartmouth residential rate; area rates and flat charges extra"},
    "after_sale_rule": "PVSC removes the cap for the year following a non-family sale"
  }],
  "source": "Contains information licensed under the Open Data & Information Government Licence – PVSC & Participating Municipalities",
  "licence": "https://www.pvsc.ca/en/home/datazone/datazone-license.aspx",
  "estimate_disclaimer": "Estimates from public data, not a tax bill."
}
```

### 5.3 Identity and on-chain registration (Max signs; Claude prepares)

- **Desk identity:** the Desk registers as a service on the canonical **ERC-8004
  Identity Registry** (mainnet `0x8004A169…a432`) with a registration JSON served from
  the Desk. That is the entry's "ERC-8004 identity".
- **Verified agent identity (revised while planning, 2026-11-27):** the **verified
  buyer agent** is the one registered with **Self Agent ID** (mode `wallet-free`: Self
  generates its key, no wallet signature needed; Max scans the QR with the Self app).
  Its `agentId` is what the track's "submit its agentId" asks for, because it is the
  agent shown paying. Self's registry is itself ERC-8004, so the buyer has an ERC-8004
  identity too. *(Replaces "the Desk registers with Self in linked mode": the Desk
  doesn't sign requests, so a Self identity on it proves nothing.)*
- **Signing these transactions:** a small local page (`npm run register`) that asks
  MetaMask to sign, with the attribution tag appended to the calldata. Max clicks
  Approve in MetaMask. No private key is typed into any file for this.
- **PayTo:** the "Hackathon payout" address; Max registers it on the hackathon page.

### 5.4 The two demo agents (in the repo, run locally)

- **Verified buyer** (`npm run demo:verified "12 Example Ave Dartmouth"`): a small
  agent with its own Self Agent ID (registered by Max with the Self app), whose
  requests are signed by Self's SDK and paid by x402's fetch wrapper from the "Demo
  agent" wallet. Prints the answer and the settlement hash.
- **Anonymous bot** (`npm run demo:bot`): the same request with no Self signature;
  prints the 403.
- **Same person, second agent** (`npm run demo:second`): a second agent of Max's hits
  the shared limit (demo sets a low limit via an env flag).

**Starter kit for outside users (Claude's call, from the builder check).** The verified
buyer is written so another team or a broker's developer can reuse it: a README section
"call the Desk from your own agent in four steps" (install, register with Self, fund a
wallet with a little USD₮ or USDC on Celo, run). Max's own demo agent paying Max's Desk
is self-trading and scores zero for "real use", so outside callers are the only real-use
evidence; the kit is what makes them possible in the time left.

**Two assets accepted on mainnet (Claude's call):** the 402 offers USD₮ and USDC at
$0.01 each (two `accepts` entries), so a caller can pay with whichever they hold.

### 5.5 Landing page

One static page served by the Desk, readable on a phone: what it is in two lines; how
an agent calls it (price, the identity rule, a curl example that shows the 403); a live
list of recent decisions from `/api/recent` (✓ served · ✗ refused · ⏸ limited, community
only, settlement hash linked to celoscan); the agentIds linked to Self's lookup and
8004scan; the PVSC attribution line and licence link; "not affiliated with PVSC".
English only (Max reads English; judges are international).

### 5.6 Hosting

A small cloud host separate from MonRôle, HTTPS, always on (no sleeping, so judges and
agents don't hit a cold start). The read-only `halifax.db` ships with the code. Logs
of decisions persist across restarts (a small writable file or the host's volume).
Max creates the host account himself. *(Builder: pick the host; see 7.)*

**Public address (Claude's call, Max can override):** the host's own free subdomain
(e.g. `halifax-agent-desk.<host>.app`) for the hackathon. No domain purchase, no DNS
work (Claude is blocked from DNS edits), and it keeps the Desk visibly separate from
monrole.ca and myroll.ca. The ERC-8004 registration writes this URL on-chain, so it
is fixed **before** Max signs the registration on Wed 2 Dec; changing it later costs
another signed transaction.

### 5.6b Who does what (testnet vs mainnet)

- **Claude:** writes and tests code; creates **testnet-only** keys and sends Celo Sepolia
  transactions (test money has no value).
- **Max, on testnet:** one step: the Self app on his phone with a **mock passport**
  (Settings → Manage ID documents → Generate Mock Document) to scan the testnet
  registration QR codes. Testnet rejects real passports.
- **Max, on mainnet:** every signature, the real passport scan, the x402 key, PayTo,
  the X post.
- **GitHub pushes and deploys to the host:** see 6 (Max's answer).

### 5.7 Testing

Tests first, per this project's working style:
- unit: address normalisation and matching, cap gap, tax estimate (single rate, HRM
  range, non-residential → none), answer shape, attribution always present;
- server: identity gate (unsigned → 403, unverified → 403, verified → 402), per-person
  limit shared across two agents, no charge on 404, logging without addresses;
  verifier and facilitator mocked;
- end-to-end on **Celo Sepolia** with mock passports and testnet USDC before anything
  touches mainnet;
- one mainnet run by Max, recorded.

### 5.8 Schedule

| Day | Work |
|---|---|
| Fri 27 – Sat 28 Nov | Max: enroll, MetaMask, faucets, Self app. Claude: spike 7.1, data build + tests |
| Sun 29 – Mon 30 Nov | Server, gate, limit, x402 on testnet; demo agents on testnet |
| Tue 1 Dec | Landing page; host; full testnet run |
| Wed 2 – Thu 3 Dec | Max: x402 key, Self + ERC-8004 registration, PayTo, first mainnet payment |
| Fri 4 Dec | AskBots review fixes; decide Altana |
| Fri 4 – Sun 6 Dec | Real user, demo video, X post, submit Sunday night |

## 6. Decided by Max

- This hackathon, this track, Halifax houses (2026-11-27).
- A separate project and folder, not MonRôle or MyRoll (2026-11-27).
- MetaMask as his wallet (2026-11-27).
- **Claude pushes to the public GitHub repo and deploys the server to the host**
  (2026-11-27, "Yes, you do both"). Max still creates the GitHub repo's account side
  and the host account himself, and signs every mainnet transaction.
- Approach 1, standalone (Max asked which was better; Claude recommended it).

## 7. Left to the builder (with the risks to check first)

1. **Spike first (day 1):** do Self's signed requests and x402's paid fetch compose on
   one request (the buyer signs with Self *and* pays)? Does `SelfAgentVerifier` expose
   the person's nullifier to key the shared limit? If either fails, fall back to: the
   Self check on a first unpaid call issuing a short-lived signed ticket that the paid
   call presents.
2. **No charge on a miss:** whether the x402 Hono middleware lets the handler decline
   before settlement; else the free `/v1/match` pre-check.
3. **Host choice** (always-on, HTTPS, Node, a persistent file), and its monthly cost
   stated to Max before he signs up.
4. **Address matching** details (fuzzy matching, unit numbers, rural routes), within the
   rule that an unclear match returns candidates, never a guess.
5. Package versions (pin `@x402/*` ≥ 2.26), repo layout, logging format.
6. Whether the Desk's own Self registration uses `linked` or another mode.
