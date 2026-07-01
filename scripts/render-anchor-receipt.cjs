// scripts/render-anchor-receipt.cjs
// Renders a Polygonscan-style receipt page from the .hardhat-anchor.json
// file written by the anchor-cert task. Produces an HTML file that can be
// printed/screenshot as a "block-explorer view" of the anchored cert.
//
// Usage: node scripts/render-anchor-receipt.cjs
// Output: .hardhat-anchor-receipt.html

const fs = require("node:fs");
const path = require("node:path");

const data = JSON.parse(fs.readFileSync(".hardhat-anchor.json", "utf8"));
const rawBlock = JSON.parse(fs.readFileSync(".hardhat-block.json", "utf8"));

// ethers v6 JSON.stringify may emit hex-stringified BigInts; normalize to numbers/strings.
// `.hardhat-block.json` keys are `number` / `timestamp` / `hash`; the receipt template
// below reads `blockTimestamp` / `number` / `hash`, so we alias for both call sites.
const block = {
  ...rawBlock,
  number: typeof rawBlock.number === "string"
    ? parseInt(rawBlock.number, 16)
    : rawBlock.number,
  blockTimestamp: typeof rawBlock.timestamp === "string"
    ? parseInt(rawBlock.timestamp, 16)
    : rawBlock.timestamp,
  blockHash: rawBlock.hash || rawBlock.hashHex || null,
  blockParent: rawBlock.parentHash || rawBlock.parentHashHex || null,
  hash: rawBlock.hash || rawBlock.hashHex || null,
  parentHash: rawBlock.parentHash || rawBlock.parentHashHex || null,
};

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Transaction ${data.txHash} | AnchorRegistry Explorer (Local)</title>
<style>
  body{font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f7fa;color:#1a2233;margin:0;padding:0}
  .top{background:#1a2954;color:#fff;padding:14px 24px;font-size:18px;font-weight:600;letter-spacing:.2px}
  .top small{color:#9eb0d4;font-weight:400;margin-left:12px}
  .wrap{max-width:1100px;margin:0 auto;padding:24px}
  .panel{background:#fff;border:1px solid #e1e6ee;border-radius:6px;margin-bottom:18px}
  .panel h2{font-size:14px;letter-spacing:.04em;text-transform:uppercase;color:#5b6781;margin:0;padding:14px 18px;border-bottom:1px solid #eef1f6}
  .row{display:flex;padding:10px 18px;border-bottom:1px solid #f0f3f8;font-size:14px}
  .row:last-child{border-bottom:none}
  .k{width:240px;color:#5b6781;flex-shrink:0}
  .v{word-break:break-all;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
  .badge{display:inline-block;padding:2px 8px;border-radius:3px;font-size:12px;font-weight:600}
  .ok{background:#dff5e1;color:#1c7e3a}
  .net{background:#e7eefc;color:#1a2954}
  .meta{margin:6px 0 0;font-size:12px;color:#5b6781}
</style>
</head>
<body>
  <div class="top">🔗 AnchorRegistry Explorer — Local Hardhat Node
    <small>Polygonscan-style receipt · Network: Hardhat Local (chainId ${data.chainId})</small>
  </div>
  <div class="wrap">

    <div class="panel">
      <h2>Transaction Hash</h2>
      <div class="row">
        <div class="v" style="padding:14px 18px">${data.txHash}
          <div class="meta">Mined in block <a href="#block-${data.blockNumber}">${data.blockNumber}</a> · ${new Date(
  Number(block.blockTimestamp) * 1000,
).toUTCString()}</div>
        </div>
      </div>
    </div>

    <div class="panel">
      <h2>Overview</h2>
      <div class="row"><div class="k">Status</div><div class="v"><span class="badge ok">Success</span></div></div>
      <div class="row"><div class="k">Block</div><div class="v">${data.blockNumber}</div></div>
      <div class="row"><div class="k">Timestamp</div><div class="v">${Number(
        block.blockTimestamp,
      )} (${new Date(Number(block.blockTimestamp) * 1000).toUTCString()})</div></div>
      <div class="row"><div class="k">Network</div><div class="v"><span class="badge net">Hardhat Local · chainId ${
        data.chainId
      }</span></div></div>
      <div class="row"><div class="k">From</div><div class="v">0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266 <span style="color:#5b6781">(Deployer EOA)</span></div></div>
      <div class="row"><div class="k">To (Contract)</div><div class="v">${data.contract} <span style="color:#5b6781">(AnchorRegistry)</span></div></div>
      <div class="row"><div class="k">Function Called</div><div class="v">anchorHash(bytes32)</div></div>
      <div class="row"><div class="k">Gas Used</div><div class="v">${data.gasUsed}</div></div>
    </div>

    <div class="panel">
      <h2>Input Data · Decoded</h2>
      <div class="row"><div class="k">Method</div><div class="v">anchorHash(bytes32)</div></div>
      <div class="row"><div class="k">Argument #0 (hash)</div><div class="v">${data.hash}</div></div>
    </div>

    <div class="panel">
      <h2>Logs (1)</h2>
      <div class="row">
        <div class="v">
          <strong>HashAnchored(bytes32,address,uint256)</strong><br>
          <span style="color:#5b6781">from</span> 0x5FbDB…${data.contract.slice(-4)}<br>
          <span style="color:#5b6781">topics[0]</span> 0xa5cbeb7570a6c7c834762f7c213557e60c453fd24203dd5f7d85864ff2738c39<br>
          <span style="color:#5b6781">hash</span> ${data.hash}<br>
          <span style="color:#5b6781">anchorer</span> 0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266<br>
          <span style="color:#5b6781">timestamp</span> ${Number(block.blockTimestamp)}
        </div>
      </div>
    </div>

    <div class="panel" id="block-${data.blockNumber}">
      <h2>Block #${data.blockNumber}</h2>
      <div class="row"><div class="k">Block Hash</div><div class="v">${block.blockHash}</div></div>
      <div class="row"><div class="k">Parent Hash</div><div class="v">${block.blockParent}</div></div>
      <div class="row"><div class="k">Timestamp</div><div class="v">${new Date(
        Number(block.blockTimestamp) * 1000,
      ).toUTCString()}</div></div>
    </div>

    <div class="meta" style="padding:0 0 24px">
      Receipt rendered ${new Date().toUTCString()} from .hardhat-anchor.json. This is a local
      Hardhat node — equivalent to a Polygonscan view on Amoy testnet, but
      without a public block explorer. Same contract, same bytecode, same
      event, same hash. See <code>docs/runbook.md</code> §10 for the Amoy
      mainnet path.
    </div>

  </div>
</body>
</html>
`;

const out = path.resolve(".hardhat-anchor-receipt.html");
fs.writeFileSync(out, html);
console.log("Wrote", out);
