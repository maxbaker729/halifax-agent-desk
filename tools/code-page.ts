// http://localhost:8791/code — a tour of the real source code, read live from the project
// folder: what each file does, the path of one request through the code, and the build history.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");

type FileInfo = { path: string; title: string; what: string };
type Group = { name: string; intro: string; files: FileInfo[] };

const GROUPS: Group[] = [
  {
    name: "1 · The data",
    intro: "Turns PVSC's 438 MB public spreadsheet into a small, fast database the Desk can search.",
    files: [
      { path: "scripts/build-data.ts", title: "Build the database", what: "Reads the PVSC files line by line (never loading the whole 438 MB at once), keeps only Halifax (HRM), and writes data/halifax.db: one row per property, its values for each year, an address index, and the tax rates." },
      { path: "src/csv.ts", title: "Read a CSV file", what: "A tiny reader for comma-separated files: splits each line into columns, handling quoted values." },
      { path: "src/db.ts", title: "Database layout", what: "Defines the tables (property, value, address_index, rate, meta) and opens the database read-only, so the server can never change it." },
      { path: "src/address.ts", title: "Understand addresses", what: "Turns whatever a person or agent types ('12 Example Avenue, Dartmouth, NS B2W 1A1', 'apt 3 - 12 example ave') into the same key PVSC's columns produce. It tries every sensible reading and keeps only exact matches, so it never guesses a house." },
    ],
  },
  {
    name: "2 · The answer",
    intro: "Given an address, find the house and compute the numbers.",
    files: [
      { path: "src/lookup.ts", title: "Look up a house", what: "Finds the account(s) at an address, then builds the answer: market value, taxed value, whether it's capped and the gap, the history, and the tax now vs after a sale. Unknown values come back empty with a reason, never invented." },
      { path: "src/tax.ts", title: "Estimate the tax", what: "Value × HRM's residential rate per $100. Halifax, Dartmouth and Bedford have one rate; other communities get a range, because PVSC doesn't say which county rate applies." },
    ],
  },
  {
    name: "3 · The gates (the heart of the entry)",
    intro: "Who gets served, how much, and what's recorded. This is what the Self track judges.",
    files: [
      { path: "src/gate/identity.ts", title: "Identity check (Self Agent ID)", what: "Reads the agent's signature headers and the exact request, asks Self's verifier (signature + the registry on Celo) whether a real, verified person is behind it. No: 403 and no price. Chain unreachable: 503, never a wrong answer. Yes: remembers the agent and the person's nullifier." },
      { path: "src/gate/limit.ts", title: "One allowance per person", what: "Counts answers per person (nullifier) per day, shared by all of that person's agents. Only real answers (200) count; a price quote or a miss doesn't." },
      { path: "src/log.ts", title: "The public decision log", what: "Appends one line per decision (served / refused / limited / not found) to a file, field by field, so an address can never leak into it. The live list on the website reads this." },
    ],
  },
  {
    name: "4 · Payment and the server",
    intro: "The one-cent price, and the web server that puts all the pieces in order.",
    files: [
      { path: "src/payment.ts", title: "The price (x402)", what: "Declares the price: 10000 base units = US$0.01, in USD₮ or USDC on Celo, paid to your payout wallet. Connects to Celo's facilitator with your x402 key." },
      { path: "src/app.ts", title: "The server's routes", what: "Wires everything in order for /v1/house: log → identity → limit → payment → lookup. A miss answers 404, which makes x402 cancel the payment. Also serves /v1/match (free check), /api/recent, /health, llms.txt, openapi.json and the ERC-8004 file." },
      { path: "src/server.ts", title: "Start the server", what: "Reads the settings, creates Self's verifier and the facilitator connection, and starts listening on port 8787." },
      { path: "src/config.ts", title: "Settings", what: "Reads settings from the environment (never from the code): network, x402 key, payout address, daily limit, public address, tag. Refuses to start if something required is missing, naming what." },
      { path: "src/registration.ts", title: "ERC-8004 registration", what: "Builds the Desk's public registration file and the register() transaction, with your attribution tag appended, that you approved in MetaMask." },
    ],
  },
  {
    name: "5 · The agents (the buyers)",
    intro: "The demo side: how an agent signs and pays. These are plain programs, not AI; an AI agent would run this same code when it decides to call the Desk.",
    files: [
      { path: "src/client/signed-fetch.ts", title: "Sign every request with Self", what: "The one piece that had to be invented: Self's own fetch couldn't sit inside x402's paying fetch, so this signs the exact request x402 builds and keeps its payment header." },
      { path: "agents/lib.ts", title: "Agent helpers", what: "Builds the paying fetch (Self signature + x402 payment, max 5¢ a call, prefers USDC), reads keys from .env.agents, and refuses mainnet unless asked explicitly." },
      { path: "agents/verified.ts", title: "The verified buyer (agent 235)", what: "Asks about an address, pays 1¢, prints the answer and the transaction link." },
      { path: "agents/bot.ts", title: "The anonymous bot", what: "The same request with no signature: gets 403." },
      { path: "agents/register-self.ts", title: "Register an agent with Self", what: "Asks Self for a registration, shows the QR code you scanned, waits, and saves the agent's key on your Mac." },
    ],
  },
  {
    name: "6 · Proof it works (tests) and shipping",
    intro: "Automatic checks that run in a second, and the files that put the Desk on Fly.io.",
    files: [
      { path: "tests/app.test.ts", title: "End-to-end tests", what: "Runs the whole server in memory with a real Self signer and a real x402 client (only the blockchain and facilitator faked): unsigned → 403, verified → 402 → paid 200, a miss is never charged, the limit is shared." },
      { path: "Dockerfile", title: "The server's package", what: "Instructions to build the box that runs on Fly.io: Node 24, the code, and the Halifax database." },
      { path: "fly.toml", title: "Fly.io settings", what: "Toronto region, always on, 512 MB, the disk for the log, mainnet, the daily limit, your public IDs." },
    ],
  },
];

