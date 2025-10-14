const { expect } = require('chai');
const { ethers } = require('hardhat');

describe('CIDfyer', function () {
    let cidfyer;
    let owner;
    let addr1;
    let addr2;

    beforeEach(async function () {
        // Get signers
        [owner, addr1, addr2] = await ethers.getSigners();

        // Deploy the CIDfyer contract
        const CIDfyer = await ethers.getContractFactory('CIDfyer');
        cidfyer = await CIDfyer.deploy();
        await cidfyer.waitForDeployment();
    });

    describe('Deployment', function () {
        it('Should set the correct owner', async function () {
            expect(await cidfyer.owner()).to.equal(owner.address);
        });

        it('Should return empty string for uninitialized address', async function () {
            expect(await cidfyer.getCID(addr1.address)).to.equal('');
        });
    });

    describe('CID Storage', function () {
        it('Should store a CID for the sender', async function () {
            const testCID = 'QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG';
            await cidfyer.connect(addr1).storeCID(testCID);
            expect(await cidfyer.getCID(addr1.address)).to.equal(testCID);
        });

        it('Should emit CIDStored event when storing', async function () {
            const testCID = 'QmTestCID123';
            await expect(cidfyer.connect(addr1).storeCID(testCID))
                .to.emit(cidfyer, 'CIDStored')
                .withArgs(addr1.address, testCID);
        });

        it('Should allow storing empty CID', async function () {
            const testCID = 'QmTest';
            await cidfyer.connect(addr1).storeCID(testCID);
            await cidfyer.connect(addr1).storeCID('');
            expect(await cidfyer.getCID(addr1.address)).to.equal('');
        });

        it('Should overwrite existing CID', async function () {
            const cid1 = 'QmFirst';
            const cid2 = 'QmSecond';
            await cidfyer.connect(addr1).storeCID(cid1);
            await cidfyer.connect(addr1).storeCID(cid2);
            expect(await cidfyer.getCID(addr1.address)).to.equal(cid2);
        });

        it('Should return correct CID using getCIDForSender', async function () {
            const testCID = 'QmSender';
            await cidfyer.connect(addr1).storeCID(testCID);
            expect(await cidfyer.connect(addr1).getCIDForSender()).to.equal(testCID);
        });
    });

    describe('Multiple Users', function () {
        it('Should maintain separate storage for different users', async function () {
            const ownerCID = 'QmOwnerCID';
            const addr1CID = 'QmAddr1CID';

            await cidfyer.connect(owner).storeCID(ownerCID);
            await cidfyer.connect(addr1).storeCID(addr1CID);

            expect(await cidfyer.getCID(owner.address)).to.equal(ownerCID);
            expect(await cidfyer.getCID(addr1.address)).to.equal(addr1CID);
        });

        it('Should not affect other users when storing', async function () {
            const addr1CID = 'QmAddr1';
            const addr2CID = 'QmAddr2';

            await cidfyer.connect(addr1).storeCID(addr1CID);
            await cidfyer.connect(addr2).storeCID(addr2CID);

            expect(await cidfyer.getCID(addr1.address)).to.equal(addr1CID);
            expect(await cidfyer.getCID(addr2.address)).to.equal(addr2CID);
        });
    });

    describe('CID Deletion', function () {
        beforeEach(async function () {
            // Setup: addr1 stores a CID
            await cidfyer.connect(addr1).storeCID('QmTestCID');
        });

        it('Should allow user to delete their own CID', async function () {
            await cidfyer.connect(addr1).deleteCID(addr1.address);
            expect(await cidfyer.getCID(addr1.address)).to.equal('');
        });

        it('Should allow owner to delete any CID', async function () {
            await cidfyer.connect(owner).deleteCID(addr1.address);
            expect(await cidfyer.getCID(addr1.address)).to.equal('');
        });

        it('Should emit CIDDeleted event when deleting', async function () {
            const storedCID = await cidfyer.getCID(addr1.address);
            await expect(cidfyer.connect(addr1).deleteCID(addr1.address))
                .to.emit(cidfyer, 'CIDDeleted')
                .withArgs(addr1.address, storedCID);
        });

        it('Should revert if non-owner tries to delete another user CID', async function () {
            await expect(
                cidfyer.connect(addr2).deleteCID(addr1.address)
            ).to.be.revertedWith('Only owner or CID owner can delete');
        });

        it('Should revert if trying to delete non-existent CID', async function () {
            await expect(
                cidfyer.connect(addr2).deleteCID(addr2.address)
            ).to.be.revertedWith('No CID to delete');
        });
    });

    describe('Edge Cases', function () {
        it('Should handle long CID strings', async function () {
            const longCID = 'bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi';
            await cidfyer.connect(addr1).storeCID(longCID);
            expect(await cidfyer.getCID(addr1.address)).to.equal(longCID);
        });

        it('Should handle special characters in CID', async function () {
            const specialCID = 'Qm123-ABC_xyz';
            await cidfyer.connect(addr1).storeCID(specialCID);
            expect(await cidfyer.getCID(addr1.address)).to.equal(specialCID);
        });

        it('Should return empty for zero address', async function () {
            expect(await cidfyer.getCID(ethers.ZeroAddress)).to.equal('');
        });
    });
});
