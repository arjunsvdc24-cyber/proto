// hardhat.config.cjs — local-only deploy path.
// deploy-anchor and anchor-cert both run against a running node on :8545,
// not the in-process Hardhat. This keeps state across separate CLI calls.

const { task } = require("hardhat/config");

const ANCHOR_ABI = [
  "function anchorHash(bytes32 h) external",
  "event HashAnchored(bytes32 indexed hash, address indexed anchorer, uint256 timestamp)"
];

task("deploy-anchor", "Deploy AnchorRegistry to a running node on --rpc")
  .addOptionalParam("rpc", "RPC URL", "http://127.0.0.1:8545")
  .addOptionalParam("key", "Signer private key", "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80")
  .addOptionalParam("save", "Output path", ".hardhat-deploy.json")
  .setAction(async (args) => {
    const { ethers } = require("ethers");
    const provider = new ethers.JsonRpcProvider(args.rpc);
    const wallet = new ethers.Wallet(args.key, provider);
    // Use the artifact directly so we don't depend on the in-process compiler
    const fs = require("node:fs");
    const path = require("node:path");
    const artifact = JSON.parse(fs.readFileSync(
      path.join("artifacts", "contracts", "AnchorRegistry.sol", "AnchorRegistry.json"),
      "utf8"
    ));
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
    const c = await factory.deploy();
    await c.waitForDeployment();
    const addr = await c.getAddress();
    console.log("AnchorRegistry deployed to:", addr);
    const out = {
      address: addr,
      chainId: Number((await provider.getNetwork()).chainId),
      rpc: args.rpc,
      deployer: wallet.address,
    };
    fs.writeFileSync(args.save, JSON.stringify(out, null, 2));
    console.log("Wrote", args.save);
  });

task("anchor-cert", "Submit a 32-byte hash to a live AnchorRegistry")
  .addParam("contract", "Deployed AnchorRegistry address")
  .addParam("hash", "32-byte hex (0x...) to anchor")
  .addOptionalParam("rpc", "RPC URL", "http://127.0.0.1:8545")
  .addOptionalParam("key", "Signer private key", "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80")
  .addOptionalParam("save", "Output path", ".hardhat-anchor.json")
  .setAction(async (args) => {
    const { ethers } = require("ethers");
    const provider = new ethers.JsonRpcProvider(args.rpc);
    const wallet = new ethers.Wallet(args.key, provider);
    const c = new ethers.Contract(args.contract, ANCHOR_ABI, wallet);
    const tx = await c.anchorHash(args.hash);
    console.log("Sent tx:", tx.hash);
    const receipt = await tx.wait();
    console.log("Mined in block:", receipt.blockNumber, "status:", receipt.status);
    const fs = require("node:fs");
    const out = {
      contract: args.contract,
      hash: args.hash,
      txHash: tx.hash,
      blockNumber: receipt.blockNumber,
      status: receipt.status,
      gasUsed: receipt.gasUsed.toString(),
      network: "hardhat-local",
      chainId: Number((await provider.getNetwork()).chainId),
      anchoredAt: new Date().toISOString(),
    };
    fs.writeFileSync(args.save, JSON.stringify(out, null, 2));
    console.log("Wrote", args.save);
  });

module.exports = {
  solidity: { version: "0.8.20" },
  networks: {
    hardhat: { chainId: 31337 },
  },
};
