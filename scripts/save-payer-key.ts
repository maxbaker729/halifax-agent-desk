// Saves the "Demo agent" wallet's private key (real money, a few cents) from the
// clipboard into .env.agents as DEMO_PAYER_KEY_MAINNET. Never printed.
//   In MetaMask: Demo agent > Account details > Show private key > copy; then
//   npm run -s save:payer-key
import { execFileSync } from "node:child_process";
import { privateKeyToAccount } from "viem/accounts";
import { AGENTS_ENV, writeAgentValue } from "../agents/lib.js";

const raw = execFileSync("pbpaste", { encoding: "utf8" }).trim();
const key = (raw.startsWith("0x") ? raw : `0x${raw}`) as `0x${string}`;
if (!/^0x[0-9a-fA-F]{64}$/.test(key)) {
  console.error("The clipboard doesn't hold a private key (64 hex characters). Copy it from MetaMask first.");
  process.exit(1);
}
const address = privateKeyToAccount(key).address;
writeAgentValue(AGENTS_ENV, "DEMO_PAYER_KEY_MAINNET", key);
writeAgentValue(AGENTS_ENV, "DEMO_PAYER_ADDRESS_MAINNET", address);
execFileSync("pbcopy", { input: "" }); // don't leave the key on the clipboard
console.log(`Saved the Demo agent key (${address}). The clipboard is cleared.`);
