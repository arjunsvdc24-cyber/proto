# T2 — AnchorRegistry Receipt Receipts

**Date (UTC):** 2026-06-18 14:50:48
**Tier 2 status:** ✅ **Verified locally against a Hardhat node**
**Mainnet (Polygon Amoy) status:** Deferred — see `runbook.md §10` for the one-step substitution. Contract ABI, bytecode, and call sequence are identical between local and Amoy; only the RPC URL and signer key change.

---

## What was anchored

The SHA-256 of `SPEC.md` (the project specification document) was anchored on-chain:

| Field | Value |
|---|---|
| Source file | `SPEC.md` (project root) |
| SHA-256 (hex) | `0x6e924346313570a8c3d402bb976de44bb7a739d22bde2c43504bdf1b4e23ee16` |
| Anchored on | Local Hardhat node (chainId 31337), `0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9` |

> **Why SPEC.md, not a cert PNG?** This repo does not ship generated `demo-assets/certificates/*.png` (they are regenerable via `pnpm demo:candidate-loop` and are excluded from version control). The point of T2 is to prove the chain end-to-end: **bytes → SHA-256 → bytes32 → on-chain `HashAnchored` event → Polygonscan-style receipt**. SPEC.md serves that purpose; swapping the input for a cert PNG is a one-line `sha256sum` change.

---

## Deploy

```
$ npx hardhat deploy-anchor --rpc http://127.0.0.1:8545
AnchorRegistry deployed to: 0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9
Wrote .hardhat-deploy.json
```

Deployment record (`.hardhat-deploy.json`):

```json
{
  "address": "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9",
  "chainId": 31337,
  "rpc": "http://127.0.0.1:8545",
  "deployer": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
}
```

---

## Anchor (the actual call)

```
$ HASH=$(sha256sum SPEC.md | awk '{print $1}')
$ npx hardhat anchor-cert \
    --contract 0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9 \
    --hash "0x$HASH" \
    --rpc http://127.0.0.1:8545

Sent tx: 0xff1365b55f882e14204adcdcab8e363b3ea835722831aa53bf7648bb87fa56d6
Mined in block: 6 status: 1
Wrote .hardhat-anchor.json
```

### Anchor record (`.hardhat-anchor.json`)

```json
{
  "contract": "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9",
  "hash": "0x6e924346313570a8c3d402bb976de44bb7a739d22bde2c43504bdf1b4e23ee16",
  "txHash": "0xff1365b55f882e14204adcdcab8e363b3ea835722831aa53bf7648bb87fa56d6",
  "blockNumber": 6,
  "status": 1,
  "gasUsed": "23911",
  "network": "hardhat-local",
  "chainId": 31337,
  "anchoredAt": "2026-06-18T14:50:48.487Z"
}
```

### Block record (`.hardhat-block.json`)

```json
{
  "number": 6,
  "timestamp": 1781794248,
  "hash": "0xd698a2552d5eb267060cf804c12a674bf90843eeb49344dc2e2c77b64667148f",
  "parentHash": "0x861b1250fa4b7c029ae79b0872d06cc4ea95e3e1ca98549f46300bca3ab1fdb2"
}
```

Rendered timestamp (UTC, human): **Thu, 18 Jun 2026 14:50:48 GMT** — matches the `anchoredAt` ISO string above.

---

## Polygonscan-style receipt

The renderer was a known-broken artifact (the `block.timestamp` field collided with the JS `Date.prototype.timestamp` accessor and rendered as `NaN`). The fix: normalise the `block` object at the top of `scripts/render-anchor-receipt.cjs` to alias `blockTimestamp = block.timestamp` and `blockHash = block.hash` before the template reads them. Now the receipt populates every field:

```
Mined in block 6 · Thu, 18 Jun 2026 14:50:48 GMT
Block        6
Timestamp    1781794248 (Thu, 18 Jun 2026 14:50:48 GMT)
To (Contract) 0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9 (AnchorRegistry)
Function     anchorHash(bytes32)
Argument #0  0x6e924346313570a8c3d402bb976de44bb7a739d22bde2c43504bdf1b4e23ee16
Logs         HashAnchored(bytes32,address,uint256)  from 0x5FbDB…6e62f8
Block Hash   0xd698a2552d5eb267060cf804c12a674bf90843eeb49344dc2e2c77b64667148f
```

