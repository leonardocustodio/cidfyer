const { buildModule } = require('@nomicfoundation/hardhat-ignition/modules');

module.exports = buildModule('CIDfyerModule', (m) => {
    const storage = m.contract('CIDfyer');

    return { storage };
});
