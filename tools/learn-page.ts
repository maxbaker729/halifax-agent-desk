// http://localhost:8791/learn — a study page: what Max built, every piece in plain words,
// one request step by step, who did what, the hackathon world, and a short quiz.

const TERMS: [string, string, string][] = [
  ["AI agent", "A program that does tasks for a person, usually powered by an AI like ChatGPT or Claude. It can call websites and services by itself.", "A personal assistant who runs errands for you."],
  ["API", "A website made for programs instead of people. You send it a web address with a question; it sends back plain data, not a page.", "A shop's back door for delivery trucks, next to the front door for customers."],
  ["The Desk (your API)", "Your service at halifax-agent-desk.fly.dev. An agent sends a Halifax address and gets back market value, capped value, and tax now vs after a sale.", "A vending machine for software, with an ID check at the slot."],
  ["Blockchain (Celo)", "A public record book that thousands of computers keep identical copies of. Anyone can check what's written; nobody can secretly change it. Celo is one such blockchain, built for cheap payments.", "A town ledger posted in the square that everyone can read."],
  ["Mainnet vs testnet", "Mainnet is the real Celo, with real money. Testnet (Celo Sepolia) is a practice copy with fake money, for testing.", "A real match vs a scrimmage."],
  ["Wallet & address", "A wallet is a pair of keys: a public address (like 0x8f28…8F98) anyone can send money to, and a private key that only you hold and that signs for you. MetaMask stores yours.", "Your address is your mailbox number; your private key is the only key to open it."],
  ["Stablecoin (USDC, USD₮)", "A digital dollar on a blockchain: 1 USDC is meant to stay worth US$1. Your Desk is paid in these.", "Casino chips that are always worth exactly one dollar."],
  ["CELO & gas", "CELO is Celo's own coin. Every transaction pays a tiny fee in it, called gas (a fraction of a cent). You needed a few cents of CELO to register the Desk.", "The stamp on an envelope."],
  ["Self Agent ID", "Proof that one real, unique human stands behind an agent, without saying who. You scanned your passport once in the Self app; Self wrote a record on Celo linking your agents (235, 236) to 'a verified person'.", "A bouncer who checks that you're a real adult but doesn't write down your name."],
  ["Signature", "Your agent stamps each request with its secret key. The Desk checks the stamp and looks up the Self record. No stamp, or a fake one: refused (403).", "A wax seal on a letter that only your ring can make."],
  ["Nullifier", "A code Self gives each verified person that's the same for all their agents but reveals nothing about them. The Desk uses it to share one daily limit across one person's agents.", "A wristband number at a festival: same band, however many friends you send in."],
  ["x402", "A way to charge per request on the web. The Desk answers '402 Payment Required' with a price; the agent signs a 1¢ payment and asks again.", "A parking meter that asks for a coin before the gate opens."],
  ["Facilitator", "Celo's payment service. It takes the agent's signed 1¢ and actually moves it on the blockchain, paying the gas for it.", "The card terminal that turns your tap into a real bank transfer."],
  ["ERC-8004", "A public phone book of agents and services on the blockchain. Your Desk's entry is #10165: 'Halifax Agent Desk lives at this address and accepts x402'.", "A business listing in the Yellow Pages."],
  ["Attribution tag", "A short code (celo_c50b371fcb62) added to your transactions so the hackathon can count your activity.", "A referral code on an order."],
  ["Hosting (Fly.io)", "A rented computer on the internet that runs your Desk 24/7 so anyone can reach it.", "Renting a storefront instead of selling from your bedroom."],
  ["GitHub", "Where your code is stored publicly, so judges can read exactly how it works.", "Showing the recipe, not just the cake."],
];

