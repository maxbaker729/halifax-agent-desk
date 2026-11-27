// x402 pricing for the paid route, and the facilitator client.
import { HTTPFacilitatorClient } from "@x402/core/server";
import type { FacilitatorClient, RoutesConfig } from "@x402/core/http";
import { paymentMiddleware, x402ResourceServer } from "@x402/hono";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import type { MiddlewareHandler } from "hono";
import type { Config } from "./config.js";

export const PRICE = "10000"; // US$0.01 in 6-decimal stablecoin base units

// Explicit price objects only: a bare "$0.01" silently prices in USDC.
export const ASSETS = {
  "eip155:42220": [
    { asset: "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e", extra: { name: "Tether USD", version: "1" }, symbol: "USD₮" },
    { asset: "0xcebA9300f2b948710d2653dD7B07f33A8B32118C", extra: { name: "USDC", version: "2" }, symbol: "USDC" },
  ],
  "eip155:11142220": [
    { asset: "0x01C5C0122039549AD1493B8220cABEdD739BC44E", extra: { name: "USDC", version: "2" }, symbol: "USDC" },
  ],
} as const;

export function paymentRoutes(config: Config): RoutesConfig {
  return {
    "GET /v1/house": {
      accepts: ASSETS[config.caip2].map((a) => ({
        scheme: "exact",
        network: config.caip2,
        payTo: config.payTo,
        price: { amount: PRICE, asset: a.asset, extra: { ...a.extra } },
      })),
      description: "One Halifax (HRM) property-assessment answer: assessed vs taxable (capped) value, history, tax now and after a sale.",
      mimeType: "application/json",
    },
  };
}

export function createFacilitator(config: Config): FacilitatorClient {
  return new HTTPFacilitatorClient({
    url: config.facilitatorUrl,
    createAuthHeaders: async () => {
      const h = { "X-API-Key": config.x402ApiKey };
      return { verify: h, settle: h, supported: h };
    },
  });
}

export function paymentGate(config: Config, facilitator: FacilitatorClient): MiddlewareHandler {
  const server = new x402ResourceServer(facilitator);
  server.register("eip155:*", new ExactEvmScheme());
  return paymentMiddleware(paymentRoutes(config), server);
}
