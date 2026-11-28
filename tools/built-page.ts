// The "What you built" page at http://localhost:8791/built, plus two free live tries.
import { SelfAgent } from "@selfxyz/agent-sdk";
import { decodePaymentRequiredHeader } from "@x402/core/http";
import { readAgentsEnv } from "../agents/lib.js";
import { selfSignedFetch } from "../src/client/signed-fetch.js";

const DESK = "https://halifax-agent-desk.fly.dev";
const HOUSE = "15 Hummingbird Lane, Hammonds Plains";

/** Asks the live Desk as an anonymous bot (no signature). Free. */
export async function tryBot(): Promise<object> {
  const r = await fetch(`${DESK}/v1/house?address=${encodeURIComponent(HOUSE)}`);
  return { status: r.status, priceShown: !!r.headers.get("payment-required"), body: await r.json().catch(() => null) };
}

/** Asks the live Desk as the verified agent 235, without paying: the free match check, then the price quote. */
export async function tryVerified(): Promise<object> {
  const key = readAgentsEnv().AGENT_VERIFIED_KEY;
  if (!key) return { error: "No verified agent key on this Mac" };
  const f = selfSignedFetch(new SelfAgent({ privateKey: key, network: "mainnet" }));
  const m = await f(`${DESK}/v1/match?address=${encodeURIComponent(HOUSE)}`);
  const match = await m.json().catch(() => null);
  const p = await f(`${DESK}/v1/house?address=${encodeURIComponent(HOUSE)}`);
  const h = p.headers.get("payment-required");
  const price = h ? decodePaymentRequiredHeader(h).accepts.map((a) => ({ asset: a.asset, amount: a.amount, payTo: a.payTo, name: (a.extra as { name?: string })?.name })) : null;
  return { matchStatus: m.status, match, priceStatus: p.status, price };
}

const FLOW = `<svg viewBox="0 0 680 500" width="100%" role="img" aria-label="How one request flows through the Desk">
<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M2 1L8 5L2 9" fill="none" stroke="currentColor" stroke-width="1.5"/></marker></defs>
<g font-family="system-ui,sans-serif" text-anchor="middle">
${[
  [30, "box", "An AI agent asks about a house", "&quot;15 Hummingbird Lane&quot;"],
  [124, "chk", "Is a real person behind it?", "Self Agent ID, from a passport"],
  [218, "chk", "Under today's allowance?", "Shared by all that person's agents"],
  [312, "ok", "Pays 1 cent in USDC", "x402, settled by Celo"],
  [406, "ok", "Gets the answer", "Value, cap gap, tax before and after"],
].map(([y, c, t, s]) => `<rect class="${c}" x="160" y="${y}" width="300" height="58" rx="10"/><text class="t" x="310" y="${Number(y) + 24}">${t}</text><text class="s" x="310" y="${Number(y) + 44}">${s}</text>`).join("")}
${[88, 182, 276, 370].map((y) => `<line x1="310" y1="${y}" x2="310" y2="${y + 34}" class="ln" marker-end="url(#a)"/>`).join("")}
${[
  [124, "no", "No: refused", "403, no price"],
  [218, "no", "No: limited", "429, try tomorrow"],
  [312, "ok", "Your wallet", "Hackathon payout"],
].map(([y, c, t, s]) => `<line x1="460" y1="${Number(y) + 29}" x2="506" y2="${Number(y) + 29}" class="ln" marker-end="url(#a)"/><rect class="${c}" x="510" y="${y}" width="150" height="58" rx="10"/><text class="t" x="585" y="${Number(y) + 24}">${t}</text><text class="s" x="585" y="${Number(y) + 44}">${s}</text>`).join("")}
</g></svg>`;

