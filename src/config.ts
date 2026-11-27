// Settings come from the environment only (see .env.example). Secrets never enter the repo.

export type Network = "testnet" | "mainnet";

export type Config = {
  network: Network;
  caip2: "eip155:11142220" | "eip155:42220";
  facilitatorUrl: string;
  x402ApiKey: string;
  payTo: `0x${string}`;
  dailyLimit: number;
  dbPath: string;
  logPath: string;
  publicUrl: string;
  attributionCodes: string[];
  selfNetwork: Network;
  /** Public on-chain IDs shown on the landing page once registered. */
  ids: { desk8004: string | null; buyerSelf: string | null };
};

type Env = Record<string, string | undefined>;

const NETWORKS = {
  testnet: { caip2: "eip155:11142220", facilitatorUrl: "https://api.x402.sepolia.celo.org" },
  mainnet: { caip2: "eip155:42220", facilitatorUrl: "https://api.x402.celo.org" },
} as const;

function required(env: Env, name: string, what: string): string {
  const v = env[name]?.trim();
  if (!v) throw new Error(`Missing setting ${name}: ${what}. Add it to .env (see .env.example).`);
  return v;
}

function network(value: string | undefined, name: string, fallback: Network): Network {
  const v = (value?.trim() || fallback) as Network;
  if (v !== "testnet" && v !== "mainnet") {
    throw new Error(`Setting ${name} must be "testnet" or "mainnet", not "${value}".`);
  }
  return v;
}

export function loadConfig(env: Env = process.env): Config {
  const net = network(env.X402_NETWORK, "X402_NETWORK", "testnet");
  const x402ApiKey = required(env, "X402_API_KEY", "the facilitator key from https://x402.celo.org");
  const payTo = required(env, "SELLER_PAY_TO", "the 0x address that receives payments");
  if (!/^0x[0-9a-fA-F]{40}$/.test(payTo)) {
    throw new Error(`Setting SELLER_PAY_TO must be a 0x address with 40 hex characters.`);
  }
  const dailyLimit = Number(env.DAILY_LIMIT?.trim() || "100");
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1) {
    throw new Error(`Setting DAILY_LIMIT must be a whole number of at least 1.`);
  }
  return {
    network: net,
    ...NETWORKS[net],
    x402ApiKey,
    payTo: payTo as `0x${string}`,
    dailyLimit,
    dbPath: env.DB_PATH?.trim() || "data/halifax.db",
    logPath: env.LOG_PATH?.trim() || "logs/decisions.jsonl",
    publicUrl: (env.PUBLIC_URL?.trim() || "http://localhost:8787").replace(/\/$/, ""),
    attributionCodes: (env.ATTRIBUTION_CODES ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    selfNetwork: network(env.SELF_NETWORK, "SELF_NETWORK", net),
    ids: { desk8004: env.DESK_AGENT_ID?.trim() || null, buyerSelf: env.BUYER_AGENT_ID?.trim() || null },
  };
}
