# Halifax Agent Desk Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public, paid HTTP service where only Self-verified AI agents get Halifax property-assessment answers for US$0.01 over x402 on Celo, plus the demo agents, landing page and registration tools needed to submit to the Self Agent ID track by Sun 6 Dec 2026.

**Architecture:** One TypeScript Hono app on Node. A laptop build script turns PVSC's public CSVs into a read-only `node:sqlite` file. Requests to `/v1/house` pass, in order: Self identity check (raw-request signature + on-chain registry) → per-person daily limit keyed by the human's nullifier → x402 payment → lookup. Demo agents sign with `SelfAgent` and pay with `@x402/fetch`.

**Tech Stack:** Node ≥ 24 (built-in `node:sqlite`, no native modules), TypeScript run with `tsx`, Hono 4 + `@hono/node-server`, `@selfxyz/agent-sdk` 0.3.x, `@x402/hono` `@x402/core` `@x402/evm` `@x402/fetch` 2.32.x (≥ 2.26 required), `viem` 2.x, `@celo/attribution-tags` 0.7.x, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-halifax-agent-desk-design.md` (read with `docs/sponsor-reference.md`, `docs/data-source.md`, `docs/hackathon-rules.md`).

## Global Constraints

- Repo: `~/Documents/halifax-agent-desk`, GitHub `maxbaker729/halifax-agent-desk`, **public**. Never commit `.env*` (except `.env.example`), keys, or `data/*.db`.
- **Claude never signs or sends a mainnet transaction.** Testnet (Celo Sepolia, `eip155:11142220`) keys and transactions are Claude's; mainnet (`eip155:42220`) steps are Max's, as one command or one MetaMask click each.
- Never print a private key or API key to the terminal or a log; scripts write keys straight into `.env` files.
- Price: `"10000"` base units ($0.01). Mainnet accepts USD₮ `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` `{name:"Tether USD",version:"1"}` **and** USDC `0xcebA9300f2b948710d2653dD7B07f33A8B32118C` `{name:"USDC",version:"2"}`; testnet USDC `0x01C5C0122039549AD1493B8220cABEdD739BC44E` `{name:"USDC",version:"2"}`. Always the explicit price object; never `"$0.01"`.
- Facilitator: mainnet `https://api.x402.celo.org`, testnet `https://api.x402.sepolia.celo.org`, `X-API-Key: X402_API_KEY` via `createAuthHeaders`.
- Self verifier: `.network(SELF_NETWORK).sybilLimit(0)`; verify over the **raw** body; replay protection on (default).
- Daily limit: `100` answers per human nullifier per UTC day (env `DAILY_LIMIT`, demo sets `2`). Max `3` matches per answer.
- Every `/v1/*` JSON answer carries `source` = `Contains information licensed under the Open Data & Information Government Licence – PVSC & Participating Municipalities` and `licence` = `https://www.pvsc.ca/en/home/datazone/datazone-license.aspx`, plus `estimate_disclaimer` = `Estimates from public data, not a tax bill.`
- 403 body for unverified: `{"error":"Verified agents only. Register with Self Agent ID: https://docs.self.xyz/docs/agent-id/quickstart"}` (keep the SDK's reason in `reason`).
- The public log never contains the queried address: community only.
- No PVSC logo; landing page says "Not affiliated with PVSC".
- Honest over guessed: unknown → `null` with a `*_note` saying why. Never a near-match rate, never a guessed match.
- Every transaction our code sends carries the hackathon-assigned attribution code via `withAttribution([...])`.

## Review Focus

1. **Messy addresses** ("12 Example Avenue, Dartmouth, NS B2W 1A1", "apt 3 - 12 example ave", lower case, no community): a normalised match, or candidates; never a silent wrong house. → Task 2 tests `normalises_postal_and_province`, `unit_prefix`, `no_community_returns_candidates`.
2. **Many accounts at one civic address** (condos, multi-unit): up to 3 matches and `more_matches: true`, not the first row. → Task 4 test `multi_account_address`.
3. **Odd values** (a year missing, taxable > assessed, blank or zero values): `capped` only when taxable < assessed and both > 0; history shows gaps as missing years. → Task 4 test `odd_values`.
4. **Chain unreadable / proof expired:** expired → 403 with the SDK reason; chain read throws → 503 "try again", never 403, never a charge. → Task 5 test `verifier_throws_503`.
5. **Paid but failed:** settlement must happen only after a successful answer; a 404 or 5xx is never charged. → Task 1 finding, pinned by Task 6 test `no_settle_on_404`.

---

### Task 0: Repo, toolchain, public GitHub repo

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.env.example`, `src/config.ts`
- Test: `tests/config.test.ts`

**Interfaces:**
- Produces: `loadConfig(env = process.env): Config` with `Config = { network: "testnet"|"mainnet"; caip2: "eip155:11142220"|"eip155:42220"; facilitatorUrl: string; x402ApiKey: string; payTo: \`0x${string}\`; dailyLimit: number; dbPath: string; logPath: string; publicUrl: string; attributionCodes: string[]; selfNetwork: "testnet"|"mainnet" }` (`selfNetwork` defaults to `network`). Throws a plain-English error naming the missing variable.

- [ ] **Step 1:** `package.json`: `"type":"module"`, `"engines":{"node":">=24"}`, scripts `test` (vitest run), `dev` (tsx watch src/server.ts), `start` (tsx src/server.ts), `build-data`, `verify-data`, `demo:verified`, `demo:bot`, `demo:second`, `register:self`, `register:8004`. Pin versions from the Tech Stack line.
- [ ] **Step 2:** `.env.example` lists every variable with a comment and **no real values**: `X402_NETWORK`, `X402_API_KEY`, `SELLER_PAY_TO`, `DAILY_LIMIT`, `DB_PATH`, `LOG_PATH`, `PUBLIC_URL`, `ATTRIBUTION_CODES`, `SELF_NETWORK`.
- [ ] **Step 3: Failing tests** `tests/config.test.ts`: `testnet_defaults` (X402_NETWORK=testnet → caip2 `eip155:11142220`, facilitator `https://api.x402.sepolia.celo.org`); `mainnet_values`; `missing_pay_to_names_variable` (error message contains `SELLER_PAY_TO`); `daily_limit_default_100`.
- [ ] **Step 4:** Run `npm test` → FAIL. Implement `loadConfig`. Run → PASS.
- [ ] **Step 5:** `gh repo create maxbaker729/halifax-agent-desk --public --source . --push` (Max approved pushes, 2026-11-27). Expected: repo URL printed; `git ls-remote origin` shows `main`.
- [ ] **Step 6:** Commit `chore: toolchain and config` and push.

### Task 1: Spike: do Self signing and x402 payment compose? (throwaway, testnet)

Answers design §7 items 1–2 before anything depends on them. Code lives in `spike/` and is deleted at the end of the task; only the findings stay.

**Prerequisites from Max (ask in chat, wait):** Self app with a **mock passport**; `X402_API_KEY` created at x402.celo.org with **Sign in with GitHub** (one key serves testnet and mainnet), pasted by Max into `.env`.

**Files:**
- Create: `spike/server.ts`, `spike/buyer.ts` (deleted at the end), `docs/spike-findings.md` (kept)

- [ ] **Step 1:** Claude generates a **testnet-only** buyer wallet (viem `generatePrivateKey`) written straight into `spike/.env.spike`; funds it with testnet USDC from faucet.circle.com (Celo Sepolia) — if the faucet needs a browser/CAPTCHA, ask Max to paste the address into it.
- [ ] **Step 2:** Register a testnet Self agent: `requestRegistration({ mode: "wallet-free", network: "testnet" })`, show Max `scanUrl`, `waitForCompletion()`, `exportKey()` into `spike/.env.spike` (never printed).
- [ ] **Step 3:** `spike/server.ts`: Hono app; a middleware that reads the raw body (`await c.req.raw.clone().text()`), calls `verifier.verify({ signature, timestamp, method, url: path+query, body })` with `.network("testnet").sybilLimit(0)`, returns 403 on `!valid`, stores `nullifier` on the context; then `paymentMiddleware(routes, server)` from `@x402/hono` for `GET /premium` priced in testnet USDC; handler returns 200 or, with `?miss=1`, 404.
- [ ] **Step 4:** `spike/buyer.ts`: `const agent = new SelfAgent({ privateKey, network: "testnet" })`; `const payFetch = wrapFetchWithPayment(agent.fetch.bind(agent), client)` with the x402 client set up as in `docs/sponsor-reference.md`.
- [ ] **Step 5: Record in `docs/spike-findings.md`**, each as yes/no with the evidence (status codes, a Sepolia tx hash):
  1. Does `payFetch` pass the identity check on both the first (402) and the retried (paid) request? (Each call re-signs with a new timestamp; replay protection must not fire.)
  2. Is `nullifier` present on `verify()`'s result for a wallet-free agent?
  3. With `?miss=1`, does the x402 middleware **skip settlement** when the handler returns 404? (Check: no tx on Sepolia, no credit used.)
  4. Does an unsigned request get 403 before any 402?
  5. The exact `payment-response` header shape (where the tx hash is).
- [ ] **Step 6:** If 1 fails: implement the fallback from design §7.1 in Task 5 instead (identity on a free `/v1/ticket` call returning a 5-minute HMAC ticket the paid call presents), and note it here. If 3 fails: Task 6 calls `/v1/match` first and the paid route returns only addresses that matched.
- [ ] **Step 7:** Delete `spike/`, keep the findings, commit `docs: spike findings (Self + x402 compose)` and push.

### Task 2: Address normalisation

**Files:**
- Create: `src/address.ts`
- Test: `tests/address.test.ts`

**Interfaces:**
- Produces: `normaliseAddress(input: string): { key: string; civic: string | null; unit: string | null; community: string | null }` and `addressKey(civic: string, street: string, suffix: string, direction: string, community: string): string` (the same key from PVSC's columns).

- [ ] **Step 1: Failing tests:** `same_key_from_query_and_pvsc_columns` (`"12 Example Avenue, Dartmouth"` and columns `12, EXAMPLE, AVE, "", DARTMOUTH` give equal `key`); `normalises_postal_and_province` (`", NS B2W 1A1"` and `"Nova Scotia"` dropped); `suffix_and_direction_abbreviations` (STREET→ST, AVENUE→AVE, DRIVE→DR, ROAD→RD, CRESCENT→CRES, NORTH→N …); `unit_prefix` (`"apt 3 - 12 example ave"` and `"3-12 Example Ave"` → `unit: "3"`, same civic key); `no_community` → `community: null`; `punctuation_and_case`.
- [ ] **Step 2:** Run → FAIL. Implement (upper case, strip punctuation, a fixed suffix/direction table **taken from the values actually present in the PVSC `Civic Street Suffix` / `Civic Direction` columns**: list the distinct values with a one-off query first, don't guess). Run → PASS.
- [ ] **Step 3:** Commit `feat: address normalisation`.

### Task 3: Data build and verification

**Files:**
- Create: `scripts/build-data.ts`, `scripts/verify-data.ts`, `src/db.ts`, `tests/fixtures/pvsc/` (tiny hand-made CSVs with PVSC's exact headers, ~12 rows incl. a condo address with 3 accounts, a capped house, an uncapped house, a non-residential account, a missing year)
- Test: `tests/build-data.test.ts`

**Interfaces:**
- Consumes: `addressKey` (Task 2).
- Produces: `buildDatabase(srcDir: string, outPath: string): BuildReport` (`{ properties: number; values: number; rates: number }`); `openDb(path: string): DatabaseSync` (read-only); tables `property(aan TEXT PK, civic, unit, street, suffix, direction, community, lat REAL, lon REAL, residential INTEGER)`, `value(aan, tax_year INTEGER, assessed INTEGER, taxable INTEGER, PK(aan,tax_year))`, `address_index(key TEXT, aan TEXT)` with an index on `key`, `rate(area TEXT, fiscal_year TEXT, residential_rate REAL, source TEXT)`, `meta(k TEXT PK, v TEXT)`.

- [ ] **Step 1: Failing tests:** `hrm_only` (a non-HRM row in the fixture is absent); `residential_flag_from_dwelling_file`; `values_by_year`; `condo_three_accounts_share_key`; `meta_has_sources_and_counts`.
- [ ] **Step 2:** Run → FAIL. Implement with `node:sqlite` `DatabaseSync`, streaming the CSVs (the real `bt58-qu28.csv` is 438 MB; never load it whole). Inputs: `bt58-qu28.csv` (values), `a859-xvcs.csv` (residential flag), the rates CSV (Task 4 step 1 fetches it to `<srcDir>/ure8-3w7m.csv`). Filter `Municipal Unit` starting `HALIFAX REGIONAL`. Run → PASS.
- [ ] **Step 3:** Real build: `npm run build-data -- ~/Documents/MonRole/atlantic-data/ns data/halifax.db`. Expected: properties ≈ 172,718 for 2026 (the count in `docs/data-source.md`).
- [ ] **Step 4:** `scripts/verify-data.ts`: re-counts HRM 2026 rows and capped rows from the CSV and compares to the DB (must equal 172,718 / 130,411 for the current files), and checks 3 hand-picked AANs against the CSV. `npm run verify-data` prints `OK`.
- [ ] **Step 5:** Commit `feat: Halifax data build and verification`.

### Task 4: Tax estimate and the answer

**Files:**
- Create: `src/tax.ts`, `src/lookup.ts`
- Test: `tests/tax.test.ts`, `tests/lookup.test.ts`

**Interfaces:**
- Consumes: `openDb`, tables (Task 3); `normaliseAddress` (Task 2).
- Produces: `estimateTax(community: string | null, residential: boolean, value: number, rates: Rate[]): { about: number | { low: number; high: number } | null; rate_year: string | null; note: string }`; `lookupHouse(db, query: string, max = 3): Answer` where `Answer` is the JSON shape in design §5.2 plus `more_matches: boolean` and, on no match, `{ matches: [], ... }`.

- [ ] **Step 1:** Fetch `https://data.novascotia.ca/api/views/ure8-3w7m/rows.csv?accessType=DOWNLOAD` into the source folder; list the distinct HRM area names and the latest fiscal year **from the file** and write them into the test fixture (don't guess names).
- [ ] **Step 2: Failing tests (tax):** `halifax_dartmouth_bedford_single_rate`; `other_community_range_of_three_county_rows`; `non_residential_null_with_note`; `note_names_rate_year_and_extras` (note contains the fiscal year and "area rates and flat charges extra"). Rounded to whole dollars.
- [ ] **Step 3: Failing tests (lookup):** `capped_house` (capped true, `cap_gap` = assessed − taxable, `after_sale_about` uses assessed value); `uncapped_house` (capped false, gap 0); `multi_account_address` (3 matches, `more_matches` true when > 3); `no_match_empty`; `odd_values` (taxable > assessed → `capped:false`; zero/blank → `capped:null` with note; missing year absent from history); `attribution_always_present` (source, licence, disclaimer exact strings); `after_sale_rule_text` = `PVSC removes the cap for the year following a non-family sale`.
- [ ] **Step 4:** Run → FAIL. Implement. Run → PASS.
- [ ] **Step 5:** Commit `feat: tax estimate and lookup answer`.

### Task 5: Identity gate, per-person limit, decision log

**Files:**
- Create: `src/gate/identity.ts`, `src/gate/limit.ts`, `src/log.ts`
- Test: `tests/gate.test.ts`, `tests/log.test.ts`

**Interfaces:**
- Produces:
  - `identityGate(verifier: Pick<SelfAgentVerifier,"verify">): MiddlewareHandler` — sets `c.set("agent", { agentId: string; nullifier: string; address: string })`; 403 (body per Global Constraints, `reason` = SDK error) on `!valid`; **503** `{"error":"Agent verification unavailable, try again later"}` when `verify` throws. **This file holds the line the submission links.**
  - `dailyLimit(limit: number, now = () => new Date()): MiddlewareHandler` — counts per `nullifier` per UTC date, in memory; 429 `{"error":"Daily limit reached for this person","limit":N}`.
  - `logDecision(path: string, d: { at: string; decision: "served"|"refused"|"limited"|"not_found"|"payment_failed"|"unavailable"; agentId: string|null; community: string|null; tx: string|null }): void` (JSONL append) and `recentDecisions(path: string, n = 50): Decision[]`.
- [ ] **Step 1: Failing tests** with a fake verifier: `unsigned_403`; `unverified_403_keeps_reason`; `verifier_throws_503`; `verified_sets_agent`; `raw_body_passed_unmodified` (fake asserts it received the exact bytes); `two_agents_same_nullifier_share_limit` (limit 2: A, B ok, A → 429); `limit_resets_next_utc_day`; `log_never_contains_address` (log line has no street text); `recent_returns_latest_first`.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS.
- [ ] **Step 3:** Commit `feat: Self identity gate, per-person limit, decision log`.

### Task 6: The app: routes and payment

**Files:**
- Create: `src/app.ts`, `src/server.ts`, `src/payment.ts`, `public/llms.txt`, `public/openapi.json`
- Test: `tests/app.test.ts`

**Interfaces:**
- Consumes: Tasks 0, 4, 5; spike findings (Task 1).
- Produces: `createApp(deps: { config: Config; db; verifier; facilitator }): Hono`; `paymentRoutes(config): RoutesConfig` (two `accepts` on mainnet, one on testnet, per Global Constraints). Routes: `GET /v1/house?address=` (identity → limit → payment → lookup), `GET /v1/match?address=` (identity only, free, returns `{ matched: boolean, count }`), `GET /api/recent`, `GET /health`, `GET /llms.txt`, `GET /openapi.json`, `GET /agent-registration.json` (Task 9), static `public/`.
- [ ] **Step 1: Failing tests** (fake verifier, fake facilitator): `unsigned_403_no_price` (no `payment-required` header); `verified_unpaid_402_with_price` (decoded header: amount `"10000"`, testnet USDC address); `paid_200_answer_and_logged_served_with_tx`; `no_settle_on_404` (fake facilitator `settle` never called); `mainnet_offers_usdt_and_usdc`; `health_reports_data_rows`; `recent_endpoint_shape`; `llms_txt_states_price_and_rule`.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS. `npm run dev` + `curl -i localhost:8787/v1/house?address=x` → 403.
- [ ] **Step 3:** Commit `feat: paid Halifax answer behind the identity gate` and push.

### Task 7: Demo agents and the starter kit

**Files:**
- Create: `agents/register-self.ts`, `agents/verified.ts`, `agents/bot.ts`, `agents/second.ts`, `agents/README.md`
- Test: `tests/agents.test.ts` (argument parsing and env checks only; the network calls are proven in Step 4)

**Interfaces:**
- Consumes: the deployed or local `PUBLIC_URL`.
- Produces: `npm run register:self -- --network testnet|mainnet --name verified|second` (prints `scanUrl` for Max, waits, writes `AGENT_<NAME>_KEY` and `AGENT_<NAME>_ID` into `.env.agents`, prints only the agentId); `npm run demo:verified -- "<address>"` (prints the answer summary and the tx hash with a celoscan link); `npm run demo:bot -- "<address>"` (prints the 403); `npm run demo:second` (uses `AGENT_SECOND_*`, hits the limit with `DAILY_LIMIT=2`). Payer wallet key: `DEMO_PAYER_KEY` in `.env.agents`.
- [ ] **Step 1: Failing tests:** `missing_key_explains_which_command_to_run`; `refuses_mainnet_without_explicit_flag` (`--network mainnet` required, printed warning that real money moves).
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS.
- [ ] **Step 3:** `agents/README.md` "Call the Desk from your own agent in four steps": install, register with Self (link to quickstart), fund a wallet with USD₮ or USDC on Celo, run `verified.ts` with your keys. Plain English.
- [ ] **Step 4:** Full **testnet** run locally: Max scans two registration QR codes with the mock passport; `demo:verified` → 200 + Sepolia tx; `demo:bot` → 403; `demo:second` → 429 on the 3rd call. Paste outputs into `docs/testnet-run.md`.
- [ ] **Step 5:** Commit `feat: demo agents and starter kit` and push.

### Task 8: Landing page

**Files:**
- Create: `public/index.html`, `public/app.js`, `public/style.css`
- Test: `tests/landing.test.ts` (served page contains the attribution line, "Not affiliated with PVSC", the price, the curl example)

- [ ] **Step 1:** Failing test → implement → pass. Page per design §5.5: two-line intro; how to call (price, identity rule, `curl -i <PUBLIC_URL>/v1/house?address=…` showing 403); live list from `/api/recent` (✓ served · ✗ refused · ⏸ limited, community + time, tx linked to `https://celoscan.io/tx/<hash>` on mainnet or Sepolia explorer on testnet), refresh every 10 s; links to the agentIds on Self's lookup and 8004scan (from config); attribution + licence link. Readable at 375 px wide; light and dark.
- [ ] **Step 2:** Check in the browser pane at desktop and mobile width; screenshot into `docs/`.
- [ ] **Step 3:** Commit `feat: landing page`.

### Task 9: ERC-8004 registration (MetaMask signs)

**Files:**
- Create: `tools/register-8004.html`, `tools/register-8004.js`, `src/registration.ts`
- Test: `tests/registration.test.ts`

**Interfaces:**
- Produces: `registrationJson(config): object` served at `/agent-registration.json` (ERC-8004 registration document: name "Halifax Agent Desk", description, `services` with the web endpoint `PUBLIC_URL` and `/openapi.json`, `x402Support: true`, `active: true`, `registrations` filled after registering); `npm run register:8004` opens a local page that connects MetaMask, switches to the chosen network, and calls the Identity Registry's `register(agentURI)` (ABI from docs.celo.org/build-on-celo/build-with-ai/8004) through a viem wallet client extended with `withAttribution(ATTRIBUTION_CODES)`; shows the tx hash and the new agentId.
- [ ] **Step 1: Failing tests:** `registration_json_has_endpoint_and_x402`; `attribution_codes_required` (empty → error naming `ATTRIBUTION_CODES`); if the hackathon code came from the repo: `code_matches_repo` (`codeFromRepo("maxbaker729/halifax-agent-desk")` equals the configured code, per the attribution-tags builder guide).
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS.
- [ ] **Step 3:** Testnet: Claude registers with a testnet key through the same code path (Sepolia registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`); confirm on 8004scan; `verifyTx` shows the tag.
- [ ] **Step 4:** Commit `feat: ERC-8004 registration with attribution tag`.

### Task 10: Deploy (testnet)

**Files:**
- Create: `deploy/README.md` (host, env vars, how to redeploy, how to read logs), host config file (e.g. `Dockerfile` or the host's manifest)

- [ ] **Step 1:** Pick the host: always-on, HTTPS, Node ≥ 24, a persistent file for `LOG_PATH`, can ship the ~tens-of-MB `halifax.db`. **Tell Max the host and the monthly cost in one line, wait for his yes, and ask him to create the account** (account creation is his).
- [ ] **Step 2:** Deploy with `X402_NETWORK=testnet`. Verify from the laptop: `curl -i $PUBLIC_URL/health` → 200 with row count; unsigned `/v1/house` → 403; `demo:verified` against `PUBLIC_URL` → 200 + Sepolia tx; landing page lists it.
- [ ] **Step 3:** Fix `PUBLIC_URL` permanently (it goes on-chain in Task 11). Commit `chore: deploy config` and push.

### Task 11: Mainnet switch (Max signs; runbook)

**Files:**
- Create: `docs/mainnet-runbook.md`

- [ ] **Step 1:** Write the runbook as numbered one-line steps for Max, each with the exact command or click and what he should see: (1) Self app back to the real passport; (2) `npm run register:self -- --network mainnet --name verified` and scan; (3) same for `second`; (4) put a few cents of USD₮ (hackathon faucet) in "Demo agent"; set `DEMO_PAYER_KEY` himself in `.env.agents`; (5) `npm run register:8004 -- --network mainnet`, approve in MetaMask; (6) register the PayTo address on loops.house; (7) Claude switches the host to `X402_NETWORK=mainnet`, `SELLER_PAY_TO=<payout address>`; (8) `npm run demo:verified -- --network mainnet "<a real HRM address>"`; check the tx on celoscan; (9) `demo:bot`, `demo:second`.
- [ ] **Step 2:** Claude verifies after each of Max's steps (registry reads, `GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>`, celoscan, `/api/recent`) and records IDs and hashes in `docs/submission.md`.
- [ ] **Step 3:** Commit `docs: mainnet runbook and IDs` and push.

### Task 12: Submission kit

**Files:**
- Create: `docs/submission.md` (every field the track asks for), `docs/demo-script.md`, `docs/x-post.md`, `docs/outreach.md`
- Modify: `README.md` (what it is, how to call it, the identity line link `src/gate/identity.ts#L<n>`, attribution)

- [ ] **Step 1:** `submission.md` checklist with values: repo URL, Self agentId (verified buyer), ERC-8004 agentId (Desk), x402 settlement hash(es), identity check file#line, demo video link, X post link, named real user + how reached.
- [ ] **Step 2:** `demo-script.md`: under 2 minutes; order: the problem (cap gap, 1 sentence), the bot refused, the verified agent pays and gets the answer, the second agent limited, the celoscan tx, the landing page log.
- [ ] **Step 3:** `x-post.md` (tags @selfxyz @Celo, repo link, clip) and `outreach.md` (Telegram message to other teams: what the Desk does, the four-step starter kit, an offer to help them call it). **Drafts only: Max reads them and posts himself.**
- [ ] **Step 4:** Run the whole test suite; re-read `docs/hackathon-rules.md` requirement checkboxes against `submission.md`; commit and push.
