// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * @title CIDfyer
 * @dev Store and retrieve IPFS CIDs for addresses
 * @notice This contract allows users to store CIDs mapped to their addresses
 */
contract CIDfyer {
    /// @dev Contract owner address
    address public owner;

    /// @dev Mapping from address to their stored CID
    mapping(address => string) private cidStorage;

    /**
     * @dev Emitted when a CID is stored for an address
     * @param account The address that stored the CID
     * @param cid The content identifier that was stored
     */
    event CIDStored(address indexed account, string cid);

    /**
     * @dev Emitted when owner deletes a CID entry
     * @param account The address whose CID was deleted
     * @param deletedCID The CID that was deleted
     */
    event CIDDeleted(address indexed account, string deletedCID);

    /**
     * @dev Modifier to restrict function access to contract owner only
     */
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    /**
     * @notice Contract constructor sets deployer as owner
     */
    constructor() {
        owner = msg.sender;
    }

    /**
     * @notice Store a CID for the caller's address
     * @dev Stores the CID and emits CIDStored event. Empty CIDs are allowed for deletion.
     * @param cid The content identifier to store (IPFS CID or similar)
     */
    function storeCID(string memory cid) public {
        cidStorage[msg.sender] = cid;
        emit CIDStored(msg.sender, cid);
    }

    /**
     * @notice Retrieve the CID stored for a specific address
     * @dev Returns empty string if no CID has been stored
     * @param account The address to query
     * @return The stored CID for the given address
     */
    function getCID(address account) public view returns (string memory) {
        return cidStorage[account];
    }

    /**
     * @notice Retrieve the CID stored for the caller
     * @dev Convenience function that queries the caller's own CID
     * @return The stored CID for msg.sender
     */
    function getCIDForSender() public view returns (string memory) {
        return cidStorage[msg.sender];
    }

    /**
     * @notice Delete a CID entry for any address
     * @dev Can be called by the contract owner or the account that owns the CID. Emits CIDDeleted event.
     * @param account The address whose CID should be deleted
     */
    function deleteCID(address account) public {
        require(msg.sender == owner || msg.sender == account, "Only owner or CID owner can delete");
        string memory deletedCID = cidStorage[account];
        require(bytes(deletedCID).length > 0, "No CID to delete");
        delete cidStorage[account];
        emit CIDDeleted(account, deletedCID);
    }
}