/** Where one request goes, step by step: [step, file, a text to find in that file]. */
const PATH: [string, string, string][] = [
  ["The request arrives at /v1/house; the checks run in this order", "src/app.ts", 'app.use("/v1/house"'],
  ["Identity: read the signature headers", "src/gate/identity.ts", 'c.req.header("x-self-agent-signature")'],
  ["Identity: the actual Self check (the line in the submission)", "src/gate/identity.ts", "THE IDENTITY CHECK"],
  ["Not verified → 403", "src/gate/identity.ts", "if (!result.valid)"],
  ["Per-person limit → 429", "src/gate/limit.ts", "Daily limit reached"],
  ["The price: US$0.01", "src/payment.ts", 'export const PRICE'],
  ["Look up the house; 404 cancels payment", "src/app.ts", "answer.matches.length ? 200 : 404"],
  ["Find the account at the address", "src/lookup.ts", "export function lookupHouse"],
  ["Compute the tax", "src/tax.ts", "export function estimateTax"],
  ["Record the decision for the live list", "src/app.ts", "logDecision(logPath"],
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const anchor = (p: string) => "f-" + p.replace(/[^a-z0-9]/gi, "-");

function lineOf(path: string, needle: string): number | null {
  const full = join(ROOT, path);
  if (!existsSync(full)) return null;
  const i = readFileSync(full, "utf8").split("\n").findIndex((l) => l.includes(needle));
  return i >= 0 ? i + 1 : null;
}

function history(): { hash: string; when: string; msg: string }[] {
  try {
    return execFileSync("git", ["log", "--reverse", "--date=format:%b %d, %H:%M", "--format=%h|%ad|%s"], { cwd: ROOT, encoding: "utf8" })
      .trim().split("\n").map((l) => { const [hash, when, ...m] = l.split("|"); return { hash, when, msg: m.join("|") }; });
  } catch { return []; }
}

function lang(path: string): string {
  return path.endsWith(".ts") ? "typescript" : path.endsWith(".toml") ? "ini" : path === "Dockerfile" ? "dockerfile" : "plaintext";
}

export function codePage(): string {
  const files = GROUPS.flatMap((g) => g.files);
  const counts = files.map((f) => existsSync(join(ROOT, f.path)) ? readFileSync(join(ROOT, f.path), "utf8").split("\n").length : 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const commits = history();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Code tour: Halifax Agent Desk</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css">
<style>
:root{--bg:#fff;--soft:#f7f5f0;--text:#4f5357;--ink:#002349;--gold:#c29b40;--line:#e6e2d8}
*{box-sizing:border-box}body{margin:0;background:var(--soft);color:var(--text);font:15px/1.65 Montserrat,Arial,sans-serif}
.wrap{display:grid;grid-template-columns:270px 1fr;min-height:100vh}
aside{background:var(--bg);border-right:1px solid var(--line);padding:22px 16px;position:sticky;top:0;height:100vh;overflow:auto}
aside b{display:block;color:var(--ink);font-size:12px;letter-spacing:1px;text-transform:uppercase;margin:16px 0 6px}aside a{display:block;font-size:13px;color:var(--text);text-decoration:none;padding:3px 0}aside a:hover{color:var(--ink)}
main{padding:30px 34px 80px;min-width:0}h1{font:400 34px/1.2 "Playfair Display",serif;color:var(--ink);margin:0 0 8px}
h2{font:400 26px/1.2 "Playfair Display",serif;color:var(--ink);margin:44px 0 6px}h3{font:600 16px/1.4 Montserrat,sans-serif;color:var(--ink);margin:0}
.k{font-size:11px;font-weight:500;letter-spacing:3px;text-transform:uppercase;color:var(--gold);margin:0 0 8px}
.card{background:var(--bg);border:1px solid var(--line);padding:18px 20px;margin:14px 0}
.file{background:var(--bg);border:1px solid var(--line);margin:16px 0}.fh{padding:14px 18px;border-bottom:1px solid var(--line)}.fh code{color:var(--gold);font-size:13px}.fh p{margin:6px 0 0;font-size:14px}
details summary{cursor:pointer;padding:10px 18px;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:var(--ink)}
pre{margin:0;max-height:620px;overflow:auto;font:12.5px/1.55 ui-monospace,Menlo,monospace;background:#fbfbf9}
.code{display:table;width:100%}.ln{display:table-row}.ln:target{background:#fff3c4}.n{display:table-cell;width:1%;padding:0 12px;text-align:right;color:#b0ada4;user-select:none;border-right:1px solid var(--line)}.c{display:table-cell;padding:0 14px;white-space:pre}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;padding:8px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--ink)}
a{color:var(--ink)}ol li{margin:0 0 6px}
@media(max-width:820px){.wrap{grid-template-columns:1fr}aside{position:static;height:auto}}
</style></head><body><div class="wrap">
<aside><b>Start</b><a href="#overview">Overview</a><a href="#path">One request through the code</a><a href="#workflow">How it was built</a><a href="#history">Build history</a><a href="#run">Run it yourself</a>
${GROUPS.map((g) => `<b>${esc(g.name)}</b>${g.files.map((f) => `<a href="#${anchor(f.path)}">${esc(f.title)}</a>`).join("")}`).join("")}<b>&nbsp;</b><a href="/">← Back</a></aside>
<main>
<p class="k">Code tour</p><h1>The code behind the Halifax Agent Desk</h1>
<p>Everything below is read live from <code>~/Documents/halifax-agent-desk</code>, the same code that's on GitHub and running on Fly.io. ${files.length} key files, ${total.toLocaleString()} lines. Open any file to read it; line numbers link.</p>

<h2 id="overview">Overview</h2>
<div class="card"><p style="margin-top:0">The project is written in <b>TypeScript</b> (JavaScript with types), runs on <b>Node.js</b>, and uses a small web framework called <b>Hono</b>. The sponsors' code libraries do the hard cryptography: <b>@selfxyz/agent-sdk</b> (Self identity), <b>@x402/*</b> (payments), <b>viem</b> (talking to the blockchain). The database is <b>SQLite</b>, a single file.</p>
<table><tr><th>Part</th><th>Folder</th><th>Job</th></tr>${GROUPS.map((g) => `<tr><td>${esc(g.name.replace(/^\d · /, ""))}</td><td><code>${esc([...new Set(g.files.map((f) => f.path.split("/").slice(0, -1).join("/") || "(top)"))].join(", "))}</code></td><td>${esc(g.intro)}</td></tr>`).join("")}</table></div>

<h2 id="path">One request through the code</h2>
<p>What runs, in order, when an agent asks about a house. Click a step to jump to that exact line.</p>
<div class="card"><ol>${PATH.map(([step, f, needle]) => { const n = lineOf(f, needle); return `<li>${esc(step)}: <a href="#${anchor(f)}-L${n}" onclick="openFile('${anchor(f)}')"><code>${esc(f)}${n ? ":" + n : ""}</code></a></li>`; }).join("")}</ol></div>

<h2 id="workflow">How it was built (the workflow)</h2>
<div class="card"><ol>
<li><b>Design</b> (docs/superpowers/specs): what to build and why, approved by you before any code.</li>
<li><b>Plan</b> (docs/superpowers/plans): 13 tasks, each with the exact tests that prove it.</li>
<li><b>Test first, then code:</b> for each task, write a test that fails, write the code, watch it pass. ${"`npm test`"} runs all 90+ tests in about a second.</li>
<li><b>Check on real data:</b> e.g. the database must reproduce PVSC's 172,718 accounts and 130,411 capped.</li>
<li><b>Test network first:</b> everything ran with fake money on Celo Sepolia before mainnet.</li>
<li><b>Commit and push</b> every step to GitHub (the history below), so judges can see the work grew during the hackathon.</li>
<li><b>Deploy</b> to Fly.io with <code>fly deploy</code>; check <code>/health</code> and a live request.</li>
<li><b>Mainnet:</b> your approvals in MetaMask (registration), your Self scans, the first real payment.</li>
</ol></div>

<h2 id="history">Build history (${commits.length} commits)</h2>
<div class="card" style="max-height:520px;overflow:auto"><table><tr><th>When</th><th>Change</th><th>Commit</th></tr>${commits.map((c) => `<tr><td style="white-space:nowrap">${esc(c.when)}</td><td>${esc(c.msg)}</td><td><a href="https://github.com/maxbaker729/halifax-agent-desk/commit/${c.hash}" target="_blank" rel="noopener"><code>${c.hash}</code></a></td></tr>`).join("")}</table></div>

<h2 id="run">Run it yourself</h2>
<div class="card"><p style="margin-top:0">In the Terminal app:</p>
<pre style="padding:12px;max-height:none">cd ~/Documents/halifax-agent-desk
npm test            # run every test (~1 second)
npm run findings    # recompute the 88% / 58% / $2,500 numbers
npm run demo:bot -- --url https://halifax-agent-desk.fly.dev   # see the 403 yourself</pre></div>

${GROUPS.map((g) => `<h2>${esc(g.name)}</h2><p>${esc(g.intro)}</p>${g.files.map((f) => {
    const full = join(ROOT, f.path);
    const src = existsSync(full) ? readFileSync(full, "utf8") : "(file not found)";
    const lines = src.replace(/\n$/, "").split("\n");
    const id = anchor(f.path);
    return `<div class="file" id="${id}"><div class="fh"><h3>${esc(f.title)}</h3><code>${esc(f.path)} · ${lines.length} lines</code> · <a href="https://github.com/maxbaker729/halifax-agent-desk/blob/main/${f.path}" target="_blank" rel="noopener">on GitHub</a><p>${esc(f.what)}</p></div>
<details id="d-${id}"><summary>Show the code</summary><pre><div class="code">${lines.map((l, i) => `<div class="ln" id="${id}-L${i + 1}"><span class="n">${i + 1}</span><span class="c lang-${lang(f.path)}">${esc(l) || " "}</span></div>`).join("")}</div></pre></details></div>`;
  }).join("")}`).join("")}
</main></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>
<script>
function openFile(id){const d=document.getElementById("d-"+id);if(d)d.open=true}
if(location.hash){const m=location.hash.match(/^#(f-.+?)-L\\d+$/);if(m){openFile(m[1]);setTimeout(()=>document.querySelector(location.hash)?.scrollIntoView({block:"center"}),50)}}
window.addEventListener("hashchange",()=>{const el=document.querySelector(location.hash);if(el&&el.classList.contains("ln"))el.scrollIntoView({block:"center"})});
document.querySelectorAll("details").forEach(d=>d.addEventListener("toggle",()=>{if(d.open&&!d.dataset.hl&&window.hljs){d.querySelectorAll(".c").forEach(c=>{const lang=[...c.classList].find(x=>x.startsWith("lang-")).slice(5);if(lang!=="plaintext"){try{c.innerHTML=hljs.highlight(c.textContent,{language:lang,ignoreIllegals:true}).value}catch{}}});d.dataset.hl=1}}));
</script></body></html>`;
}
