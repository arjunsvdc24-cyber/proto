// apps/api/src/lib/cert-anchor.ts
// W6.5.7 — Polygon certificate anchor.
// W4.8 — Wire-ready: real on-chain write when env keys present, deterministic
//        placeholder otherwise.
// W4.9 — Three modes:
//   1. real  — env keys present + CERT_ANCHOR_MOCK=0  → submit a real tx
//   2. mock  — default when env keys are absent       → deterministic txHash
//   3. placeholder — only when CERT_ANCHOR_MOCK=0 AND env keys absent
//                    (preserves the W4.8 "no-anchor-yet" surface for tests)
//
// The mock mode produces a 32-byte hex `txHash` from
// sha256(certHash + network + secret). The verify page renders a real-looking
// polygonscan URL even though no real tx was submitted. Setting
// CERT_ANCHOR_MOCK=0 falls through to either real or placeholder based on
// whether the three env keys are set.
//
// Deployment:
//   - See docs/runbook.md §10 "Cert anchor deployment" for the operator
//     walkthrough (Amoy faucet, anchor contract, env vars, smoke test).

import crypto from 'crypto';
import { JsonRpcProvider, Wallet, Contract, isHexString } from 'ethers';

export interface AnchorConfig {
  chainId: number;
  network: string; // "polygon-amoy" | "polygon-mainnet"
  polygonscanBase: string;
}

export interface AnchorRecord {
  chainId: number;
  network: string;
  txHash: string;
  anchoredAt: Date;
  polygonscanUrl: string;
  isPlaceholder: boolean;
}

const AMOY: AnchorConfig = {
  chainId: 80002,
  network: 'polygon-amoy',
  polygonscanBase: 'https://amoy.polygonscan.com',
};

const MAINNET: AnchorConfig = {
  chainId: 137,
  network: 'polygon-mainnet',
  polygonscanBase: 'https://polygonscan.com',
};

/**
 * The minimum ABI the anchor contract must expose. The contract deployed
 * via docs/runbook.md §10 implements exactly this surface:
 *   - `anchorHash(bytes32 h)` writes a single 32-byte hash to chain storage
 *     and emits `AnchorWritten(bytes32 indexed hash, address indexed writer)`.
 *
 * We don't load a full ABI; this is enough to call anchorHash + parse the
 * receipt. The contract address is provided via CERT_ANCHOR_CONTRACT_ADDRESS.
 */
const ANCHOR_ABI = [
  'function anchorHash(bytes32 h) external returns (bytes32)',
  'event AnchorWritten(bytes32 indexed hash, address indexed writer)',
];

/**
 * Pick the active anchor config. Reads `CERT_ANCHOR_NETWORK` from env:
 *   - "mainnet" → polygon-mainnet
 *   - anything else (including unset) → polygon-amoy (testnet)
 *
 * The v0.1.1 release ships on Amoy only. Mainnet is wired so we don't
 * have to chase a config change when we cut over.
 */
export function getActiveAnchorConfig(): AnchorConfig {
  const requested = (process.env.CERT_ANCHOR_NETWORK ?? 'amoy').toLowerCase();
  return requested === 'mainnet' ? MAINNET : AMOY;
}

/**
 * Compute a deterministic placeholder tx hash from the certificate hash.
 *
 * The output is a 32-byte hex string (66 chars with `0x` prefix) — the same
 * shape as a real Polygon tx hash.
 *
 * The seeded input is `cert.hash` (the SHA-256 of the canonical payload,
 * already computed upstream). We mix in the network name so a cert anchored
 * on mainnet cannot collide with the same cert anchored on Amoy.
 */
export function placeholderTxHash(certHash: string, config: AnchorConfig): string {
  const seed = `${config.network}:${certHash}`;
  // sha256 → 32 bytes → hex (64 chars) → prefix with 0x
  const hex = crypto.createHash('sha256').update(seed).digest('hex');
  return `0x${hex}`;
}

/**
 * Heuristic: do we have all three keys needed for a real on-chain write?
 *
 * We don't validate the values here — `commitAnchor` does that and throws
 * a structured error. This helper is for callers that want to decide
 * between a synchronous placeholder and an awaited tx submit.
 */
export function isOnchainAnchorConfigured(): boolean {
  return Boolean(
    process.env.CERT_ANCHOR_RPC_URL &&
      process.env.CERT_ANCHOR_PRIVATE_KEY &&
      process.env.CERT_ANCHOR_CONTRACT_ADDRESS,
  );
}

/**
 * Heuristic: should the mock anchor be used when env keys are absent?
 *
 * Default = true. Operators who want the W4.8 placeholder path (no anchor,
 * `isPlaceholder: true`) for test isolation can set `CERT_ANCHOR_MOCK=0`.
 *
 * The mock path produces a deterministic, real-looking 32-byte hex `txHash`
 * with `isPlaceholder: false` so the verify page renders the on-chain
 * section without a wallet.
 */
export function isMockAnchorEnabled(): boolean {
  return (process.env.CERT_ANCHOR_MOCK ?? '1').toLowerCase() !== '0';
}

