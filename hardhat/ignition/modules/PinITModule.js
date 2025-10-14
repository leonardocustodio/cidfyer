const { buildModule } = require('@nomicfoundation/hardhat-ignition/modules');

module.exports = buildModule('PinITModule', (m) => {
    const storage = m.contract('PinIT', [10000000]);

    return { storage };
});
