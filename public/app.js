// Fills in this server's own address and the live decision list from /api/recent.
const LABEL = {
  served: "✓ served", refused: "✗ refused", limited: "⏸ limited",
  not_found: "○ not found", payment_failed: "! payment failed", unavailable: "… unavailable",
};
const EXPLORER = { mainnet: "https://celoscan.io/tx/", testnet: "https://celo-sepolia.blockscout.com/tx/" };
const CHAIN = { mainnet: 42220, testnet: 11142220 };

const curl = document.getElementById("curl");
curl.textContent = curl.textContent.replace("https://<this address>", location.origin);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function title(s) {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function when(iso) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

async function refresh() {
  let data;
  try {
    data = await (await fetch("/api/recent", { cache: "no-store" })).json();
  } catch {
    return;
  }
  document.getElementById("net").textContent = data.network === "mainnet" ? "· Celo mainnet" : "· Celo Sepolia test network";
  const log = document.getElementById("log");
  log.replaceChildren();
  if (!data.decisions.length) log.append(el("li", "empty", "No requests yet."));
  for (const d of data.decisions) {
    const li = el("li");
    li.append(el("span", "when", when(d.at)));
    const what = el("span");
    what.append(el("b", d.decision, LABEL[d.decision] || d.decision));
    if (d.community) what.append(document.createTextNode(` · ${title(d.community)}`));
    if (d.agentId) what.append(el("span", "muted", ` · agent ${d.agentId}`));
    li.append(what);
    const tx = el("span", "tx");
    if (d.tx) {
      const a = el("a", null, `${d.tx.slice(0, 8)}…`);
      a.href = (EXPLORER[data.network] || EXPLORER.testnet) + d.tx;
      a.rel = "noopener";
      tx.append(a);
    }
    li.append(tx);
    log.append(li);
  }
  const ids = document.getElementById("ids");
  ids.replaceChildren();
  const chain = CHAIN[data.network];
  if (data.ids && data.ids.desk8004) {
    const a = el("a", null, `ERC-8004 agent ${data.ids.desk8004}`);
    a.href = data.network === "mainnet" ? `https://8004scan.io/agents/celo/${data.ids.desk8004}` : "#";
    ids.append("The Desk: ", a);
  }
  if (data.ids && data.ids.buyerSelf) {
    const a = el("a", null, `Self Agent ID ${data.ids.buyerSelf}`);
    a.href = `https://agent-api.self.xyz/api/agent/info/${chain}/${data.ids.buyerSelf}`;
    ids.append(ids.childNodes.length ? " · Demo buyer: " : "Demo buyer: ", a);
  }
}

refresh();
setInterval(refresh, 10000);
