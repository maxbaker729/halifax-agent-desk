// Registers a demo agent with Self Agent ID (wallet-free: Self generates the agent key).
//   npm run register:self -- --name verified                      (test network, mock passport)
//   npm run register:self -- --network mainnet --name verified    (real passport)
// Writes AGENT_<NAME>_KEY / _ADDRESS / _ID into .env.agents. Prints only public values.
import { requestRegistration } from "@selfxyz/agent-sdk";
import { AGENTS_ENV, friendlyErrors, parseAgentArgs, writeAgentValue } from "./lib.js";

friendlyErrors();

const CHAIN = { mainnet: 42220, testnet: 11142220 } as const;
const args = parseAgentArgs(process.argv.slice(2));
if (!args.name) {
  console.error("Usage: npm run register:self -- [--network mainnet] --name verified|second");
  process.exit(1);
}
if (args.warning) console.log(`\nWARNING: ${args.warning}\n`);
const NAME = args.name.toUpperCase();

const session = await requestRegistration({ mode: "wallet-free", network: args.network });
writeAgentValue(AGENTS_ENV, `AGENT_${NAME}_ADDRESS`, session.agentAddress);

console.log(`Agent "${args.name}" (${session.agentAddress}) on ${args.network}.`);
console.log(args.network === "testnet"
  ? "Use the Self app's MOCK passport (Settings > Manage ID documents > Generate Mock Document)."
  : "Use your REAL passport in the Self app.");
for (const line of session.humanInstructions) console.log(`  - ${line}`);
console.log(`\nOpen this on the laptop and scan the QR code with the Self app:\n  ${session.scanUrl}\n`);
console.log("Waiting for the scan (up to 10 minutes)...");

const result = await session.waitForCompletion({ timeoutMs: 10 * 60_000 });
// Self releases a wallet-free agent's key only once the registration is complete.
writeAgentValue(AGENTS_ENV, `AGENT_${NAME}_KEY`, await session.exportKey()); // never printed
writeAgentValue(AGENTS_ENV, `AGENT_${NAME}_ID`, String(result.agentId));
console.log(`\nRegistered. agentId ${result.agentId}`);
console.log(`Check: https://agent-api.self.xyz/api/agent/info/${CHAIN[args.network]}/${result.agentId}`);
