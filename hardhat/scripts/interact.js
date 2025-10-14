const hre = require('hardhat');

async function main() {
    // Replace it with your deployed contract address
    const contractAddress = '0xE9B4f05ed48224e3277A50125E65745418A9d66d';

    // Get the contract instance
    const CIDfyer = await hre.ethers.getContractFactory('CIDfyer');
    const cidfyer = await CIDfyer.attach(contractAddress);

    // Get the signer
    const [signer] = await hre.ethers.getSigners();
    console.log('Interacting with contract as:', signer.address);

    // Store a CID
    const testCID = 'QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG';
    console.log(`\nStoring CID: ${testCID}...`);
    const storeTx = await cidfyer.storeCID(testCID);
    await storeTx.wait();
    console.log('CID stored successfully');

    // Retrieve the CID for the sender
    const myCID = await cidfyer.getCIDForSender();
    console.log('My stored CID:', myCID);

    // Retrieve CID for a specific address
    const cidForAddress = await cidfyer.getCID(signer.address);
    console.log('CID for address:', cidForAddress);

    // Check owner
    const owner = await cidfyer.owner();
    console.log('\nContract owner:', owner);

    // Example: Delete your own CID
    // Uncomment below to test deletion:
    /*
    console.log(`\nDeleting my CID...`);
    const deleteTx = await cidfyer.deleteCID(signer.address);
    await deleteTx.wait();
    console.log('CID deleted successfully');
    */

    // Example: Owner deleting another address's CID
    // Uncomment below to test owner deletion (only works if you're the owner):
    /*
    const addressToDelete = 'SOME_OTHER_ADDRESS_HERE';
    console.log(`\nOwner deleting CID for address: ${addressToDelete}...`);
    const ownerDeleteTx = await cidfyer.deleteCID(addressToDelete);
    await ownerDeleteTx.wait();
    console.log('CID deleted by owner successfully');
    */
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
