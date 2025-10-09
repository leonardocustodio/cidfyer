# cidfyer

## Commands
npx hardhat vars set PRIVATE_KEY "INSERT_PRIVATE_KEY"

npx hardhat compile
npx hardhat test

## Local node
npx hardhat node
npx hardhat ignition deploy ./ignition/modules/CIDfyerModule.js --network localNode
npx hardhat run scripts/interact.js --network localNode