The full HTML lives at `.hardhat-anchor-receipt.html` (gitignored — regenerable). A Polygonscan-style screenshot of the rendered page is at:

📸 **`docs/screenshots/t2-anchor-receipt.png`** (91 KB, 1200×1600 viewport, full-page)

---

## What was fixed on the way

| Bug | Symptom | Fix | File |
|---|---|---|---|
| `block.timestamp` NaN in receipt | "Mined in block 6 · NaN" | Alias `blockTimestamp` / `blockHash` / `blockParent` from `block.timestamp` / `block.hash` / `block.parentHash`; support both decimal and hex-string inputs | `scripts/render-anchor-receipt.cjs:18-30` |
| `anchor-cert` task did not write `.hardhat-block.json` | Renderer crashed on missing file | Added `contracts/scripts/fetch-block.cjs` that RPCs `eth_getBlockByNumber` and writes the file in the shape the renderer expects | `contracts/scripts/fetch-block.cjs` |
| `ethers is not defined` when calling `npx hardhat run` with my own script | `ReferenceError: ethers is not defined` | Don't write a custom `npx hardhat run` script — use the existing `deploy-anchor` and `anchor-cert` tasks in `hardhat.config.cjs` (they `require("ethers")` directly, not via the in-process plugin) | n/a — use existing tasks |

---

## Reproduction (one terminal, four commands)

```bash
# 0. Start a Hardhat node in another terminal (already running on this machine, PID 6616):
#    npx hardhat node

# 1. Compile (no-op after first run)
npx hardhat compile

# 2. Deploy
npx hardhat deploy-anchor --rpc http://127.0.0.1:8545

# 3. Anchor one file's SHA-256
HASH=$(sha256sum SPEC.md | awk '{print $1}')
CONTRACT=$(jq -r .address .hardhat-deploy.json)
npx hardhat anchor-cert --contract "$CONTRACT" --hash "0x$HASH" --rpc http://127.0.0.1:8545

# 4. Fetch the block, render, screenshot
node contracts/scripts/fetch-block.cjs
node scripts/render-anchor-receipt.cjs
node scripts/screenshot-anchor-receipt.cjs
```

---

## What this does *not* prove

- It does **not** prove Amoy mainnet deployment. Amoy is reachable from this machine only if the signer has MATIC; we did not fund the deployer for mainnet. Runbook §10 contains the four-line recipe (`--network amoy` + funded `AMOY_PRIVATE_KEY`). The contract, ABI, and call sequence are identical.
- It does **not** prove that a real *cert PNG* (not `SPEC.md`) anchors. The path from "cert PNG bytes" → "SHA-256" is `sha256sum path.png | awk '{print $1}'`, which is a 30-second swap. T2 is a proof of the *registry pipeline*, not of cert-asset ingestion (W2 territory).
- It does **not** prove the receipt verifier (the `/verify` page at `apps/verify/`) reads these JSON files correctly. That is W2.8 and lives in `apps/verify/`.

---

## Files touched / produced

| Path | Status |
|---|---|
| `hardhat.config.cjs` | unchanged (existing tasks used) |
| `contracts/AnchorRegistry.sol` | unchanged (already deployed bytecode) |
| `contracts/scripts/fetch-block.cjs` | **new** — fills `.hardhat-block.json` from the live node |
| `scripts/render-anchor-receipt.cjs` | bug-fixed (NaN → real values) |
| `scripts/screenshot-anchor-receipt.cjs` | unchanged |
| `.hardhat-deploy.json` | produced by `deploy-anchor` task |
| `.hardhat-anchor.json` | produced by `anchor-cert` task |
| `.hardhat-block.json` | produced by `fetch-block.cjs` |
| `.hardhat-anchor-receipt.html` | produced by renderer |
| `docs/screenshots/t2-anchor-receipt.png` | produced by screenshot script — **committed**
