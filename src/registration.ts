// The Desk's ERC-8004 identity: its registration document, and the register() call.
// Browser-safe (no Node imports): tools/register-8004 bundles this for MetaMask.
import { withAttribution } from "@celo/attribution-tags";
import { parseEventLogs, type Account, type Chain, type Hex, type Log, type Transport, type WalletClient } from "viem";
import type { Config, Network } from "./config.js";

export const REPO = "maxbaker729/halifax-agent-desk";

/** Canonical ERC-8004 Identity Registry on Celo (docs.celo.org, 8004 page). */
export const IDENTITY_REGISTRY: Record<Network, `0x${string}`> = {
  mainnet: "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432",
  testnet: "0x8004A818BFB912233c491871b3d84c89A494BD9e",
};
const CHAIN_ID: Record<Network, number> = { mainnet: 42220, testnet: 11142220 };

export const REGISTRY_ABI = [
  { type: "function", name: "register", stateMutability: "nonpayable", inputs: [{ name: "agentURI", type: "string" }], outputs: [{ name: "agentId", type: "uint256" }] },
  {
    type: "event", name: "Registered",
    inputs: [
      { name: "agentId", type: "uint256", indexed: true },
      { name: "agentURI", type: "string", indexed: false },
      { name: "owner", type: "address", indexed: true },
    ],
  },
] as const;

export function agentUri(config: Config): string {
  return `${config.publicUrl}/agent-registration.json`;
}

/** The ERC-8004 registration-v1 document served at /agent-registration.json. */
export function registrationJson(config: Config): object {
  const id = config.ids.desk8004;
  return {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name: "Halifax Agent Desk",
    description: "Halifax (Nova Scotia) property-assessment answers for AI agents with a verified human behind them (Self Agent ID): assessed vs taxable (capped) value, history, and approximate tax now and after a sale. US$0.01 an answer over x402 on Celo. Built from PVSC open data; not affiliated with PVSC.",
    services: [
      { name: "web", endpoint: config.publicUrl },
      { name: "OpenAPI", endpoint: `${config.publicUrl}/openapi.json` },
      { name: "llms.txt", endpoint: `${config.publicUrl}/llms.txt` },
    ],
    x402Support: true,
    active: true,
    supportedTrust: ["reputation"],
    registrations: id ? [{ agentId: Number(id), agentRegistry: `eip155:${CHAIN_ID[config.network]}:${IDENTITY_REGISTRY[config.network]}` }] : [],
  };
}

export function requireAttribution(config: Config): string[] {
  if (!config.attributionCodes.length) {
    throw new Error("Missing setting ATTRIBUTION_CODES: the hackathon's attribution code (from your loops.house enrollment). Every transaction must carry it.");
  }
  return config.attributionCodes;
}

/** Sends register(agentURI) with the attribution tag appended. Returns the tx hash. */
export async function registerAgent(
  wallet: WalletClient<Transport, Chain, Account>,
  network: Network,
  uri: string,
  codes: string[],
): Promise<Hex> {
  if (!codes.length) throw new Error("No attribution code: every transaction must carry the hackathon's code.");
  const tagged = wallet.extend(withAttribution(codes));
  return tagged.writeContract({ address: IDENTITY_REGISTRY[network], abi: REGISTRY_ABI, functionName: "register", args: [uri], chain: wallet.chain, account: wallet.account });
}

/** The new agentId, read from the Registered event (not register()'s simulated return). */
export function agentIdFromLogs(logs: Log[]): bigint | null {
  const [ev] = parseEventLogs({ abi: REGISTRY_ABI, eventName: "Registered", logs });
  return ev ? ev.args.agentId : null;
}
