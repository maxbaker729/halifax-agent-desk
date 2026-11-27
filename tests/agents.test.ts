import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { explorerTx, parseAgentArgs, readAgentsEnv, requireAgentValue, writeAgentValue } from "../agents/lib.js";

describe("demo agent helpers", () => {
  it("missing_key_explains_which_command_to_run", () => {
    expect(() => requireAgentValue({}, "AGENT_VERIFIED_KEY")).toThrow(/npm run register:self -- --name verified/);
    expect(() => requireAgentValue({}, "AGENT_SECOND_KEY")).toThrow(/--name second/);
    expect(() => requireAgentValue({}, "DEMO_PAYER_KEY")).toThrow(/DEMO_PAYER_KEY=.*\.env\.agents/s);
    expect(requireAgentValue({ AGENT_VERIFIED_KEY: "0xabc" }, "AGENT_VERIFIED_KEY")).toBe("0xabc");
  });

  it("refuses_mainnet_without_explicit_flag", () => {
    const old = process.env.X402_NETWORK;
    process.env.X402_NETWORK = "mainnet";
    try {
      expect(parseAgentArgs(["12 Example Ave"]).network).toBe("testnet"); // the environment never selects mainnet
    } finally {
      process.env.X402_NETWORK = old;
    }
    const m = parseAgentArgs(["--network", "mainnet", "12 Example Ave, Dartmouth"]);
    expect(m.network).toBe("mainnet");
    expect(m.address).toBe("12 Example Ave, Dartmouth");
    expect(m.warning).toMatch(/real money/i);
    expect(parseAgentArgs(["--network", "testnet"]).warning).toBeUndefined();
    expect(() => parseAgentArgs(["--network", "celo"])).toThrow(/testnet.*mainnet/);
  });

  it("parses_name_and_url", () => {
    expect(parseAgentArgs(["--name", "second", "--url", "https://desk.example/"])).toMatchObject({ name: "second", url: "https://desk.example" });
    expect(() => parseAgentArgs(["--name", "third"])).toThrow(/verified.*second/);
  });

  it("write_value_upserts_privately_and_reads_back", () => {
    const p = join(mkdtempSync(join(tmpdir(), "had-agents-")), ".env.agents");
    writeFileSync(p, "# keep this comment\nDESK_URL=http://localhost:8787\n");
    writeAgentValue(p, "AGENT_VERIFIED_KEY", "0xsecret1");
    writeAgentValue(p, "AGENT_VERIFIED_KEY", "0xsecret2");
    writeAgentValue(p, "AGENT_VERIFIED_ID", "17");
    const text = readFileSync(p, "utf8");
    expect(text).toContain("# keep this comment");
    expect(text.match(/AGENT_VERIFIED_KEY=/g)).toHaveLength(1);
    expect(readAgentsEnv(p)).toMatchObject({ DESK_URL: "http://localhost:8787", AGENT_VERIFIED_KEY: "0xsecret2", AGENT_VERIFIED_ID: "17" });
    expect(statSync(p).mode & 0o777).toBe(0o600);
  });

  it("explorer_links_per_network", () => {
    expect(explorerTx("mainnet", "0xabc")).toBe("https://celoscan.io/tx/0xabc");
    expect(explorerTx("testnet", "0xabc")).toBe("https://celo-sepolia.blockscout.com/tx/0xabc");
  });
});
