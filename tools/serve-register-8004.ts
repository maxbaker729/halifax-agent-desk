// npm run register:8004 -- --network mainnet
// Serves a local page where MetaMask signs the Desk's ERC-8004 registration.
// Reads PUBLIC_URL and ATTRIBUTION_CODES from .env. Nothing here holds a key.
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";

const args = process.argv.slice(2);
const i = args.indexOf("--network");
const network = i >= 0 ? args[i + 1] : "testnet";
if (network !== "testnet" && network !== "mainnet") {
  console.error("--network must be testnet or mainnet");
  process.exit(1);
}
if (existsSync(".env")) process.loadEnvFile(".env");
const publicUrl = (process.env.PUBLIC_URL ?? "").replace(/\/$/, "");
const codes = (process.env.ATTRIBUTION_CODES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
if (!codes.length) {
  console.error("Missing ATTRIBUTION_CODES in .env (the hackathon's attribution code). Every transaction must carry it.");
  process.exit(1);
}
if (!/^https:\/\//.test(publicUrl) && network === "mainnet") {
  console.error(`PUBLIC_URL must be the Desk's public https address before registering on mainnet (it goes on-chain). Now: "${publicUrl}"`);
  process.exit(1);
}
const cfg = { network, uri: `${publicUrl}/agent-registration.json`, codes };

const bundle = await build({ entryPoints: [join(import.meta.dirname, "register-8004-browser.ts")], bundle: true, format: "esm", platform: "browser", write: false, minify: true });
const js = bundle.outputFiles[0].text;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Register the Halifax Agent Desk</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 16px;background:#fbfaf7;color:#1b1f24}
button{font:inherit;padding:10px 18px;border-radius:8px;border:0;background:#1f4e79;color:#fff;cursor:pointer}button:disabled{opacity:.5}
code{background:#f1efe9;padding:1px 5px;border-radius:4px;word-break:break-all}.warn{background:#fff4d6;padding:10px 14px;border-radius:8px}</style></head>
<body><h1>Register the Halifax Agent Desk (ERC-8004)</h1>
${network === "mainnet" ? '<p class="warn"><b>Celo mainnet.</b> This is a real transaction: it costs a little CELO for gas, and the account you approve with becomes the Desk\'s on-chain owner. Use "Hackathon payout".</p>' : "<p>Celo Sepolia test network.</p>"}
<p>Registry: the canonical ERC-8004 Identity Registry. Registration file: <code>${cfg.uri}</code></p>
<p>Attribution tag: <code>${codes.join(", ")}</code></p>
<p><button id="go">Connect MetaMask and register</button></p><p id="status"></p>
<script>window.DESK=${JSON.stringify(cfg)}</script><script type="module">${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;

const port = 8790;
createServer((_, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(html);
}).listen(port, "127.0.0.1", () => {
  console.log(`Open http://localhost:${port} in the browser that has MetaMask (${network}). Ctrl+C when done.`);
});