const STEPS: [string, string][] = [
  ["A buyer asks their AI assistant", "\"I'm thinking of offering on 15 Hummingbird Lane. What will the taxes really be?\" The assistant (an AI agent) decides to ask your Desk."],
  ["The agent sends a signed request", "It calls halifax-agent-desk.fly.dev/v1/house?address=15 Hummingbird Lane… and stamps the request with its Self key."],
  ["The Desk checks identity", "It verifies the stamp and asks Celo: is this agent backed by a real person (Self)? A bot with no stamp gets 403, refused, and never sees a price."],
  ["The Desk checks the person's allowance", "Using the nullifier, it checks this person hasn't used up today's answers, across all their agents. Over the limit: 429."],
  ["The Desk names its price", "It answers 402 Payment Required: one cent, in USDC or USD₮, to your payout wallet 0x8f28…8F98."],
  ["The agent pays", "Its wallet signs a 1¢ payment and resends the request with the payment attached."],
  ["The Desk looks up the house", "From PVSC's public data: market $694,300, taxed on $267,200. If there's no such address: 404, and the payment is cancelled."],
  ["Celo's facilitator settles", "Only after a successful answer, the facilitator moves the 1¢ on Celo. The transaction is public on celoscan."],
  ["The agent gets the answer", "Tax now about $2,800 a year, after a sale about $7,200. It tells the buyer. The decision shows on your live list: ✓ served."],
];

