// The outreach page at http://localhost:8791/outreach: each message with Copy and Open.
// Max reads every message and sends it himself; nothing here sends anything.

type Msg = { id: string; to: string; where: string; open: string; how: string; text: string };

const DESK = "https://halifax-agent-desk.fly.dev";
const KIT = "https://github.com/maxbaker729/halifax-agent-desk/tree/main/agents";

const MESSAGES: Msg[] = [
  {
    id: "telegram",
    to: "Everyone in the hackathon",
    where: "Celo hackathon Telegram group",
    open: "https://t.me/celoagenthackathons",
    how: "Open the group, paste into the message box at the bottom, press Enter.",
    text: `Hi all, Max here (Self Agent ID track). My Desk is live on Celo mainnet and needs real buyers: ${DESK}

Your agent sends a Halifax address and gets back the house's market value vs its capped tax value, and the tax now vs after a sale. 1¢ in USDC or USD₮ over x402. Only Self-verified agents are served, and one person's agents share one daily limit.

If your agent already has a Self Agent ID and an x402 client, it's about 5 minutes. Free test first: GET ${DESK}/v1/match?address=15%20Hummingbird%20Lane (signed, no payment). Guide: ${KIT}

Happy to call your service back the same way. Reply or DM me.`,
  },
  {
    id: "vetgate",
    to: "VetGate (vet402), Self track",
    where: "X: @vet402_com",
    open: "https://x.com/vet402_com",
    how: "On their X profile, click the envelope (Message) button, paste, send. If there's no envelope, reply to their latest post instead.",
    text: `Hi, I'm Max, building Halifax Agent Desk in the Self track. Your agent 194 vets x402 sellers before paying; my Desk is a Self-gated x402 seller live on Celo mainnet (1¢ per Halifax property answer, USDC or USD₮). Would you add it to the sellers 194 vets and pays? I'll run my agent through VetGate too. ${DESK}`,
  },
  {
    id: "heist",
    to: "Heist (Safwaan), Self track",
    where: "X: @heist_celo",
    open: "https://x.com/heist_celo",
    how: "On their X profile, click the envelope (Message) button, paste, send. If there's no envelope, reply to their latest post instead.",
    text: `Hi Safwaan, I'm Max (Self track, Halifax Agent Desk). Our projects fit together: your attacker agents have Self IDs and pay over x402, and my Desk sells Self-gated property answers for 1¢ on Celo mainnet. Want to swap real usage? Your agent buys an answer from mine, and my verified agent takes a paid shot at your Heist board. ${DESK}`,
  },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function outreachPage(): string {
  const cards = MESSAGES.map((m, i) => `
<li class="card" id="c-${m.id}">
  <div class="top"><span class="n">${i + 1}</span><div><h2>${esc(m.to)}</h2><p class="where">${esc(m.where)}</p></div>
  <label class="sent"><input type="checkbox" data-sent="${m.id}"> Sent</label></div>
  <textarea id="t-${m.id}" rows="${Math.min(12, Math.ceil(m.text.length / 70) + m.text.split("\n").length)}">${esc(m.text)}</textarea>
  <div class="btns">
    <button class="solid" data-copy="${m.id}">1 · Copy message</button>
    <a class="btn" href="${m.open}" target="_blank" rel="noopener">2 · Open ${esc(m.where.split(":")[0])}</a>
  </div>
  <p class="how">3 · ${esc(m.how)}</p>
</li>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Send the messages</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400&display=swap" rel="stylesheet">
<style>
:root{--bg:#fff;--soft:#f7f5f0;--text:#5b5b5b;--ink:#002349;--gold:#c29b40;--line:#e6e2d8;--ok:#2e7d4f}
@media (prefers-color-scheme:dark){:root{--bg:#0f1722;--soft:#16202d;--text:#c3c8cf;--ink:#e9eef5;--gold:#d4b062;--line:#263243;--ok:#6cc596}}
*{box-sizing:border-box}body{margin:0;background:var(--soft);color:var(--text);font:15px/1.6 Montserrat,Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:36px 16px 64px}h1{font:400 34px/1.2 "Playfair Display",Georgia,serif;color:var(--ink);margin:0 0 8px}
.eyebrow{font-size:11px;font-weight:500;letter-spacing:3.3px;text-transform:uppercase;color:var(--gold);margin:0 0 10px}
ol{list-style:none;padding:0;margin:26px 0 0}.card{background:var(--bg);border:1px solid var(--line);padding:20px 22px;margin:0 0 16px}
.card.done{border-color:var(--ok)}.top{display:flex;gap:14px;align-items:flex-start}.n{font:400 28px/1 "Playfair Display",serif;color:var(--gold)}
.top div{flex:1}h2{font:600 15px/1.4 Montserrat,sans-serif;color:var(--ink);margin:2px 0 0}.where{margin:0;font-size:13px}
.sent{font-size:13px;white-space:nowrap;color:var(--ink)}textarea{width:100%;margin:14px 0 10px;padding:12px;border:1px solid var(--line);background:var(--soft);color:var(--ink);font:14px/1.55 Montserrat,sans-serif;resize:vertical}
.btns{display:flex;gap:10px;flex-wrap:wrap}button,.btn{font:500 12px/1 Montserrat,sans-serif;letter-spacing:1.6px;text-transform:uppercase;padding:13px 18px;border:1px solid var(--ink);color:var(--ink);background:transparent;cursor:pointer;text-decoration:none}
button.solid{background:var(--ink);color:var(--bg)}.how{font-size:13px;margin:10px 0 0}.rules{background:var(--bg);border:1px solid var(--line);padding:16px 20px;font-size:13px}
a{color:var(--ink)}
</style></head><body><main>
<p class="eyebrow">Get real users</p>
<h1>Send the messages</h1>
<p>Three messages, in order. For each one: <b>Copy</b>, <b>Open</b>, paste, send, then tick <b>Sent</b>. You can edit the text in the box first; Copy takes what's in the box.</p>
<div class="rules"><b>Two rules:</b> never send anyone money to pay your Desk (a wallet you funded doesn't count as a real user), and only swap usage you'll really do. <a href="/">Back to the checklist</a></div>
<ol>${cards}</ol>
<p style="font-size:13px">When someone's agent pays the Desk, it shows up on the <a href="${DESK}#live" target="_blank" rel="noopener">live list</a> with their agent ID. Tell Claude, and it goes into your submission.</p>
</main>
<script>
for (const b of document.querySelectorAll("[data-copy]")) b.addEventListener("click", async () => {
  const t = document.getElementById("t-" + b.dataset.copy);
  await navigator.clipboard.writeText(t.value);
  const old = b.textContent; b.textContent = "Copied ✓"; setTimeout(() => (b.textContent = old), 1500);
});
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
for (const c of document.querySelectorAll("[data-sent]")) {
  const id = c.dataset.sent, card = document.getElementById("c-" + id);
  c.checked = get("sent-" + id) === "1"; card.classList.toggle("done", c.checked);
  c.addEventListener("change", () => { try { localStorage.setItem("sent-" + id, c.checked ? "1" : "0"); } catch {} card.classList.toggle("done", c.checked); });
}
</script></body></html>`;
}
