// Runs in the browser page served by `npm run register:8004`. MetaMask signs; this code
// never sees a key. The register() call carries the hackathon attribution tag.
import { createPublicClient, createWalletClient, custom, http, type EIP1193Provider } from "viem";
import { celo, celoSepolia } from "viem/chains";
import { agentIdFromLogs, registerAgent } from "../src/registration.js";

type PageConfig = { network: "mainnet" | "testnet"; uri: string; codes: string[] };
declare global {
  interface Window { ethereum?: EIP1193Provider; DESK: PageConfig }
}

const cfg = window.DESK;
const chain = cfg.network === "mainnet" ? celo : celoSepolia;
const explorer = cfg.network === "mainnet" ? "https://celoscan.io/tx/" : "https://celo-sepolia.blockscout.com/tx/";
const status = document.getElementById("status")!;
const button = document.getElementById("go") as HTMLButtonElement;

function say(html: string): void {
  status.innerHTML = html;
}

async function switchChain(eth: EIP1193Provider): Promise<void> {
  const hex = `0x${chain.id.toString(16)}` as const;
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
  } catch (e) {
    if ((e as { code?: number }).code !== 4902) throw e;
    await eth.request({
      method: "wallet_addEthereumChain",
      params: [{ chainId: hex, chainName: chain.name, nativeCurrency: chain.nativeCurrency, rpcUrls: [chain.rpcUrls.default.http[0]], blockExplorerUrls: [chain.blockExplorers?.default.url ?? explorer] }],
    });
  }
}

button.addEventListener("click", async () => {
  const eth = window.ethereum;
  if (!eth) return say("MetaMask isn't available in this browser. Open this page in the browser where MetaMask is installed.");
  button.disabled = true;
  try {
    say("Connecting to MetaMask…");
    const [account] = (await eth.request({ method: "eth_requestAccounts" })) as `0x${string}`[];
    await switchChain(eth);
    const wallet = createWalletClient({ account, chain, transport: custom(eth) });
    say(`Approve the transaction in MetaMask (from ${account}).`);
    const hash = await registerAgent(wallet, cfg.network, cfg.uri, cfg.codes);
    say(`Sent: <a href="${explorer}${hash}" target="_blank" rel="noopener">${hash}</a><br>Waiting for it to be mined…`);
    const receipt = await createPublicClient({ chain, transport: http() }).waitForTransactionReceipt({ hash });
    const id = agentIdFromLogs(receipt.logs);
    say(`Done. <b>The Desk's ERC-8004 agentId is ${id ?? "unknown (check the transaction)"}</b>.<br>Transaction: <a href="${explorer}${hash}" target="_blank" rel="noopener">${hash}</a><br>Tell Claude the agentId; it goes into the server settings as DESK_AGENT_ID.`);
  } catch (e) {
    say(`Stopped: ${(e as Error).message.split("\n")[0]}`);
    button.disabled = false;
  }
});