const QUIZ: { q: string; a: string[]; right: number; why: string }[] = [
  { q: "An anonymous bot asks the Desk about a house. What happens?", a: ["It pays 1¢ and gets the answer", "It's refused (403) and never sees a price", "It gets the answer free"], right: 1, why: "Identity is checked first. Without a Self signature, the Desk refuses before showing any price." },
  { q: "What does 'mainnet' mean?", a: ["The practice network with fake money", "The real Celo network with real money", "Your MetaMask account"], right: 1, why: "Testnet is practice; mainnet is real. The hackathon only counts mainnet." },
  { q: "Why did you need a little CELO?", a: ["To pay the gas fee for registering the Desk", "To pay for each answer", "To log in to loops.house"], right: 0, why: "Every blockchain transaction pays a tiny gas fee in CELO. Answers are paid in USDC/USD₮." },
  { q: "Your two agents (235 and 236) share one daily limit. How does the Desk know they're the same person?", a: ["Same wallet", "Same nullifier from Self", "Same IP address"], right: 1, why: "Self gives each verified person one nullifier, the same for all their agents, without revealing who they are." },
  { q: "Why does a 'real outside user' matter so much for your score?", a: ["It doesn't", "Judges score real use; your own agents paying your own Desk counts as zero", "It makes the website faster"], right: 1, why: "Self-trading scores zero. Another team's agent paying you proves someone actually wants it." },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function learnPage(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Learn: what you built</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400&display=swap" rel="stylesheet">
<style>
:root{--bg:#fff;--soft:#f7f5f0;--text:#4f5357;--ink:#002349;--gold:#c29b40;--line:#e6e2d8;--ok:#2e7d4f;--no:#a8322a}
*{box-sizing:border-box}body{margin:0;background:var(--soft);color:var(--text);font:16px/1.7 Montserrat,Arial,sans-serif}
main{max-width:860px;margin:0 auto;padding:36px 18px 80px}h1{font:400 38px/1.15 "Playfair Display",serif;color:var(--ink);margin:0 0 10px}
h2{font:400 28px/1.2 "Playfair Display",serif;color:var(--ink);margin:48px 0 8px}.k{font-size:11px;font-weight:500;letter-spacing:3px;text-transform:uppercase;color:var(--gold);margin:0 0 8px}
nav{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 0}nav a{font-size:12px;letter-spacing:1px;text-transform:uppercase;color:var(--ink);border:1px solid var(--line);background:var(--bg);padding:7px 11px;text-decoration:none}
.card{background:var(--bg);border:1px solid var(--line);padding:20px 22px;margin:14px 0}
.terms{display:grid;grid-template-columns:1fr 1fr;gap:12px}.term{background:var(--bg);border:1px solid var(--line);padding:14px 16px}
.term b{color:var(--ink);font-size:15px}.term p{margin:6px 0 0;font-size:14px}.term .like{color:var(--gold);font-size:13px;font-style:italic}
.stepper{background:var(--bg);border:1px solid var(--line);padding:22px}.dots{display:flex;gap:6px;margin-bottom:14px}.dots span{width:26px;height:4px;background:var(--line)}.dots span.on{background:var(--ink)}
.stepper h3{font:400 22px/1.3 "Playfair Display",serif;color:var(--ink);margin:0 0 8px}.btns{display:flex;gap:10px;margin-top:16px}
button{font:500 12px/1 Montserrat,sans-serif;letter-spacing:1.5px;text-transform:uppercase;padding:12px 16px;border:1px solid var(--ink);background:var(--ink);color:#fff;cursor:pointer}button.ghost{background:transparent;color:var(--ink)}button:disabled{opacity:.4;cursor:default}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;padding:9px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--ink);font-weight:600}
.q{background:var(--bg);border:1px solid var(--line);padding:16px 18px;margin:12px 0}.q b{color:var(--ink)}.q label{display:block;margin:6px 0;cursor:pointer}
.res{font-size:14px;margin-top:8px}.ok{color:var(--ok)}.no{color:var(--no)}a{color:var(--ink)}
@media(max-width:700px){.terms{grid-template-columns:1fr}h1{font-size:30px}}
</style></head><body><main>
<p class="k">Study page</p><h1>What you built, and how it works</h1>
<p>Take it section by section. Every technical word is explained once, in plain words, with an everyday comparison.</p>
<nav><a href="#what">1 · What you built</a><a href="#pieces">2 · The pieces</a><a href="#flow">3 · One request</a><a href="#who">4 · Who did what</a><a href="#hackathons">5 · Hackathons</a><a href="#quiz">6 · Quiz</a><a href="/">Back</a></nav>

<h2 id="what">1 · What you built</h2>
<div class="card"><p style="margin:0"><b style="color:var(--ink)">The Halifax Agent Desk</b> is a service on the internet that <b>AI agents</b> (software assistants) can ask about any house in Halifax. It answers with the house's market value, the lower "capped" value it's actually taxed on, and the tax now vs after a sale, because in Nova Scotia the cap comes off when a house sells, and buyers get surprised by a tax jump (typically about $2,500 a year).</p>
<p>Two rules make it special: it <b>only serves agents with a verified real person behind them</b> (using Self, from your passport), and <b>each answer costs one cent</b>, paid automatically in digital dollars on the Celo blockchain (using x402). Anonymous bots are refused. That combination, identity deciding who gets served and paid, is exactly what the Self track asked for.</p>
<p style="margin-bottom:0"><b style="color:var(--ink)">In one sentence for an interview:</b> "I built a paid data service for AI agents where only agents backed by a verified human can buy answers, with one-cent payments settled on the Celo blockchain."</p></div>

<h2 id="pieces">2 · The pieces, in plain words</h2>
<div class="terms">${TERMS.map(([t, d, l]) => `<div class="term"><b>${esc(t)}</b><p>${esc(d)}</p><p class="like">Like: ${esc(l)}</p></div>`).join("")}</div>

<h2 id="flow">3 · One request, step by step</h2>
<p>Click through what happens when a buyer's AI assistant asks your Desk about a house. It all takes about two seconds.</p>
<div class="stepper"><div class="dots" id="dots">${STEPS.map(() => "<span></span>").join("")}</div>
<p class="k" id="snum"></p><h3 id="stitle"></h3><p id="stext" style="margin:0"></p>
<div class="btns"><button class="ghost" id="prev">Back</button><button id="next">Next step</button></div></div>

<h2 id="who">4 · Who did what</h2>
<div class="card"><table>
<tr><th>You (Max)</th><th>Claude</th></tr>
<tr><td>Chose the hackathon, the track and the idea (Halifax houses, from your MyRoll knowledge)</td><td>Researched the rules, the sponsors' tools and the data licence</td></tr>
<tr><td>Approved the design and the plan; decided standalone, the host, the budget</td><td>Wrote the design, the plan, all the code and 90+ tests</td></tr>
<tr><td>Verified your passport with Self; scanned the codes that created agents 235 and 236</td><td>Wrote the scripts that requested those registrations</td></tr>
<tr><td>Made the payout wallet in MetaMask; bought CELO; swapped to USDC; approved every real-money transaction</td><td>Built the pages that prepared those transactions; never signed one</td></tr>
<tr><td>Created the Fly.io, x402 and loops.house accounts and saved the keys</td><td>Deployed the Desk, wired the settings, checked everything on-chain</td></tr>
<tr><td>Recorded and narrated the video, posted on X, sent the outreach, submitted the entry</td><td>Drafted the script, the post, the messages and the submission text</td></tr>
</table>
<p style="margin:14px 0 0;font-size:14px">This split is normal for 2026: you were the <b>product owner and operator</b>; the AI was the <b>engineer</b>. What interviewers will probe is whether you understand the system, which is what this page is for. Being able to explain sections 2 and 3 in your own words is the goal.</p></div>

<h2 id="hackathons">5 · The hackathon world</h2>
<div class="card"><table>
<tr><th>Kind</th><th>Examples</th><th>Good for</th></tr>
<tr><td>Sponsor bounty rounds (like this one)</td><td>Celo / Loops House rounds, Superteam bounties</td><td>Small prizes ($200–$1,000), quick wins, building a track record</td></tr>
<tr><td>Big online crypto hackathons</td><td>ETHGlobal (HackMoney, ETHOnline, Agentic events), Colosseum (Solana)</td><td>Big prize pools ($50k–$800k) split into many bounties; crypto jobs and investors watch</td></tr>
<tr><td>Student hackathons (in person, 24–36 h)</td><td>McHacks (McGill, 16–17 Jan 2027), ConUHacks (Concordia, 6–7 Feb 2027)</td><td>Internships: recruiters attend; build with a team</td></tr>
</table>
<p style="margin:14px 0 0;font-size:14px"><b>Next ones to look at:</b> McHacks (16–17 Jan) for recruiters; ETHGlobal's next online event (check ethglobal.com/events; last year's HackMoney ran late Jan to mid Feb); Colosseum's next Solana round. Always check two rules first: the <b>age of majority</b> (19 in Nova Scotia) and whether <b>Quebec residents</b> are excluded.</p></div>

<h2 id="quiz">6 · Quick quiz</h2>
${QUIZ.map((q, i) => `<div class="q" data-i="${i}"><b>${i + 1}. ${esc(q.q)}</b>${q.a.map((a, j) => `<label><input type="radio" name="q${i}" value="${j}"> ${esc(a)}</label>`).join("")}<button class="ghost" data-check="${i}" style="margin-top:6px">Check</button><div class="res" id="r${i}"></div></div>`).join("")}
</main>
<script>
const STEPS=${JSON.stringify(STEPS)}; const QUIZ=${JSON.stringify(QUIZ.map((q) => ({ right: q.right, why: q.why })))};
let s=0; const dots=[...document.querySelectorAll("#dots span")];
function show(){document.getElementById("snum").textContent="Step "+(s+1)+" of "+STEPS.length;document.getElementById("stitle").textContent=STEPS[s][0];document.getElementById("stext").textContent=STEPS[s][1];dots.forEach((d,i)=>d.classList.toggle("on",i<=s));document.getElementById("prev").disabled=s===0;document.getElementById("next").textContent=s===STEPS.length-1?"Start again":"Next step";}
document.getElementById("next").onclick=()=>{s=s===STEPS.length-1?0:s+1;show()};document.getElementById("prev").onclick=()=>{if(s>0){s--;show()}};show();
for(const b of document.querySelectorAll("[data-check]")){b.onclick=()=>{const i=+b.dataset.check;const pick=document.querySelector('input[name="q'+i+'"]:checked');const r=document.getElementById("r"+i);if(!pick){r.innerHTML='<span class="no">Pick an answer first.</span>';return}const ok=+pick.value===QUIZ[i].right;r.innerHTML=(ok?'<span class="ok">Right. </span>':'<span class="no">Not quite. </span>')+QUIZ[i].why}}
for(const inp of document.querySelectorAll('.q input')){inp.addEventListener("change",()=>{document.getElementById("r"+inp.name.slice(1)).textContent=""})}
</script></body></html>`;
}
