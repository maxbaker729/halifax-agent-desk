// Starts the Desk: npm start (reads .env via node --env-file if present).
import { serve } from "@hono/node-server";
import { SelfAgentVerifier } from "@selfxyz/agent-sdk";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { openDb } from "./db.js";
import { SELF_AGENT_LIMIT } from "./gate/identity.js";
import { createFacilitator } from "./payment.js";

const config = loadConfig();
const verifier = SelfAgentVerifier.create().network(config.selfNetwork).sybilLimit(SELF_AGENT_LIMIT).build();
const app = createApp({ config, db: openDb(config.dbPath), verifier, facilitator: createFacilitator(config) });
const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => console.log(`Halifax Agent Desk on :${port} (${config.network}, ${config.caip2})`));
