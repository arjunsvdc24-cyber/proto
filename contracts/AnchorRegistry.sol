// contracts/AnchorRegistry.sol
// SPDX-License-Identifier: MIT
//
// Minimal cert-anchor registry. One event per hash, indexed by issuer.
// Hash is the keccak256 / SHA-256 of the certificate JSON, stored as bytes32.
// No revocation, no upgradability — by design. A fraudulent cert is a
// dispute, not a state-machine problem. See runbook §10.
pragma solidity ^0.8.20;

contract AnchorRegistry {
    event HashAnchored(bytes32 indexed hash, address indexed anchorer, uint256 timestamp);

    function anchorHash(bytes32 hash) external {
        emit HashAnchored(hash, msg.sender, block.timestamp);
    }
}
