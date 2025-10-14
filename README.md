# CIDfyer + PinIT

> CIDfyer is a one-to-one account to CID mapping
> PinIT is a one-to-many account to CID mapping with pay for storage at IPFS

## Deployed

### PinIT
Deployed to: [0xb046bDCB25C353af8947198839C3B1F34D1318AA](https://blockscout-passet-hub.parity-testnet.parity.io/address/0xb046bDCB25C353af8947198839C3B1F34D1318AA)

### CIDfyer
Deployed to: [0x7527675D08079a81017525911Bb0E5B3cC0010Ff](https://blockscout-passet-hub.parity-testnet.parity.io/address/0xE9B4f05ed48224e3277A50125E65745418A9d66d)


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

### Installing Foundry

```bash
curl -L https://raw.githubusercontent.com/paritytech/foundry-polkadot/refs/heads/master/foundryup/install | bash
foundryup-polkadot
```

### Compiling

```bash
forge build --resolc
```

### Deploying (without constructor)

```bash
forge create CIDfyer \
    --rpc-url https://testnet-passet-hub-eth-rpc.polkadot.io \
    --private-key <INSERT_PRIVATE_KEY> \
    --resolc
```

### Deploying (with constructor)

```bash
forge create PinIT \
    --rpc-url https://testnet-passet-hub-eth-rpc.polkadot.io \
    --private-key <INSERT_PRIVATE_KEY> \
    --constructor-args 1000000 \
    --resolc
 ```

## Interacting with it through code

```bash
# For local node
npx hardhat run scripts/interact.js --network localNode
# For PAsset Hub
npx hardhat run scripts/interact.js --network passetHub
```

## Interacting with it through UI

You can use [index_cidfyer.html](./index_cidfyer.html) to interact with CIDfyer.

Or, [index_pintit.html](./index_pintit.html) to interact with PinIT.
