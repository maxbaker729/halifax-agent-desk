// The last steps at http://localhost:8791/finish: the X post and the loops.house submission.
// Max posts and submits himself; this page only prepares text and opens the right pages.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const DESK = "https://halifax-agent-desk.fly.dev";
const REPO = "https://github.com/maxbaker729/halifax-agent-desk";
const VIDEO = "https://youtu.be/8OHUIdEHgNg";
const LINKS_FILE = join(ROOT, "private", "finish-links.json");

const X_POST = `Built for @Celo Agents Open for Business: the Halifax Agent Desk.

AI agents pay 1¢ over x402 to learn what a Halifax house is taxed on, now and after a sale. Only agents with a verified human behind them (@selfxyz Agent ID) get served. Bots get a 403.

github.com/maxbaker729/halifax-agent-desk`;

const TAGLINE = "Halifax property answers for AI agents with a verified human behind them. 1¢ per answer over x402 on Celo; Self Agent ID decides who's served, and anonymous bots never see a price.";

function description(xLink: string | undefined): string {
  return `In Nova Scotia, three out of four Halifax property accounts are taxed on a capped value below market, and the cap comes off the year after a non-family sale. Buyers who budget from the seller's tax bill budget too low: in Halifax, Dartmouth and Bedford the typical jump is about $2,500 a year.

The Halifax Agent Desk sells that answer to AI agents: for any civic address in the Halifax Regional Municipality, the assessed (market) value, the taxable (capped) value, the gap, the history since 2022, and an approximate municipal tax now and after a sale. Built from PVSC's public open data (172,718 accounts).

Identity decides what the Desk does:
1. An unsigned or unverified agent gets 403 and never sees a price.
2. A Self-verified agent is quoted US$0.01 (USD₮ or USDC), pays over x402 through Celo's facilitator, and gets the answer.
3. One person's agents share one daily allowance, keyed by the Self nullifier, so a second agent of the same person can't double it (429).
4. A miss (no account at that address) is never charged.

Live: ${DESK}
Demo video: ${VIDEO}${xLink ? `\nX post: ${xLink}` : ""}
Code: ${REPO}
Identity check: ${REPO}/blob/main/src/gate/identity.ts#L37
Self Agent ID (verified buyer, mainnet): 235, plus 236 (same person, shared limit)
ERC-8004 (the Desk, mainnet): 10165
x402 settlement (mainnet): https://celoscan.io/tx/0x4b94c6115c9bb5e4571f427481b2ced278a60790d822802b60743c21c1254c96
Starter kit for other teams' agents: ${REPO}/tree/main/agents

Contains information licensed under the Open Data & Information Government Licence – PVSC & Participating Municipalities. Not affiliated with PVSC.`;
}

function links(): { x?: string } {
  try { return existsSync(LINKS_FILE) ? JSON.parse(readFileSync(LINKS_FILE, "utf8")) : {}; } catch { return {}; }
}

/** Saves the X post link Max pastes (only an x.com status URL is accepted). */
export function saveXLink(url: string): { ok: boolean; error?: string } {
  if (!/^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]+\/status\/\d+/.test(url.trim())) return { ok: false, error: "That doesn't look like an X post link (https://x.com/…/status/…)." };
  writeFileSync(LINKS_FILE, JSON.stringify({ ...links(), x: url.trim().split("?")[0] }));
  return { ok: true };
}

