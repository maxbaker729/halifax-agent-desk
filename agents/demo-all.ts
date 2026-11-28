// The whole demo in one command, with a pause before each scene so Max can talk.
//   npm run -s demo:all
// Mainnet: the verified agent and the second agent each pay US$0.01 (2¢ in all).
// Before recording, the Desk runs with DAILY_LIMIT=2 so scene 3 ends in a 429.
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const URL = "https://halifax-agent-desk.fly.dev";
const HOUSE = "15 Hummingbird Lane, Hammonds Plains";
const rl = createInterface({ input: process.stdin, output: process.stdout });

const scenes: { title: string; say: string; args: string[] }[] = [
  {
    title: "1. An anonymous bot asks",
    say: "No Self Agent ID: it gets 403 and never even sees a price.",
    args: ["run", "-s", "demo:bot", "--", "--url", URL, HOUSE],
  },
  {
    title: "2. A verified agent asks, pays 1¢ and gets the answer",
    say: "This agent is registered with Self Agent ID (my passport, proved on my phone). It pays one cent in USDC over x402 on Celo.",
    args: ["run", "-s", "demo:verified", "--", "--network", "mainnet", "--url", URL, HOUSE],
  },
  {
    title: "3. The same person's second agent",
    say: "Another agent of mine. The allowance follows the person, not the agent: one more answer, then it's refused.",
    args: ["run", "-s", "demo:second", "--", "--network", "mainnet", "--url", URL, HOUSE],
  },
];

console.clear();
console.log("HALIFAX AGENT DESK — demo\n");
for (const s of scenes) {
  await rl.question(`\n──── ${s.title} ────\n(${s.say})\nPress Enter to run… `);
  spawnSync("npm", s.args, { stdio: "inherit" });
}
console.log(`\nDone. The live list of decisions: ${URL}\n`);
rl.close();
