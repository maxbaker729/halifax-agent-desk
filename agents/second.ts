// The same person's second agent: it shares that person's daily allowance. With the Desk
// started with DAILY_LIMIT=2 and one answer already used by the verified agent, the
// second call here is refused with 429.
//   npm run demo:second -- "15 Hummingbird Lane, Hammonds Plains"
import { deskUrl, payerKeyName, friendlyErrors, houseUrl, parseAgentArgs, payingFetch, readAgentsEnv, requireAgentValue } from "./lib.js";

friendlyErrors();

const args = parseAgentArgs(process.argv.slice(2));
if (args.warning) console.log(`WARNING: ${args.warning}`);
const env = readAgentsEnv();
const pay = payingFetch(requireAgentValue(env, "AGENT_SECOND_KEY"), requireAgentValue(env, payerKeyName(args.network)), args.network);
const url = houseUrl(deskUrl(args, env), args.address ?? "15 Hummingbird Lane, Hammonds Plains");
for (let i = 1; i <= 3; i++) {
  const r = await pay(url);
  const body = await r.json().catch(() => ({}));
  console.log(`Second agent (Self agentId ${env.AGENT_SECOND_ID ?? "?"}), call ${i} -> HTTP ${r.status}${r.status === 429 ? ` ${JSON.stringify(body)}` : ""}`);
  if (r.status === 429) break;
}