/** Opens Finder on the logo file, or Photos for the video, so Max can drag them in. */
export function reveal(what: string): { ok: boolean } {
  if (what === "logo") execFileSync("open", ["-R", join(ROOT, "docs", "brand", "logo.png")]);
  if (what === "photos") execFileSync("open", ["-a", "Photos"]);
  return { ok: true };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function field(id: string, label: string, value: string, rows = 2): string {
  return `<div class="field"><div class="fl"><b>${label}</b><button class="ghost" data-copy="${id}">Copy</button></div><textarea id="${id}" rows="${rows}">${esc(value)}</textarea></div>`;
}

export function finishPage(): string {
  const x = links().x;
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(X_POST)}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Finish: post and submit</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400&display=swap" rel="stylesheet">
<style>
:root{--bg:#fff;--soft:#f7f5f0;--text:#5b5b5b;--ink:#002349;--gold:#c29b40;--line:#e6e2d8;--ok:#2e7d4f;--no:#a8322a}
*{box-sizing:border-box}body{margin:0;background:var(--soft);color:var(--text);font:15px/1.6 Montserrat,Arial,sans-serif}
main{max-width:780px;margin:0 auto;padding:34px 16px 70px}h1{font:400 34px/1.2 "Playfair Display",serif;color:var(--ink);margin:0 0 6px}
h2{font:400 24px/1.25 "Playfair Display",serif;color:var(--ink);margin:0 0 6px}.k{font-size:11px;font-weight:500;letter-spacing:3px;text-transform:uppercase;color:var(--gold);margin:0 0 8px}
.card{background:var(--bg);border:1px solid var(--line);padding:22px 24px;margin:20px 0}.card.done{border-color:var(--ok)}
ol.steps{margin:10px 0 0;padding-left:20px}ol.steps li{margin:0 0 10px}
button,.btn{font:500 12px/1 Montserrat,sans-serif;letter-spacing:1.5px;text-transform:uppercase;padding:12px 16px;border:1px solid var(--ink);background:var(--ink);color:#fff;cursor:pointer;text-decoration:none;display:inline-block}
button.ghost{background:transparent;color:var(--ink);padding:6px 10px;font-size:11px}
.field{margin:14px 0}.fl{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}.fl b{color:var(--ink);font-size:14px}
textarea,input{width:100%;padding:10px 12px;border:1px solid var(--line);background:var(--soft);color:var(--ink);font:14px/1.5 Montserrat,sans-serif;resize:vertical}
.msg{font-size:13px;margin-top:6px}.ok{color:var(--ok)}.no{color:var(--no)}a{color:var(--ink)}
</style></head><body><main>
<p class="k">Last two steps</p><h1>Post and submit</h1>
<p>Do them in order. You post and submit yourself; this page just has everything ready. <a href="/">Back to the checklist</a></p>

<div class="card${x ? " done" : ""}" id="xcard"><p class="k">Step 1</p><h2>The X post (with the video)</h2>
<ol class="steps">
<li><button data-reveal="photos">Open Photos</button> → find the screen recording → <b>drag it onto your Desktop</b>.</li>
<li><a class="btn" href="${intent}" target="_blank" rel="noopener">Open X with the post written</a> → the text is already in the box.</li>
<li>Click the <b>picture icon</b> under the text → choose the <b>video on your Desktop</b> → wait for the upload → click <b>Post</b>.<br><span style="font-size:13px">If X won't take the video, add this line to the post instead: <code>${VIDEO}</code></span></li>
<li>Open your post, copy its address from the top of the browser, and paste it here:
<input id="xlink" placeholder="https://x.com/you/status/…" value="${x ? esc(x) : ""}"><div style="margin-top:8px"><button id="savex">Save the link</button></div><div class="msg" id="xmsg">${x ? '<span class="ok">Saved ✓ It\'s added to the description below.</span>' : ""}</div></li>
</ol></div>

<div class="card"><p class="k">Step 2</p><h2>Submit on loops.house</h2>
<ol class="steps">
<li><a class="btn" href="https://www.loops.house/agents-open-for-business/playground/submit" target="_blank" rel="noopener">Open the Submit page</a> (you're already signed in).</li>
<li><b>Logo:</b> <button data-reveal="logo">Show the logo file</button> → drag <code>logo.png</code> onto <b>ADD LOGO</b>.</li>
<li>For each box below: <b>Copy</b> → paste into the same-named box on loops.house.</li>
<li>Click <b>Next</b>. For any link boxes on the next steps, use the links at the bottom. On <b>Team</b>, it's just you. On <b>Review</b>, read it once, then <b>Submit</b>. Deadline: Mon 7 Dec, 5 am Halifax.</li>
</ol>
${field("name", "Project name", "Halifax Agent Desk", 1)}
${field("tagline", "Tagline", TAGLINE, 3)}
${field("desc", "Description", description(x), 16)}
<p class="k" style="margin-top:22px">Links, if the next steps ask</p>
${field("l-repo", "Repository (GitHub)", REPO, 1)}
${field("l-demo", "Demo / live URL", DESK, 1)}
${field("l-video", "Video", VIDEO, 1)}
${x ? field("l-x", "X post", x, 1) : ""}
${field("l-wallet", "Agent wallet", "0x8f2817786c681A3a7FCf7d8bA68Ba7b502E48F98", 1)}
${field("l-self", "Self Agent ID", "235", 1)}
${field("l-8004", "ERC-8004 agent ID", "10165", 1)}
${field("l-tx", "x402 transaction", "0x4b94c6115c9bb5e4571f427481b2ced278a60790d822802b60743c21c1254c96", 1)}
${field("l-line", "Identity check (file and line)", `${REPO}/blob/main/src/gate/identity.ts#L37`, 1)}
</div>
</main>
<script>
for (const b of document.querySelectorAll("[data-copy]")) b.addEventListener("click", async () => {
  await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).value);
  const t = b.textContent; b.textContent = "Copied ✓"; setTimeout(() => (b.textContent = t), 1400);
});
for (const b of document.querySelectorAll("[data-reveal]")) b.addEventListener("click", () => fetch("/api/finish/reveal/" + b.dataset.reveal, { method: "POST" }));
document.getElementById("savex").addEventListener("click", async () => {
  const r = await (await fetch("/api/finish/xlink", { method: "POST", body: document.getElementById("xlink").value })).json();
  const m = document.getElementById("xmsg");
  if (r.ok) { m.innerHTML = '<span class="ok">Saved ✓ Reloading with the link added…</span>'; setTimeout(() => location.reload(), 700); }
  else m.innerHTML = '<span class="no">' + r.error + "</span>";
});
</script></body></html>`;
}
