import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

const PAY_TO = "0x1111111111111111111111111111111111111111";
const base = { X402_API_KEY: "test-key", SELLER_PAY_TO: PAY_TO };

describe("loadConfig", () => {
  it("testnet_defaults", () => {
    const c = loadConfig({ ...base, X402_NETWORK: "testnet" });
    expect(c.network).toBe("testnet");
    expect(c.caip2).toBe("eip155:11142220");
    expect(c.facilitatorUrl).toBe("https://api.x402.sepolia.celo.org");
    expect(c.selfNetwork).toBe("testnet");
    expect(c.attributionCodes).toEqual([]);
  });

  it("mainnet_values", () => {
    const c = loadConfig({ ...base, X402_NETWORK: "mainnet", ATTRIBUTION_CODES: "abc, def" });
    expect(c.caip2).toBe("eip155:42220");
    expect(c.facilitatorUrl).toBe("https://api.x402.celo.org");
    expect(c.selfNetwork).toBe("mainnet");
    expect(c.payTo).toBe(PAY_TO);
    expect(c.attributionCodes).toEqual(["abc", "def"]);
  });

  it("missing_pay_to_names_variable", () => {
    expect(() => loadConfig({ X402_API_KEY: "k", X402_NETWORK: "testnet" })).toThrow(/SELLER_PAY_TO/);
  });

  it("missing_api_key_names_variable", () => {
    expect(() => loadConfig({ SELLER_PAY_TO: PAY_TO })).toThrow(/X402_API_KEY/);
  });

  it("bad_network_rejected", () => {
    expect(() => loadConfig({ ...base, X402_NETWORK: "celo" })).toThrow(/X402_NETWORK/);
  });

  it("public_ids_optional", () => {
    expect(loadConfig(base).ids).toEqual({ desk8004: null, buyerSelf: null });
    expect(loadConfig({ ...base, DESK_AGENT_ID: "12", BUYER_AGENT_ID: "34" }).ids).toEqual({ desk8004: "12", buyerSelf: "34" });
  });

  it("daily_limit_default_100", () => {
    expect(loadConfig(base).dailyLimit).toBe(100);
    expect(loadConfig({ ...base, DAILY_LIMIT: "2" }).dailyLimit).toBe(2);
  });
});
