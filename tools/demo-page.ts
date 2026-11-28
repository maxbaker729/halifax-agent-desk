// The recording page at http://localhost:8791/demo: three scenes as buttons, results on
// screen next to the Desk's live list, so the whole demo is recorded in one Chrome window.
// Scene 2 and 3 pay real cents (mainnet) from the demo wallet when Max clicks them.
import { decodePaymentResponseHeader } from "@x402/core/http";
import { houseUrl, payingFetch, readAgentsEnv } from "../agents/lib.js";

const DESK = "https://halifax-agent-desk.fly.dev";
const HOUSE = "15 Hummingbird Lane, Hammonds Plains";

export async function sceneBot(): Promise<object> {
  const r = await fetch(houseUrl(DESK, HOUSE));
  return { status: r.status, priceShown: !!r.headers.get("payment-required") };
}

export async function scenePaid(agent: "VERIFIED" | "SECOND", tries: number): Promise<object> {
  const env = readAgentsEnv();
  const key = env[`AGENT_${agent}_KEY`], payer = env.DEMO_PAYER_KEY_MAINNET;
  if (!key || !payer) return { error: "Missing agent or demo wallet key on this Mac" };
  const pay = payingFetch(key, payer, "mainnet");
  const calls: object[] = [];
  for (let i = 0; i < tries; i++) {
    const r = await pay(houseUrl(DESK, HOUSE));
    const body = (await r.json().catch(() => ({}))) as { matches?: { assessed_value: number; taxable_assessed_value: number; cap_gap: number; tax_estimate: { now_about: unknown; after_sale_about: unknown } }[] };
    const pr = r.headers.get("payment-response");
    calls.push({ status: r.status, tx: pr ? decodePaymentResponseHeader(pr).transaction : null, answer: body.matches?.[0] ?? null });
    if (r.status === 429) break;
  }
  return { agentId: env[`AGENT_${agent}_ID`], calls };
}

export async function recent(): Promise<object> {
  return fetch(`${DESK}/api/recent`).then((r) => r.json());
}

