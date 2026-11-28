// npm run guide → http://localhost:8791
// One local page with every step left before submission, in order, with live checks.
// Open it in Chrome (MetaMask lives there). Nothing here holds Max's keys; the demo
// paying wallet it can create is a fresh one, saved only in .env.agents.
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";
import { createPublicClient, erc20Abi, formatEther, formatUnits, http, parseAbi } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { AGENTS_ENV, readAgentsEnv, writeAgentValue } from "../agents/lib.js";
import { IDENTITY_REGISTRY } from "../src/registration.js";
import { builtPage, tryBot, tryVerified } from "./built-page.js";
import { outreachPage } from "./outreach-page.js";
import { demoPage, recent, sceneBot, scenePaid } from "./demo-page.js";
import { finishPage, reveal, saveXLink } from "./finish-page.js";
import { learnPage } from "./learn-page.js";
import { codePage } from "./code-page.js";

if (existsSync(".env")) process.loadEnvFile(".env");
const PAYOUT = (process.env.SELLER_PAY_TO ?? "") as `0x${string}`;
const CODES = (process.env.ATTRIBUTION_CODES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const DESK = "https://halifax-agent-desk.fly.dev";
const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e" as const;
const USDC = "0xcebA9300f2b948710d2653dD7B07f33A8B32118C" as const;
const FAUCET_CELO = "https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585";
const FAUCET_USDT = "https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654";
if (!/^0x[0-9a-fA-F]{40}$/.test(PAYOUT) || !CODES.length) {
  console.error("Needs SELLER_PAY_TO and ATTRIBUTION_CODES in .env");
  process.exit(1);
}

const chain = createPublicClient({ chain: celo, transport: http("https://forno.celo.org") });
const nftAbi = parseAbi(["function balanceOf(address) view returns (uint256)"]);

async function status() {
  const env = readAgentsEnv();
  const payer = env.DEMO_PAYER_ADDRESS_MAINNET as `0x${string}` | undefined;
  const bal = (token: `0x${string}`, who?: `0x${string}`) => (who ? chain.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [who] }) : Promise.resolve(0n));
  const [celoBal, usdtBal, usdcBal, payerUsdt, payerUsdc, deskIds, health, recent] = await Promise.all([
    chain.getBalance({ address: PAYOUT }),
    bal(USDT, PAYOUT),
    bal(USDC, PAYOUT),
    bal(USDT, payer),
    bal(USDC, payer),
    chain.readContract({ address: IDENTITY_REGISTRY.mainnet, abi: nftAbi, functionName: "balanceOf", args: [PAYOUT] }),
    fetch(`${DESK}/health`).then((r) => r.json()).catch(() => ({})),
    fetch(`${DESK}/api/recent`).then((r) => r.json()).catch(() => ({ decisions: [] })),
  ]);
  const paid = recent.network === "mainnet" ? recent.decisions.find((d: { decision: string; tx: string | null }) => d.decision === "served" && d.tx) : null;
  return {
    payout: PAYOUT,
    payoutCelo: Number(formatEther(celoBal)).toFixed(4),
    payoutUsdt: formatUnits(usdtBal + usdcBal, 6),
    payer: payer ?? null,
    payerUsdt: formatUnits(payerUsdt + payerUsdc, 6),
    deskIds: deskIds.toString(),
    deskId: env.DESK_AGENT_ID_MAINNET ?? null,
    deskNetwork: health.network ?? "unreachable",
    mainnetPaid: paid?.tx ?? null,
  };
}

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const page = (js: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Finish the Desk</title>
<style>
:root{--bg:#fbfaf7;--card:#fff;--text:#1b1f24;--muted:#5d6670;--line:#e3e1da;--accent:#1f4e79;--ok:#1d7a46;--code:#f1efe9}
@media (prefers-color-scheme:dark){:root{--bg:#121417;--card:#1a1d21;--text:#e8e6e1;--muted:#9aa3ad;--line:#2c3036;--accent:#8cb8e6;--ok:#5cc08a;--code:#20242a}}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 system-ui,sans-serif}
main{max-width:720px;margin:0 auto;padding:32px 16px 64px}h1{font-size:28px;margin:0 0 6px}p{margin:0 0 10px}
ol{list-style:none;padding:0;margin:24px 0 0;counter-reset:s}li{counter-increment:s;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:0 0 12px}
li h2{font-size:17px;margin:0 0 6px;display:flex;justify-content:space-between;gap:12px}li h2::before{content:counter(s) ". ";margin-right:4px}
li h2 span.t{flex:1}.state{font-size:13px;color:var(--muted);white-space:nowrap}li.done{border-color:var(--ok)}li.done .state{color:var(--ok);font-weight:600}
.detail,.out{font-size:14px;color:var(--muted);margin-top:6px}button{font:inherit;font-size:15px;padding:8px 14px;border-radius:8px;border:0;background:var(--accent);color:#fff;cursor:pointer;margin:4px 6px 4px 0}
button.ghost{background:transparent;color:var(--accent);border:1px solid var(--line);padding:4px 10px;font-size:13px}button:disabled{opacity:.5}
code{background:var(--code);padding:1px 6px;border-radius:4px;font:13.5px ui-monospace,Menlo,monospace;word-break:break-all}a{color:var(--accent)}.who{font-size:13px;color:var(--muted)}
</style></head><body><main>
<h1>Finish the Desk</h1>\n<p><a href="/built"><button>See what you built →</button></a> <a href="/outreach"><button>Send the messages →</button></a> <a href="/finish"><button>Post and submit →</button></a></p>
<p class="who">Your payout wallet ("Hackathon payout"): <code>${PAYOUT}</code> <button class="ghost" data-copy="${PAYOUT}">Copy</button></p>
<p class="who">Each step turns green by itself when it's done on the blockchain (checks every few seconds).</p>
<ol>
<li id="s-celo"><h2><span class="t">Fix MetaMask, then get CELO for gas</span><span class="state">…</span></h2>
<p>First fix "Unable to connect to Celo Mainnet":</p>
<button id="fix-celo">Fix Celo in MetaMask</button><div class="out" id="fix-celo-out"></div>
<p>Then open the CELO faucet, click <b>Connect Wallet</b> (choose Hackathon payout), enter the code and claim.</p>
<a href="${FAUCET_CELO}" target="_blank" rel="noopener"><button>Open the CELO faucet</button></a> Code: <code>PM2M4C</code> <button class="ghost" data-copy="PM2M4C">Copy</button>
<div class="detail"></div></li>
<li id="s-usdt"><h2><span class="t">Get digital dollars (USDC or USD₮)</span><span class="state">…</span></h2>
<p>Same thing on the USD₮ faucet, still as Hackathon payout. The third character is the letter O.</p>
<a href="${FAUCET_USDT}" target="_blank" rel="noopener"><button>Open the USD₮ faucet</button></a> Code: <code>QXO4ND</code> <button class="ghost" data-copy="QXO4ND">Copy</button>
<div class="detail"></div></li>
<li id="s-payer"><h2><span class="t">Fund the demo agent's wallet</span><span class="state">…</span></h2>
<p>The demo agent pays its 1¢ from its own small wallet (kept only on this Mac). Make it, then send it 0.05 USDC from Hackathon payout: MetaMask will ask you to approve.</p>
<button id="make-payer">Make the demo wallet</button><div class="out" id="make-payer-out"></div>
<button id="send-usdt">Send it 0.05 USDC</button><div class="out" id="send-usdt-out"></div>
<div class="detail"></div></li>
<li id="s-register"><h2><span class="t">Register the Desk on-chain (ERC-8004)</span><span class="state">…</span></h2>
<p>One MetaMask approval from Hackathon payout (a tiny CELO gas fee). It writes <code>${DESK}/agent-registration.json</code> and the hackathon tag <code>${CODES.join(", ")}</code> on-chain.</p>
<button id="register">Register the Desk</button><div class="out" id="register-out"></div>
<div class="detail"></div></li>
<li id="s-payto"><h2><span class="t">Add your wallet to your hackathon entry (loops.house)</span><span class="state">…</span></h2>
<p>You're signed in to loops.house with your iCloud email: that IS your entry. Don't use the "Enroll now" form again.</p>
<p>1. <a href="https://www.loops.house/agents-open-for-business/playground" target="_blank" rel="noopener"><button>Open the hackathon playground</button></a></p>
<p>2. In the top bar, click <b>"CELO · Add wallet"</b>. A box opens: <b>"Required for this event"</b>.</p>
<p>3. In <b>"Add your agent wallet"</b>, paste <code>${short(PAYOUT)}</code> <button class="ghost" data-copy="${PAYOUT}">Copy address</button>, check it, then click <b>Save</b>. It can't be changed later.</p>
<label><input type="checkbox" id="payto-done"> I've done this</label></li>
<li id="s-mainnet"><h2><span class="t">Claude switches the Desk to real money</span><span class="state">…</span></h2>
<p>Tell Claude "switch to mainnet" once steps 1–4 are green.</p><div class="detail"></div></li>
<li id="s-paid"><h2><span class="t">The first real payment</span><span class="state">…</span></h2>
<p>Run this in a terminal (it pays 1¢ from the demo wallet):</p>
<p><code>cd ~/Documents/halifax-agent-desk && npm run -s demo:verified -- --network mainnet --url ${DESK} "15 Hummingbird Lane, Hammonds Plains"</code></p>
<button class="ghost" data-copy='cd ~/Documents/halifax-agent-desk && npm run -s demo:verified -- --network mainnet --url ${DESK} "15 Hummingbird Lane, Hammonds Plains"'>Copy command</button>
<div class="detail"></div></li>
</ol></main>
<script>window.GUIDE=${JSON.stringify({ payout: PAYOUT, usdt: USDC, uri: `${DESK}/agent-registration.json`, codes: CODES })}</script>
<script type="module">${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;

const bundle = await build({ entryPoints: [join(import.meta.dirname, "guide-browser.ts")], bundle: true, format: "esm", platform: "browser", write: false, minify: true });
const html = page(bundle.outputFiles[0].text);

createServer(async (req, res) => {
  try {
    if (req.url === "/code") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(codePage());
    }
    if (req.url === "/learn") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(learnPage());
    }
    if (req.url === "/finish") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(finishPage());
    }
    if (req.url?.startsWith("/api/finish/") && req.method === "POST") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const what = req.url.slice("/api/finish/".length);
      const out = what === "xlink" ? saveXLink(body) : what.startsWith("reveal/") ? reveal(what.slice(7)) : { ok: false };
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify(out));
    }
    if (req.url === "/demo") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(demoPage());
    }
    if (req.url === "/logo.svg") {
      res.writeHead(200, { "content-type": "image/svg+xml" });
      return res.end(readFileSync(join(import.meta.dirname, "../public/logo.svg")));
    }
    if (req.url?.startsWith("/api/demo/")) {
      const what = req.url.slice("/api/demo/".length);
      const run = what === "recent" ? recent() : req.method !== "POST" ? Promise.resolve({ error: "POST only" })
        : what === "bot" ? sceneBot() : what === "verified" ? scenePaid("VERIFIED", 1) : what === "second" ? scenePaid("SECOND", 3) : Promise.resolve({ error: "unknown" });
      const out = JSON.stringify(await run);
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(out);
    }
    if (req.url === "/outreach") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(outreachPage());
    }
    if (req.url === "/built") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(builtPage(PAYOUT));
    }
    if ((req.url === "/api/try-bot" || req.url === "/api/try-verified") && req.method === "POST") {
      const out = JSON.stringify(await (req.url === "/api/try-bot" ? tryBot() : tryVerified()));
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(out);
    }
    if (req.url === "/api/status") {
      const body = JSON.stringify(await status());
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(body);
    }
    if (req.url === "/api/make-payer" && req.method === "POST") {
      const env = readAgentsEnv();
      if (env.DEMO_PAYER_KEY_MAINNET) {
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify({ address: env.DEMO_PAYER_ADDRESS_MAINNET }));
      }
      const key = generatePrivateKey();
      const address = privateKeyToAccount(key).address;
      writeAgentValue(AGENTS_ENV, "DEMO_PAYER_KEY_MAINNET", key);
      writeAgentValue(AGENTS_ENV, "DEMO_PAYER_ADDRESS_MAINNET", address);
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ address }));
    }
    if (req.url === "/api/desk-id" && req.method === "POST") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { id, tx } = JSON.parse(body) as { id: string | null; tx: string };
      if (id) writeAgentValue(AGENTS_ENV, "DESK_AGENT_ID_MAINNET", id);
      writeAgentValue(AGENTS_ENV, "DESK_REGISTER_TX_MAINNET", tx);
      res.writeHead(204);
      return res.end();
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  } catch (e) {
    if (!res.headersSent) res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: (e as Error).message }));
  }
}).listen(8791, "127.0.0.1", () => console.log("Guide: http://localhost:8791 (open it in Chrome, where MetaMask is)"));
