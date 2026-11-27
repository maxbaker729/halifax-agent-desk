// TEST NETWORK ONLY: registers the Desk on the Celo Sepolia ERC-8004 registry with a
// test-only owner key (made here, kept in .env.agents, never printed), through the same
// registerAgent() the MetaMask page uses, then checks the attribution tag on-chain.
//   npm run register:8004-testnet
import { existsSync } from "node:fs";
import { verifyTx } from "@celo/attribution-tags";
import { createPublicClient, createWalletClient, formatEther, http } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { celoSepolia } from "viem/chains";
import { AGENTS_ENV, friendlyErrors, readAgentsEnv, writeAgentValue } from "../agents/lib.js";
import { agentIdFromLogs, registerAgent } from "../src/registration.js";

friendlyErrors();
if (process.argv.includes("mainnet")) throw new Error("This script is for the test network only. Mainnet registration is signed in MetaMask: npm run register:8004 -- --network mainnet");

let key = readAgentsEnv().DESK_TESTNET_OWNER_KEY as `0x${string}` | undefined;
if (!key) {
  key = generatePrivateKey();
  writeAgentValue(AGENTS_ENV, "DESK_TESTNET_OWNER_KEY", key);
}
const account = privateKeyToAccount(key);
const publicClient = createPublicClient({ chain: celoSepolia, transport: http() });
const balance = await publicClient.getBalance({ address: account.address });
console.log(`Test owner ${account.address}: ${formatEther(balance)} test CELO`);
if (balance === 0n) throw new Error(`Needs a little test CELO for gas: https://faucet.celo.org (Celo Sepolia) → ${account.address}`);

if (existsSync(".env")) process.loadEnvFile(".env");
const uri = `${(process.env.PUBLIC_URL ?? "http://localhost:8787").replace(/\/$/, "")}/agent-registration.json`;
const codes = (process.env.ATTRIBUTION_CODES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
if (!codes.length) throw new Error("Missing ATTRIBUTION_CODES in .env");

const wallet = createWalletClient({ account, chain: celoSepolia, transport: http() });
const hash = await registerAgent(wallet, "testnet", uri, codes);
const receipt = await publicClient.waitForTransactionReceipt({ hash });
const id = agentIdFromLogs(receipt.logs);
const tag = await verifyTx({ client: publicClient, hash });
console.log(`Registered on Celo Sepolia: agentId ${id}, tx https://celo-sepolia.blockscout.com/tx/${hash}`);
console.log(`Attribution tag on-chain: ${tag?.codes.join(", ") ?? "NOT FOUND"}`);

