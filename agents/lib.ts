// Shared by the demo agents and the starter kit. Keys live in .env.agents (git-ignored),
// written by scripts and never printed.
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { SelfAgent } from "@selfxyz/agent-sdk";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { privateKeyToAccount } from "viem/accounts";
import { selfSignedFetch } from "../src/client/signed-fetch.js";

export type Network = "testnet" | "mainnet";
export const AGENTS_ENV = ".env.agents";
export const RPC: Record<Network, string> = { mainnet: "https://forno.celo.org", testnet: "https://forno.celo-sepolia.celo-testnet.org" };

export type AgentArgs = { network: Network; address?: string; name?: "verified" | "second"; url?: string; warning?: string };

/** Only an explicit --network mainnet selects mainnet; the environment never does. */
export function parseAgentArgs(argv: string[]): AgentArgs {
  const out: AgentArgs = { network: "testnet" };
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--network") {
      const v = argv[++i];
      if (v !== "testnet" && v !== "mainnet") throw new Error(`--network must be testnet or mainnet, not "${v}"`);
      out.network = v;
    } else if (a === "--name") {
      const v = argv[++i];
      if (v !== "verified" && v !== "second") throw new Error(`--name must be verified or second, not "${v}"`);
      out.name = v;
    } else if (a === "--url") {
      out.url = (argv[++i] ?? "").replace(/\/$/, "");
    } else rest.push(a);
  }
  if (rest.length) out.address = rest.join(" ");
  if (out.network === "mainnet") out.warning = "MAINNET: this uses real money (a real US$0.01 payment) and real Self registrations.";
  return out;
}

const HOW_TO: Record<string, string> = {
  AGENT_VERIFIED_KEY: "npm run register:self -- --name verified",
  AGENT_SECOND_KEY: "npm run register:self -- --name second",
  DEMO_PAYER_KEY_MAINNET: "copy the \"Demo agent\" private key from MetaMask, then npm run -s save:payer-key",
};

/** Test money and real money never share a paying wallet. */
export function payerKeyName(network: Network): "DEMO_PAYER_KEY" | "DEMO_PAYER_KEY_MAINNET" {
  return network === "mainnet" ? "DEMO_PAYER_KEY_MAINNET" : "DEMO_PAYER_KEY";
}

export function requireAgentValue(env: Record<string, string | undefined>, name: string): string {
  const v = env[name]?.trim();
  if (v) return v;
  const how = HOW_TO[name]
    ?? `Add a line DEMO_PAYER_KEY=<the paying wallet's private key> to ${AGENTS_ENV} yourself (a wallet holding a few cents of USDC or USD₮ on Celo).`;
  throw new Error(`Missing ${name} in ${AGENTS_ENV}. ${HOW_TO[name] ? `Run: ${how}` : how}`);
}

export function readAgentsEnv(path = AGENTS_ENV): Record<string, string> {
  if (!existsSync(path)) return {};
  return parseEnv(readFileSync(path, "utf8")) as Record<string, string>;
}

/** Sets KEY=value in the file (replacing an old line), readable by the owner only. */
export function writeAgentValue(path: string, key: string, value: string): void {
  const lines = existsSync(path) ? readFileSync(path, "utf8").split("\n").filter((l, i, a) => l !== "" || i < a.length - 1) : [];
  const kept = lines.filter((l) => !l.startsWith(`${key}=`));
  kept.push(`${key}=${value}`);
  writeFileSync(path, kept.join("\n") + "\n", { mode: 0o600 });
  chmodSync(path, 0o600);
}

export function explorerTx(network: Network, hash: string): string {
  return network === "mainnet" ? `https://celoscan.io/tx/${hash}` : `https://celo-sepolia.blockscout.com/tx/${hash}`;
}

export function deskUrl(args: AgentArgs, env: Record<string, string>): string {
  return (args.url || env.DESK_URL || "http://localhost:8787").replace(/\/$/, "");
}

const USDC_ASSETS = ["0xcebA9300f2b948710d2653dD7B07f33A8B32118C", "0x01C5C0122039549AD1493B8220cABEdD739BC44E"].map((a) => a.toLowerCase());

/** When the Desk offers USD₮ and USDC, pay in USDC (what the demo wallets hold). */
export function preferUsdc(_version: number, reqs: { asset: string }[]): any {
  return reqs.find((r) => USDC_ASSETS.includes(r.asset.toLowerCase())) ?? reqs[0];
}

/** fetch that signs with the agent's Self key and pays with the payer wallet (≤ US$0.05 a call). */
export function payingFetch(agentKey: string, payerKey: string, network: Network): typeof fetch {
  const agent = new SelfAgent({ privateKey: agentKey, network });
  const client = new x402Client(preferUsdc);
  client.setSpendControls({ maxAmountPerPayment: "$0.05" });
  client.register("eip155:*", new ExactEvmScheme(privateKeyToAccount(payerKey as `0x${string}`), { rpcUrl: RPC[network] }));
  return wrapFetchWithPayment(selfSignedFetch(agent), client);
}

export function houseUrl(base: string, address: string): string {
  return `${base}/v1/house?address=${encodeURIComponent(address)}`;
}

/** Scripts print a plain message instead of a stack trace when something is missing. */
export function friendlyErrors(): void {
  process.on("uncaughtException", (e) => {
    console.error(`\n${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
}