export function demoPage(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Halifax Agent Desk · demo</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400&display=swap" rel="stylesheet">
<style>
:root{--bg:#fff;--soft:#f7f5f0;--text:#5b5b5b;--ink:#002349;--gold:#c29b40;--line:#e6e2d8;--ok:#2e7d4f;--no:#a8322a}
*{box-sizing:border-box}body{margin:0;background:var(--soft);color:var(--text);font:15px/1.6 Montserrat,Arial,sans-serif}
header{background:var(--bg);border-bottom:1px solid var(--line);padding:16px 28px;display:flex;align-items:center;gap:12px}
header img{width:30px}header b{font:400 22px/1 "Playfair Display",serif;color:var(--ink)}header span{margin-left:auto;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:var(--gold)}
.grid{display:grid;grid-template-columns:1.25fr 1fr;gap:24px;padding:24px 28px}
.scene{background:var(--bg);border:1px solid var(--line);padding:18px 20px;margin:0 0 16px}
.scene h2{font:400 22px/1.25 "Playfair Display",serif;color:var(--ink);margin:0 0 4px}.scene p.say{margin:0 0 12px;font-size:14px}
.k{font-size:11px;letter-spacing:3px;text-transform:uppercase;color:var(--gold);margin:0 0 6px}
button{font:500 12px/1 Montserrat,sans-serif;letter-spacing:1.6px;text-transform:uppercase;padding:13px 18px;border:0;background:var(--ink);color:#fff;cursor:pointer}button:disabled{opacity:.5}
.out{margin-top:12px}.big{font:400 26px/1.2 "Playfair Display",serif;margin:0 0 4px}.no{color:var(--no)}.ok{color:var(--ok)}
.row{display:flex;justify-content:space-between;border-top:1px solid var(--line);padding:7px 0;font-size:14px}.row b{color:var(--ink)}.row.jump b{color:var(--no)}
.live{background:var(--bg);border:1px solid var(--line);padding:18px 20px;position:sticky;top:16px}
.live h2{font:400 22px/1.2 "Playfair Display",serif;color:var(--ink);margin:0 0 10px}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:12px;align-items:baseline;padding:9px 0;border-top:1px solid var(--line);font-size:14px}
li .t{font-size:12px;white-space:nowrap}li .d{font-weight:600}li .x{margin-left:auto;font-size:12px}
.served{color:var(--ok)}.refused{color:var(--no)}.limited,.not_found{color:var(--gold)}a{color:var(--ink)}
</style></head><body>
<header><img src="/logo.svg" alt=""><b>Halifax Agent Desk</b><span>Live on Celo mainnet</span></header>
<div class="grid"><div>
<div class="scene"><p class="k">Scene 1</p><h2>An anonymous bot asks</h2><p class="say">No Self Agent ID: refused, and it never sees a price.</p>
<button id="b1">Ask as an anonymous bot</button><div class="out" id="o1"></div></div>
<div class="scene"><p class="k">Scene 2</p><h2>A verified agent pays 1¢ and gets the answer</h2><p class="say">Registered with Self Agent ID (a real passport, proved on a phone). Pays one cent in USDC over x402.</p>
<button id="b2">Ask as verified agent 235 (pays 1¢)</button><div class="out" id="o2"></div></div>
<div class="scene"><p class="k">Scene 3</p><h2>The same person's second agent</h2><p class="say">The allowance follows the person, not the agent: one more answer, then refused.</p>
<button id="b3">Ask as agent 236, same person (pays 1¢)</button><div class="out" id="o3"></div></div>
</div>
<div><div class="live"><p class="k">The Desk, live</p><h2>Every agent that knocks</h2><ul id="log"><li>Loading…</li></ul></div></div></div>
<script>
const LABEL={served:"✓ served",refused:"✗ refused",limited:"⏸ limited",not_found:"○ not found"};
const $=(id)=>document.getElementById(id);
const money=(a)=>a==null?"no estimate":typeof a==="number"?"about $"+a.toLocaleString():"about $"+a.low.toLocaleString()+" – $"+a.high.toLocaleString();
async function refresh(){try{const d=await (await fetch("/api/demo/recent")).json();$("log").innerHTML=d.decisions.slice(0,9).map(x=>'<li><span class="t">'+new Date(x.at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"})+'</span><span class="d '+x.decision+'">'+(LABEL[x.decision]||x.decision)+'</span>'+(x.community?'<span>'+x.community.toLowerCase().replace(/\\b\\w/g,c=>c.toUpperCase())+'</span>':'')+(x.agentId?'<span>agent '+x.agentId+'</span>':'')+(x.tx?'<a class="x" target="_blank" href="https://celoscan.io/tx/'+x.tx+'">'+x.tx.slice(0,10)+'…</a>':'')+'</li>').join("")}catch{}}
async function run(btn,out,url,render){btn.disabled=true;out.innerHTML="<p>Asking the live Desk…</p>";try{const r=await (await fetch(url,{method:"POST"})).json();out.innerHTML=render(r)}catch(e){out.innerHTML='<p class="no">Error: '+e.message+'</p>'}btn.disabled=false;setTimeout(refresh,600)}
function answer(a){return a?'<div class="row"><span>Market value</span><b>$'+a.assessed_value.toLocaleString()+'</b></div><div class="row"><span>Taxed on (capped)</span><b>$'+a.taxable_assessed_value.toLocaleString()+'</b></div><div class="row"><span>Tax now</span><b>'+money(a.tax_estimate.now_about)+'</b></div><div class="row jump"><span>After a sale</span><b>'+money(a.tax_estimate.after_sale_about)+'</b></div>':""}
$("b1").onclick=()=>run($("b1"),$("o1"),"/api/demo/bot",r=>'<p class="big no">'+r.status+' · Refused</p><p>'+(r.priceShown?"A price was shown.":"No price shown.")+'</p>');
$("b2").onclick=()=>run($("b2"),$("o2"),"/api/demo/verified",r=>{if(r.error)return '<p class="no">'+r.error+'</p>';const c=r.calls[0];return '<p class="big '+(c.status===200?"ok":"no")+'">'+c.status+(c.status===200?" · Paid 1¢, answered":"")+'</p>'+answer(c.answer)+(c.tx?'<p style="margin-top:8px">Payment: <a target="_blank" href="https://celoscan.io/tx/'+c.tx+'">'+c.tx.slice(0,18)+'… on celoscan</a></p>':"")});
$("b3").onclick=()=>run($("b3"),$("o3"),"/api/demo/second",r=>r.error?'<p class="no">'+r.error+'</p>':r.calls.map((c,i)=>'<p class="big '+(c.status===200?"ok":"no")+'">Call '+(i+1)+': '+c.status+(c.status===200?" · paid, answered":c.status===429?" · Limit reached for this person":"")+'</p>').join(""));
refresh();setInterval(refresh,4000);
</script></body></html>`;
}
