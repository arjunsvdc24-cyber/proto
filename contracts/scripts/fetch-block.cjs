// contracts/scripts/fetch-block.cjs
// Fetches the block for the .hardhat-anchor.json tx and writes
// .hardhat-block.json in the shape render-anchor-receipt.cjs expects.
//
// Usage:  node contracts/scripts/fetch-block.cjs

const fs = require("node:fs");
const http = require("node:http");

const anchor = JSON.parse(fs.readFileSync(".hardhat-anchor.json", "utf8"));
const blockNumHex = "0x" + anchor.blockNumber.toString(16);

function rpc(method, params) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ jsonrpc: "2.0", method, params, id: 1 });
    const req = http.request(
      {
        host: "127.0.0.1",
        port: 8545,
        method: "POST",
        path: "/",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        let chunks = "";
        res.on("data", (c) => (chunks += c));
        res.on("end", () => {
          const j = JSON.parse(chunks);
          if (j.error) return reject(j.error);
          resolve(j.result);
        });
      }
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

(async () => {
  const b = await rpc("eth_getBlockByNumber", [blockNumHex, false]);
  const block = {
    number:    parseInt(b.number, 16),
    timestamp: parseInt(b.timestamp, 16),
    hash:      b.hash,
    parentHash: b.parentHash,
    transactionsRoot: b.transactionsRoot,
    stateRoot:  b.stateRoot,
    gasUsed:    b.gasUsed,
    gasLimit:   b.gasLimit,
    miner:      b.miner,
  };
  fs.writeFileSync(".hardhat-block.json", JSON.stringify(block, null, 2));
  console.log(JSON.stringify(block, null, 2));
})();