// Everything for recording the demo video, in one command:
//   npm run -s record
// 1. Puts the live Desk in recording mode (2 answers per person per day, fresh count).
// 2. Opens the Desk's live list in Chrome.
// 3. Runs the three scenes, pausing before each so you can talk (npm run demo:all).
// 4. When you're done, puts the Desk back to normal (100 a day).
// Costs about 2¢ from the demo wallet. Needs the Fly login on this Mac (fly auth login).
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const APP = "halifax-agent-desk";
const rl = createInterface({ input: process.stdin, output: process.stdout });

function setLimit(n: number): boolean {
  console.log(`\nSetting the Desk to ${n} answers per person per day (about a minute)…`);
  const r = spawnSync("flyctl", ["deploy", "--app", APP, "--ha=false", "--env", `DAILY_LIMIT=${n}`], { stdio: ["ignore", "ignore", "inherit"] });
  if (r.status !== 0) {
    console.error("Couldn't update the Desk. Run `fly auth login`, then try again.");
    return false;
  }
  console.log("Done.");
  return true;
}

if (!setLimit(2)) process.exit(1);
spawnSync("open", ["-a", "Google Chrome", "https://halifax-agent-desk.fly.dev/#live"]);
console.log(`
Ready to record.
  1. Put Chrome (the Desk's "Every agent that knocks" list) and this terminal side by side.
  2. Press Cmd+Shift+5, choose what to record, click Record.
  3. Come back here. What to say is in docs/demo-script.md.`);
await rl.question("\nPress Enter to start the scenes… ");
spawnSync("npm", ["run", "-s", "demo:all"], { stdio: "inherit" });
await rl.question("\nStop the screen recording (the stop button in the menu bar), then press Enter to put the Desk back to normal… ");
setLimit(100);
console.log("\nAll done. Upload the video to YouTube as Unlisted (or attach it to your X post), then send Claude the link.");
rl.close();