export function builtPage(payout: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>What you built</title>
<style>
:root{--bg:#fbfaf7;--card:#fff;--text:#1b1f24;--muted:#5d6670;--line:#e3e1da;--accent:#1f4e79;--ok:#1d7a46;--no:#b3261e;--code:#f1efe9;
--box:#f1efe8;--boxs:#b4b2a9;--chk:#eeedfe;--chks:#7f77dd;--okf:#e1f5ee;--oks:#1d9e75;--nof:#faece7;--nos:#d85a30}
@media (prefers-color-scheme:dark){:root{--bg:#121417;--card:#1a1d21;--text:#e8e6e1;--muted:#9aa3ad;--line:#2c3036;--accent:#8cb8e6;--ok:#5cc08a;--no:#f08a80;--code:#20242a;
--box:#2c2c2a;--boxs:#888780;--chk:#26215c;--chks:#afa9ec;--okf:#04342c;--oks:#5dcaa5;--nof:#4a1b0c;--nos:#f0997b}}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 system-ui,sans-serif}main{max-width:760px;margin:0 auto;padding:32px 16px 64px}
h1{font-size:28px;margin:0 0 6px}h2{font-size:19px;margin:36px 0 10px}p{margin:0 0 10px}a{color:var(--accent)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:0 0 12px}
svg .box{fill:var(--box);stroke:var(--boxs)}svg .chk{fill:var(--chk);stroke:var(--chks)}svg .ok{fill:var(--okf);stroke:var(--oks)}svg .no{fill:var(--nof);stroke:var(--nos)}
svg rect{stroke-width:.8}svg .t{fill:var(--text);font-size:14px;font-weight:600}svg .s{fill:var(--muted);font-size:12px}svg .ln{stroke:var(--muted);stroke-width:1.2;color:var(--muted)}
button{font:inherit;font-size:15px;padding:9px 16px;border-radius:8px;border:0;background:var(--accent);color:#fff;cursor:pointer;margin:4px 8px 4px 0}button:disabled{opacity:.5}
pre{background:var(--code);border-radius:8px;padding:12px 14px;overflow-x:auto;font:13px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap;margin:8px 0 0}
.big{font-size:22px;font-weight:600}.ok{color:var(--ok)}.no{color:var(--no)}table{border-collapse:collapse;width:100%}td{padding:7px 0;border-bottom:1px solid var(--line);vertical-align:top}td:first-child{color:var(--muted);width:42%;padding-right:12px}
</style></head><body><main>
<h1>What you built: the Halifax Agent Desk</h1>
<p>A service on the internet that AI agents pay to ask about Halifax houses. It answers only agents with a verified real person behind them, charges 1¢ per answer, and sends the money to your wallet.</p>
<p><a href="${DESK}" target="_blank" rel="noopener">Open the live Desk →</a> &nbsp; <a href="/" >Back to the checklist</a></p>

<h2>How one request works</h2>
<div class="card">${FLOW}</div>

<h2>Try it yourself (free, nothing is paid)</h2>
<div class="card">
<button id="bot">Ask as an anonymous bot</button>
<button id="ver">Ask as your verified agent (235)</button>
<div id="out"><p style="color:var(--muted);margin:10px 0 0">Press a button: it asks the live Desk about 15 Hummingbird Lane, right now.</p></div>
</div>

<h2>What a paying agent gets back</h2>
<div class="card">
<p><b>15 Hummingbird Lane, Hammonds Plains</b></p>
<table>
<tr><td>Assessed (market) value</td><td>$694,300</td></tr>
<tr><td>Taxable (capped) value</td><td>$267,200 <span class="ok">(capped: gap $427,100)</span></td></tr>
<tr><td>Municipal tax now</td><td>about $2,578 to $2,979 a year</td></tr>
<tr><td>Tax after a non-family sale</td><td>about $6,700 to $7,741 a year</td></tr>
</table>
<p style="color:var(--muted);font-size:14px;margin-top:10px">That jump is the point: in Halifax, 3 in 4 property accounts are taxed below market, and the cap comes off the year after a sale.</p>
</div>

<h2>Your proof, on the blockchain</h2>
<div class="card"><table>
<tr><td>Your verified agent (Self Agent ID)</td><td><a href="https://agent-api.self.xyz/api/agent/info/42220/235" target="_blank" rel="noopener">235</a>, plus <a href="https://agent-api.self.xyz/api/agent/info/42220/236" target="_blank" rel="noopener">236</a></td></tr>
<tr><td>The Desk's identity (ERC-8004)</td><td><a href="https://8004scan.io/agents/celo/10165" target="_blank" rel="noopener">10165</a></td></tr>
<tr><td>The first real 1¢ payment</td><td><a href="https://celoscan.io/tx/0x4b94c6115c9bb5e4571f427481b2ced278a60790d822802b60743c21c1254c96" target="_blank" rel="noopener">see it on celoscan</a></td></tr>
<tr><td>Your payout wallet</td><td><a href="https://celoscan.io/address/${payout}" target="_blank" rel="noopener">${payout.slice(0, 6)}…${payout.slice(-4)}</a></td></tr>
<tr><td>The code</td><td><a href="https://github.com/maxbaker729/halifax-agent-desk" target="_blank" rel="noopener">github.com/maxbaker729/halifax-agent-desk</a></td></tr>
</table></div>
</main>
<script>
const out = document.getElementById("out");
async function run(path, label) {
  for (const b of document.querySelectorAll("button")) b.disabled = true;
  out.innerHTML = '<p style="margin:10px 0 0">Asking the live Desk…</p>';
  try {
    const r = await (await fetch(path, { method: "POST" })).json();
    out.innerHTML = label(r) + "<pre>" + JSON.stringify(r, null, 2).replace(/</g, "&lt;") + "</pre>";
  } catch (e) { out.innerHTML = "<p class=no>Couldn't reach the Desk: " + e.message + "</p>"; }
  for (const b of document.querySelectorAll("button")) b.disabled = false;
}
document.getElementById("bot").onclick = () => run("/api/try-bot", (r) =>
  '<p class="big ' + (r.status === 403 ? "no" : "") + '" style="margin:12px 0 4px">' + r.status + (r.status === 403 ? ": refused" : "") + '</p><p>' + (r.priceShown ? "A price was shown (unexpected)." : "No price shown: the bot never learns what an answer costs.") + "</p>");
document.getElementById("ver").onclick = () => run("/api/try-verified", (r) =>
  '<p class="big ok" style="margin:12px 0 4px">Verified: let in</p><p>Free check: ' + (r.match && r.match.matched ? "the house is on the roll." : "no match.") + " Then the Desk quotes the price: " + (r.price ? r.price.map(p => "1¢ in " + (p.name === "USDC" ? "USDC" : "USD₮")).join(" or ") : "none") + ". (We stop here, so nothing is paid.)</p>");
</script></body></html>`;
}
