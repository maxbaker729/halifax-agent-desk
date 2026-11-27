// Makes a TEST-NETWORK-ONLY paying wallet for the demo and saves its key to
// .env.agents (never printed). Refuses if DEMO_PAYER_KEY is already set.
//   npm run make:testnet-payer
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { AGENTS_ENV, friendlyErrors, readAgentsEnv, writeAgentValue } from "./lib.js";

friendlyErrors();

if (readAgentsEnv().DEMO_PAYER_KEY) {
  console.error(`DEMO_PAYER_KEY is already set in ${AGENTS_ENV}; not replacing it.`);
  process.exit(1);
}
const key = generatePrivateKey();
const address = privateKeyToAccount(key).address;
writeAgentValue(AGENTS_ENV, "DEMO_PAYER_KEY", key);
writeAgentValue(AGENTS_ENV, "DEMO_PAYER_ADDRESS", address);
console.log(`Test-network payer: ${address}`);
console.log("Fund it with test USDC at https://faucet.circle.com (choose Celo Sepolia). Test money only; never send real funds to it.");
