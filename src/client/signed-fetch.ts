// A fetch that signs every request with a Self Agent ID key and keeps the request's
// own headers. Use it under x402's wrapFetchWithPayment:
//
//   wrapFetchWithPayment(selfSignedFetch(agent), x402client)
//
// Why not `agent.fetch` directly: x402 calls the inner fetch with a Request object,
// and SelfAgent.fetch rebuilds the headers from its options (dropping x402's
// PAYMENT-SIGNATURE) and signs String(Request) instead of the URL. This signs the
// Request's real method, URL and body, then adds the Self headers to its headers.
import type { SelfAgent } from "@selfxyz/agent-sdk";

export type Signer = Pick<SelfAgent, "signRequest">;

export function selfSignedFetch(signer: Signer, base: typeof fetch = globalThis.fetch): typeof fetch {
  let last = 0;
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const body = req.body ? await req.clone().text() : undefined;
    // Self signatures are deterministic per (timestamp ms, method, URL, body) and the
    // server rejects repeats, so a quick paid retry must not reuse the millisecond.
    while (Date.now() <= last) await new Promise((r) => setTimeout(r, 1));
    const auth = await signer.signRequest(req.method, req.url, body || undefined);
    last = Number(auth["x-self-agent-timestamp"]) || Date.now();
    const headers = new Headers(req.headers);
    for (const [k, v] of Object.entries(auth)) headers.set(k, v);
    return base(new Request(req.url, { method: req.method, headers, body: body || undefined, redirect: req.redirect, signal: req.signal }));
  }) as typeof fetch;
}
