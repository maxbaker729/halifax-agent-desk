# Test-network run (Celo Sepolia)

Test money only. Filled in as each part runs.

## ERC-8004 registration (2026-11-27)

`PUBLIC_URL=https://halifax-agent-desk.fly.dev npm run register:8004-testnet`, using a
test-only owner key through the same `registerAgent()` the MetaMask page uses.

- Registry: `0x8004A818BFB912233c491871b3d84c89A494BD9e` (Celo Sepolia)
- agentId **1206**, owner `0x817EC86b8F5a25B43340b3ddd3766b5b9ea12086`,
  tokenURI `https://halifax-agent-desk.fly.dev/agent-registration.json` (read back from the registry)
- Transaction: https://celo-sepolia.blockscout.com/tx/0x726f53d3ce86a74bbfa524edc6c2c120985bd9f8884151ae4d2c1bdce9810264 (status success)
- Attribution tag read back with `verifyTx`: `celo_c50b371fcb62`

## Paid answer, refusal, shared limit

_(owed: needs the x402 key, the mock-passport Self registrations, and the deploy)_
