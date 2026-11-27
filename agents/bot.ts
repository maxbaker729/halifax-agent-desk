// The anonymous bot: the same request with no Self signature. Expect 403 and no price.
//   npm run demo:bot -- "15 Hummingbird Lane, Hammonds Plains"
import { deskUrl, friendlyErrors, houseUrl, parseAgentArgs, readAgentsEnv } from "./lib.js";

friendlyErrors();

const args = parseAgentArgs(process.argv.slice(2));
const r = await fetch(houseUrl(deskUrl(args, readAgentsEnv()), args.address ?? "15 Hummingbird Lane, Hammonds Plains"));
console.log(`Anonymous bot -> HTTP ${r.status}${r.headers.get("payment-required") ? " (a price was shown!)" : " (no price shown)"}`);
console.log(JSON.stringify(await r.json().catch(() => ({})), null, 2));