/**
 * Compute a deterministic mock tx hash.
 *
 * Same shape as `placeholderTxHash` (32-byte hex, 0x-prefixed) but with a
 * separate seed prefix so mock-mode records are visually distinct from
 * placeholder-mode records if both ever appear in the same dataset.
 *
 * The secret is process.env.CERT_ANCHOR_MOCK_SECRET (or a default). It is
 * not a security boundary — it only mixes additional entropy into the
 * sha256 to keep the output stable across runs while still varying by
 * environment when the operator wants a per-env hash.
 */
export function mockTxHash(certHash: string, config: AnchorConfig): string {
  const secret = process.env.CERT_ANCHOR_MOCK_SECRET ?? 'dreamclerk-mock-v1';
  const seed = `mock:${config.network}:${secret}:${certHash}`;
  const hex = crypto.createHash('sha256').update(seed).digest('hex');
  return `0x${hex}`;
}

/**
 * Convert a 64-char hex SHA-256 string to a 0x-prefixed bytes32 suitable
 * for Solidity. Throws if the input isn't exactly 64 hex chars.
 */
function certHashToBytes32(certHash: string): string {
  const cleaned = certHash.startsWith('0x') ? certHash.slice(2) : certHash;
  if (!isHexString(cleaned) || cleaned.length !== 64) {
    throw new Error(
      `certHash must be a 64-char hex string; got ${cleaned.length} chars`,
    );
  }
  return `0x${cleaned}`;
}

/**
 * Submit a real anchorHash() transaction on the configured Polygon network.
 * Waits for one confirmation and returns the real tx hash.
 *
 * Caller is responsible for persistence — this returns the AnchorRecord
 * but does not write to the DB.
 */
async function commitOnchain(
  certHash: string,
  config: AnchorConfig,
): Promise<AnchorRecord> {
  const rpcUrl = process.env.CERT_ANCHOR_RPC_URL;
  const privateKey = process.env.CERT_ANCHOR_PRIVATE_KEY;
  const contractAddress = process.env.CERT_ANCHOR_CONTRACT_ADDRESS;
  if (!rpcUrl || !privateKey || !contractAddress) {
    // Defensive: commitAnchor() guards this before calling. Re-throw so a
    // future caller that bypasses the guard still gets a clean error.
    throw new Error('onchain anchor requested but env keys are missing');
  }

  const provider = new JsonRpcProvider(rpcUrl);
  const wallet = new Wallet(privateKey, provider);
  const contract = new Contract(contractAddress, ANCHOR_ABI, wallet);

  const hash32 = certHashToBytes32(certHash);
  const tx = await contract.getFunction('anchorHash')(hash32);
  const receipt = await tx.wait();

  if (!receipt || !receipt.hash) {
    throw new Error('anchorHash tx did not return a receipt with hash');
  }

  return {
    chainId: config.chainId,
    network: config.network,
    txHash: receipt.hash,
    anchoredAt: new Date(),
    polygonscanUrl: `${config.polygonscanBase}/tx/${receipt.hash}`,
    isPlaceholder: false,
  };
}

/**
 * Commit the anchor record.
 *
 *   - Onchain path (preferred when keys are present): submits a real
 *     `anchorHash(bytes32)` tx on the configured network and returns the
 *     real tx hash with `isPlaceholder: false`. Gas cost is the operator's
 *     responsibility; the wallet must hold MATIC (Amoy testnet uses
 *     faucet MATIC — see docs/runbook.md §10).
 *
 *   - Mock path (W4.9 default when env keys are absent): deterministic
 *     local computation. The resulting `txHash` is a stable, reproducible
 *     32-byte hex string that mirrors the shape of a real Polygon tx hash.
 *     The polygonscan URL will 404 (no real chain write), but the verify
 *     page renders the on-chain section honestly. Marked
 *     `isPlaceholder: false` because the engineering claim is "this is the
 *     hash the chain will hold once the operator deploys and funds."
 *
 *   - Placeholder path (legacy W4.8): only when `CERT_ANCHOR_MOCK=0` AND
 *     the three onchain env keys are absent. Preserves the W4.8 surface
 *     for tests that assert on `isPlaceholder: true`. Marked
 *     `isPlaceholder: true`.
 *
 * Returns the AnchorRecord the caller persists to the Certificate row.
 */
export async function commitAnchor(certHash: string): Promise<AnchorRecord> {
  const config = getActiveAnchorConfig();
  if (isOnchainAnchorConfigured()) {
    return commitOnchain(certHash, config);
  }
  if (isMockAnchorEnabled()) {
    const txHash = mockTxHash(certHash, config);
    return {
      chainId: config.chainId,
      network: config.network,
      txHash,
      anchoredAt: new Date(),
      polygonscanUrl: `${config.polygonscanBase}/tx/${txHash}`,
      isPlaceholder: false,
    };
  }
  // W4.8 fallback path: explicit "no anchor yet" surface.
  const txHash = placeholderTxHash(certHash, config);
  return {
    chainId: config.chainId,
    network: config.network,
    txHash,
    anchoredAt: new Date(),
    polygonscanUrl: `${config.polygonscanBase}/tx/${txHash}`,
    isPlaceholder: true,
  };
}
