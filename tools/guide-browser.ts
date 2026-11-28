// Browser side of the local guide (npm run guide). MetaMask signs everything; this
// code never sees a key. Every transaction carries the hackathon attribution tag.
import { withAttribution } from "@celo/attribution-tags";
import { createPublicClient, createWalletClient, custom, encodeFunctionData, erc20Abi, http, type EIP1193Provider } from "viem";
import { celo } from "viem/chains";
import { agentIdFromLogs, registerAgent } from "../src/registration.js";

type Cfg = { payout: `0x${string}`; usdt: `0x${string}`; uri: string; codes: string[] };
type Status = Record<string, unknown>;
declare global {
  interface Window { ethereum?: EIP1193Provider; GUIDE: Cfg }
}
const cfg = window.GUIDE;
const $ = (id: string) => document.getElementById(id)!;

function note(id: string, html: string): void {
  $(id).innerHTML = html;
}

async function wallet() {
  const eth = window.ethereum;
  if (!eth) throw new Error("MetaMask isn't in this browser. Open this page in Chrome, where MetaMask is installed.");
  const [account] = (await eth.request({ method: "eth_requestAccounts" })) as `0x${string}`[];
  if (account.toLowerCase() !== cfg.payout.toLowerCase()) {
    throw new Error(`MetaMask is on ${account}. Switch MetaMask to "Hackathon payout" (${cfg.payout.slice(0, 6)}…${cfg.payout.slice(-4)}) and try again.`);
  }
  await addCelo();
  return createWalletClient({ account, chain: celo, transport: custom(eth) });
}

async function addCelo(): Promise<void> {
  const eth = window.ethereum!;
  await eth.request({
    method: "wallet_addEthereumChain",
    params: [{ chainId: "0xa4ec", chainName: "Celo Mainnet", nativeCurrency: { name: "CELO", symbol: "CELO", decimals: 18 }, rpcUrls: ["https://forno.celo.org"], blockExplorerUrls: ["https://celoscan.io"] }],
  });
  await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0xa4ec" }] });
}

function wire(button: string, out: string, run: () => Promise<string>): void {
  $(button).addEventListener("click", async () => {
    const b = $(button) as HTMLButtonElement;
    b.disabled = true;
    note(out, "Check MetaMask…");
    try {
      note(out, await run());
    } catch (e) {
      note(out, `Stopped: ${((e as Error).message || String(e)).split("\n")[0]}`);
    }
    b.disabled = false;
    refresh();
  });
}

wire("fix-celo", "fix-celo-out", async () => {
  if (!window.ethereum) throw new Error("MetaMask isn't in this browser.");
  await addCelo();
  return "Celo Mainnet now uses https://forno.celo.org in MetaMask.";
});

wire("send-usdt", "send-usdt-out", async () => {
  const payer = (await (await fetch("/api/status")).json()).payer as string | null;
  if (!payer) throw new Error("Make the demo wallet first (the button above).");
  const w = (await wallet()).extend(withAttribution(cfg.codes));
  const hash = await w.sendTransaction({
    to: cfg.usdt,
    data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [payer as `0x${string}`, 50_000n] }),
  });
  return `Sent 0.05 USDC: <a href="https://celoscan.io/tx/${hash}" target="_blank" rel="noopener">${hash.slice(0, 12)}…</a>`;
});

wire("register", "register-out", async () => {
  const w = await wallet();
  const hash = await registerAgent(w, "mainnet", cfg.uri, cfg.codes);
  note("register-out", `Sent: <a href="https://celoscan.io/tx/${hash}" target="_blank" rel="noopener">${hash.slice(0, 12)}…</a>. Waiting for it to be mined…`);
  const receipt = await createPublicClient({ chain: celo, transport: http("https://forno.celo.org") }).waitForTransactionReceipt({ hash });
  const id = agentIdFromLogs(receipt.logs);
  await fetch("/api/desk-id", { method: "POST", body: JSON.stringify({ id: id?.toString() ?? null, tx: hash }) });
  return `Registered. The Desk's ERC-8004 agentId is <b>${id}</b>. <a href="https://celoscan.io/tx/${hash}" target="_blank" rel="noopener">Transaction</a>`;
});

$("make-payer").addEventListener("click", async () => {
  const r = await (await fetch("/api/make-payer", { method: "POST" })).json();
  note("make-payer-out", r.error ?? `Demo wallet: <code>${r.address}</code>`);
  refresh();
});

for (const el of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  el.addEventListener("click", async () => {
    await navigator.clipboard.writeText(el.dataset.copy!);
    const t = el.textContent;
    el.textContent = "Copied";
    setTimeout(() => (el.textContent = t), 1200);
  });
}

function mark(step: string, done: boolean, detail: string): void {
  const li = $(step);
  li.classList.toggle("done", done);
  li.querySelector(".state")!.textContent = done ? "✓ done" : "to do";
  const d = li.querySelector(".detail");
  if (d) d.textContent = detail;
}

async function refresh(): Promise<void> {
  let s: Status;
  try {
    s = await (await fetch("/api/status")).json();
  } catch {
    return;
  }
  mark("s-celo", Number(s.payoutCelo) > 0, `Hackathon payout holds ${s.payoutCelo} CELO`);
  mark("s-usdt", Number(s.payoutUsdt) > 0 || Number(s.payerUsdt) > 0, `Hackathon payout holds ${s.payoutUsdt} in digital dollars`);
  mark("s-payer", Number(s.payerUsdt) >= 0.01, s.payer ? `Demo wallet ${String(s.payer).slice(0, 8)}… holds ${s.payerUsdt} in digital dollars` : "No demo wallet yet");
  mark("s-register", Number(s.deskIds) > 0, Number(s.deskIds) > 0 ? `Registered${s.deskId ? `: agentId ${s.deskId}` : ""}` : "Not registered yet");
  mark("s-payto", localStorageGet("payto") === "1", "");
  mark("s-mainnet", s.deskNetwork === "mainnet", `The Desk is on ${s.deskNetwork}`);
  mark("s-paid", !!s.mainnetPaid, s.mainnetPaid ? `Settled: ${String(s.mainnetPaid).slice(0, 12)}…` : "No real payment yet");
}

function localStorageGet(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
($("payto-done") as HTMLInputElement).checked = localStorageGet("payto") === "1";
$("payto-done").addEventListener("change", (e) => {
  try { localStorage.setItem("payto", (e.target as HTMLInputElement).checked ? "1" : "0"); } catch { /* private mode */ }
  refresh();
});

refresh();
setInterval(refresh, 6000);
