# CIDfyer

> A one-to-one account to CID mapping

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
