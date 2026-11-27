import { describe, expect, it } from "vitest";
import { codeFromRepo, verifyTx } from "@celo/attribution-tags";
import { createWalletClient, custom, encodeAbiParameters, encodeEventTopics, toFunctionSelector, type Hex } from "viem";
import { celoSepolia } from "viem/chains";
import { loadConfig } from "../src/config.js";
import { agentIdFromLogs, IDENTITY_REGISTRY, REGISTRY_ABI, REPO, registerAgent, registrationJson, requireAttribution } from "../src/registration.js";

const base = { X402_API_KEY: "k", SELLER_PAY_TO: "0x2222222222222222222222222222222222222222", PUBLIC_URL: "https://desk.example" };

describe("ERC-8004 registration", () => {
  it("registration_json_has_endpoint_and_x402", () => {
    const j = registrationJson(loadConfig({ ...base, X402_NETWORK: "mainnet" })) as Record<string, unknown>;
    expect(j.type).toBe("https://eips.ethereum.org/EIPS/eip-8004#registration-v1");
    expect(j.name).toBe("Halifax Agent Desk");
    expect(j.services).toEqual(expect.arrayContaining([
      { name: "web", endpoint: "https://desk.example" },
      { name: "OpenAPI", endpoint: "https://desk.example/openapi.json" },
      { name: "llms.txt", endpoint: "https://desk.example/llms.txt" },
    ]));
    expect(j.x402Support).toBe(true);
    expect(j.active).toBe(true);
    expect(j.registrations).toEqual([]);
  });

  it("registrations_filled_once_registered", () => {
    const j = registrationJson(loadConfig({ ...base, X402_NETWORK: "mainnet", DESK_AGENT_ID: "123" })) as { registrations: unknown };
    expect(j.registrations).toEqual([{ agentId: 123, agentRegistry: "eip155:42220:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" }]);
    const t = registrationJson(loadConfig({ ...base, X402_NETWORK: "testnet", DESK_AGENT_ID: "7" })) as { registrations: unknown };
    expect(t.registrations).toEqual([{ agentId: 7, agentRegistry: "eip155:11142220:0x8004A818BFB912233c491871b3d84c89A494BD9e" }]);
  });

  it("attribution_codes_required", () => {
    expect(() => requireAttribution(loadConfig(base))).toThrow(/ATTRIBUTION_CODES/);
    expect(requireAttribution(loadConfig({ ...base, ATTRIBUTION_CODES: "celo_abc" }))).toEqual(["celo_abc"]);
  });

  it("repo_code_is_the_builders_platform_derivation", () => {
    expect(REPO).toBe("maxbaker729/halifax-agent-desk");
    expect(codeFromRepo(REPO)).toBe("celo_ae74106798ee");
  });

  it("register_sends_tagged_register_call_to_the_registry", async () => {
    const sent: { to?: string; data?: Hex; from?: string }[] = [];
    const owner = "0x3333333333333333333333333333333333333333";
    const wallet = createWalletClient({
      account: owner,
      chain: celoSepolia,
      transport: custom({
        async request({ method, params }) {
          if (method === "eth_chainId") return "0x" + celoSepolia.id.toString(16);
          if (method === "eth_sendTransaction") { sent.push((params as typeof sent)[0]); return "0x" + "cd".repeat(32); }
          throw new Error(`unexpected ${method}`);
        },
      }),
    });
    const hash = await registerAgent(wallet, "testnet", "https://desk.example/agent-registration.json", ["celo_ae74106798ee"]);
    expect(hash).toBe("0x" + "cd".repeat(32));
    expect(sent[0].to?.toLowerCase()).toBe(IDENTITY_REGISTRY.testnet.toLowerCase());
    expect(sent[0].data!.startsWith(toFunctionSelector("register(string)"))).toBe(true);
    const tag = await verifyTx({ client: { getTransaction: async () => ({ input: sent[0].data, to: sent[0].to }) }, hash: hash });
    expect(tag?.codes).toEqual(["celo_ae74106798ee"]);
  });

  it("agent_id_from_registered_event", () => {
    const topics = encodeEventTopics({ abi: REGISTRY_ABI, eventName: "Registered", args: { agentId: 4242n, owner: "0x3333333333333333333333333333333333333333" } });
    const data = encodeAbiParameters([{ type: "string" }], ["https://desk.example/agent-registration.json"]);
    const logs = [{ address: IDENTITY_REGISTRY.testnet, topics, data }];
    expect(agentIdFromLogs(logs as never)).toBe(4242n);
    expect(agentIdFromLogs([])).toBeNull();
  });
});
