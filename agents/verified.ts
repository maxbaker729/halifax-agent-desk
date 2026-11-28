// The verified buyer: signs with its Self Agent ID and pays US$0.01 over x402.
//   npm run demo:verified -- "15 Hummingbird Lane, Hammonds Plains"
//   npm run demo:verified -- --network mainnet "<address>"
import { decodePaymentResponseHeader } from "@x402/core/http";
import { deskUrl, payerKeyName, explorerTx, friendlyErrors, houseUrl, parseAgentArgs, payingFetch, readAgentsEnv, requireAgentValue } from "./lib.js";
import { printAnswer } from "./print.js";

friendlyErrors();

const args = parseAgentArgs(process.argv.slice(2));
if (!args.address) {
  console.error('Usage: npm run demo:verified -- [--network mainnet] "<civic number street, community>"');
  process.exit(1);
}
if (args.warning) console.log(`WARNING: ${args.warning}`);
const env = readAgentsEnv();
const pay = payingFetch(requireAgentValue(env, "AGENT_VERIFIED_KEY"), requireAgentValue(env, payerKeyName(args.network)), args.network);

const r = await pay(houseUrl(deskUrl(args, env), args.address));
console.log(`Verified agent (Self agentId ${env.AGENT_VERIFIED_ID ?? "?"}) -> HTTP ${r.status}`);
const body = await r.json().catch(() => ({}));
if (r.status === 200) {
  printAnswer(body);
  const pr = r.headers.get("payment-response");
  if (pr) {
    const tx = decodePaymentResponseHeader(pr).transaction;
    console.log(`\nPaid US$0.01. Transaction: ${tx}\n  ${explorerTx(args.network, tx)}`);
  }
} else {
  console.log(JSON.stringify(body, null, 2));
}
