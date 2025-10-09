# CIDfyer + PinIT

> CIDfyer is a one-to-one account to CID mapping
> PinIT is a one-to-many account to CID mapping with pay for storage at IPFS

## Deployed

Deployed to: 0xb046bDCB25C353af8947198839C3B1F34D1318AA
https://blockscout-passet-hub.parity-testnet.parity.io/address/0xb046bDCB25C353af8947198839C3B1F34D1318AA

## Building

```bash
npm install
npx hardhat vars set PRIVATE_KEY "INSERT_PRIVATE_KEY"
npx hardhat compile
```

## Testing
```bash
npx hardhat test
```

## Deploying to Local node

```bash
npx hardhat node
npx hardhat ignition deploy ./ignition/modules/CIDfyerModule.js --network localNode
```

## Deploying to PAsset Hub

```bash
npx hardhat ignition deploy ./ignition/modules/CIDfyerModule.js --network passetHub
```

## Interacting with it

```bash
# For local node
npx hardhat run scripts/interact.js --network localNode
# For PAsset Hub
npx hardhat run scripts/interact.js --network passetHub
```
