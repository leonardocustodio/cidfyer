// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * @title PinIT
 * @dev Store and retrieve IPFS CIDs with payment per file
 * @notice Users pay per byte upfront with declared size.
 */
contract PinIT {
    /// @dev Contract owner address
    address public owner;

    /// @dev Price per byte in wei (e.g., 1 gwei = 1000000000 wei)
    uint256 public pricePerByte;

    /// @dev Struct to store file information
    struct FileInfo {
        string cid;
        uint256 size; // Size in bytes
    }

    /// @dev Mapping from address to array of their files
    mapping(address => FileInfo[]) private userFiles;

    /// @dev Mapping from CID to owner address for quick lookup
    mapping(string => address) private cidToOwner;

    /// @dev Reentrancy guard
    bool private locked;

    /**
     * @dev Emitted when a file is registered with payment
     * @param account The address that registered the file
     * @param cid The content identifier
     * @param size Size declared by the user
     * @param amountPaid Amount paid in wei
     * @param fileIndex Index of the file in user's array
     */
    event FileRegistered(
        address indexed account,
        string cid,
        uint256 size,
        uint256 amountPaid,
        uint256 fileIndex
    );

    /**
     * @dev Emitted when a file is deleted
     * @param account The address that owned the file
     * @param cid The CID that was deleted
     */
    event FileDeleted(address indexed account, string cid);

    /**
     * @dev Emitted when owner withdraws funds
     * @param amount Amount withdrawn in wei
     */
    event FundsWithdrawn(address indexed owner, uint256 amount);

    /**
     * @notice Contract constructor
     * @param _pricePerByte Price per byte in wei
     */
    constructor(uint256 _pricePerByte) {
        owner = msg.sender;
        pricePerByte = _pricePerByte;
    }

    /**
     * @dev Modifier to prevent reentrancy attacks
     */
    modifier noReentrant() {
        require(!locked, "No reentrancy");
        locked = true;
        _;
        locked = false;
    }

    /**
     * @notice Register a new file with payment
     * @dev User pays upfront for declared size.
     * @param cid The IPFS content identifier
     * @param size Size of the file in bytes
     */
    function registerFile(string memory cid, uint256 size) public payable noReentrant {
        require(bytes(cid).length > 0, "CID cannot be empty");
        require(size > 0, "Declared size must be greater than 0");
        require(cidToOwner[cid] == address(0), "CID already registered");

        uint256 requiredPayment = size * pricePerByte;
        require(msg.value >= requiredPayment, "Insufficient payment");

        // Store file info
        FileInfo memory newFile = FileInfo({
            cid: cid,
            size: size
        });

        userFiles[msg.sender].push(newFile);
        cidToOwner[cid] = msg.sender;

        uint256 fileIndex = userFiles[msg.sender].length - 1;

        emit FileRegistered(msg.sender, cid, size, msg.value, fileIndex);

        // Refund excess payment using call instead of transfer
        if (msg.value > requiredPayment) {
            uint256 refundAmount = msg.value - requiredPayment;
            (bool success, ) = payable(msg.sender).call{value: refundAmount}("");
            require(success, "Refund failed");
        }
    }

    /**
     * @notice Get all files for a specific address
     * @param account The address to query
     * @return Array of FileInfo structs
     */
    function getFiles(address account) public view returns (FileInfo[] memory) {
        return userFiles[account];
    }

    /**
     * @notice Get files for the caller
     * @return Array of FileInfo structs
     */
    function getMyFiles() public view returns (FileInfo[] memory) {
        return userFiles[msg.sender];
    }

    /**
     * @notice Get a specific file by CID
     * @param cid The content identifier
     * @return FileInfo struct
     */
    function getFileByCID(string memory cid) public view returns (FileInfo memory) {
        require(cidToOwner[cid] != address(0), "CID not found");
        address account = cidToOwner[cid];
        FileInfo[] storage files = userFiles[account];

        for (uint256 i = 0; i < files.length; i++) {
            if (keccak256(bytes(files[i].cid)) == keccak256(bytes(cid))) {
                return files[i];
            }
        }

        revert("File not found");
    }

    /**
     * @notice Delete a file
     * @dev Can be called by owner or file owner
     * @param cid The CID to delete
     */
    function deleteFile(string memory cid) public {
        require(cidToOwner[cid] != address(0), "CID not found");
        address account = cidToOwner[cid];
        require(msg.sender == owner || msg.sender == account, "Not authorized");

        FileInfo[] storage files = userFiles[account];

        for (uint256 i = 0; i < files.length; i++) {
            if (keccak256(bytes(files[i].cid)) == keccak256(bytes(cid))) {
                emit FileDeleted(account, cid);

                // Remove from mappings
                delete cidToOwner[cid];

                // Remove from array (swap with last element and pop)
                files[i] = files[files.length - 1];
                files.pop();

                return;
            }
        }
    }

    /**
     * @notice Update price per byte
     * @param newPrice New price in wei per byte
     */
    function setPricePerByte(uint256 newPrice) public {
        require(msg.sender == owner, "Only owner can update price");
        pricePerByte = newPrice;
    }

    /**
     * @notice Withdraw accumulated funds
     */
    function withdraw() public noReentrant {
        require(msg.sender == owner, "Only owner can withdraw");
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");

        emit FundsWithdrawn(owner, balance);

        // Use call instead of transfer (recommended pattern)
        (bool success, ) = payable(owner).call{value: balance}("");
        require(success, "Withdrawal failed");
    }

    /**
     * @notice Transfer ownership
     * @param newOwner Address of new owner
     */
    function transferOwnership(address newOwner) public {
        require(msg.sender == owner, "Only owner can transfer ownership");
        require(newOwner != address(0), "Invalid new owner");
        owner = newOwner;
    }

    /**
     * @notice Get contract balance
     */
    function getBalance() public view returns (uint256) {
        return address(this).balance;
    }
}
