// Saves the x402 API key from the clipboard into .env, so nobody has to open the hidden
// file. Copy the key on x402.celo.org, then run: npm run -s save:x402-key
// The key is never printed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const key = execFileSync("pbpaste", { encoding: "utf8" }).trim();
if (!/^x402_[A-Za-z0-9_-]{8,}$/.test(key)) {
  console.error("The clipboard doesn't hold an x402 key (it should start with x402_). Copy the key on x402.celo.org first, then run this again.");
  process.exit(1);
}
const path = ".env";
const text = existsSync(path) ? readFileSync(path, "utf8") : "";
const lines = text.split("\n");
const i = lines.findIndex((l) => l.startsWith("X402_API_KEY="));
if (i >= 0) lines[i] = `X402_API_KEY=${key}`;
else lines.splice(lines.length - (lines.at(-1) === "" ? 1 : 0), 0, `X402_API_KEY=${key}`);
writeFileSync(path, lines.join("\n"), { mode: 0o600 });
console.log("Saved the x402 key in .env. Tell Claude it's saved.");
