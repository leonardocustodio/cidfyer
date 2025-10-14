// Cloudflare Worker for IPFS Upload with On-Chain Payment Verification

export default {
    async fetch(request, env) {
        // Handle CORS preflight
        if (request.method === 'OPTIONS') {
            return handleCORS();
        }

        // Route handling
        const url = new URL(request.url);

        if (url.pathname === '/upload' && request.method === 'POST') {
            return handleUpload(request, env);
        }

        if (url.pathname === '/verify' && request.method === 'POST') {
            return handleVerification(request, env);
        }

        return jsonResponse({ error: 'Not found' }, 404);
    }
};

/**
 * Handle file upload after payment verification
 */
async function handleUpload(request, env) {
    try {
        const formData = await request.formData();
        const file = formData.get('file');
        const userAddress = formData.get('address');
        const cid = formData.get('cid'); // The CID from user's transaction

        if (!file || !userAddress || !cid) {
            return jsonResponse({
                error: 'Missing required fields: file, address, and cid'
            }, 400);
        }

        // Normalize addresses for comparison
        const normalizedAddress = userAddress.toLowerCase();

        // Step 1: Check if this CID was registered by this user on-chain
        const registration = await checkCIDRegistration(cid, normalizedAddress, env);

        if (!registration.exists) {
            return jsonResponse({
                error: 'CID not found in contract. Please register and pay first.'
            }, 403);
        }

        if (registration.verified) {
            return jsonResponse({
                error: 'This CID has already been processed.'
            }, 400);
        }

        if (registration.owner.toLowerCase() !== normalizedAddress) {
            return jsonResponse({
                error: 'CID is not registered to this address.'
            }, 403);
        }

        // Step 2: Check file size against declared size
        const fileSize = file.size;
        const declaredSize = registration.declaredSize;
        const tolerance = registration.tolerance;
        const maxAllowedSize = declaredSize + (declaredSize * tolerance / 100);

        console.log(`File size: ${fileSize}, Declared: ${declaredSize}, Max allowed: ${maxAllowedSize}`);

        if (fileSize > maxAllowedSize) {
            // File is too large - user loses their payment
            // We still need to notify the contract, but we don't upload
            return jsonResponse({
                error: 'File size exceeds declared size',
                details: {
                    actualSize: fileSize,
                    declaredSize: declaredSize,
                    maxAllowedSize: maxAllowedSize,
                    message: 'Payment forfeited due to size mismatch. Please register a new file with correct size.'
                }
            }, 400);
        }

        // Step 3: Upload to IPFS
        const uploadResult = await uploadToIPFS(file, cid, env);

        // Step 4: Get actual IPFS size
        const ipfsStats = await getIPFSStats(uploadResult.hash, env);

        // Step 5: Verify on-chain (this updates the contract with actual size)
        // Note: This should be called by your backend with proper auth
        const verificationData = {
            cid: cid,
            address: userAddress,
            actualSize: ipfsStats.cumulativeSize
        };

        return jsonResponse({
            success: true,
            ipfsHash: uploadResult.hash,
            fileSize: fileSize,
            ipfsSize: ipfsStats.cumulativeSize,
            declaredSize: declaredSize,
            message: 'File uploaded successfully. Verification in progress.',
            verificationData: verificationData
        }, 200);

    } catch (error) {
        console.error('Upload error:', error);
        return jsonResponse({
            error: 'Internal server error',
            details: error.message
        }, 500);
    }
}

/**
 * Handle backend verification (called by trusted backend to update contract)
 * This endpoint should be protected with authentication
 */
async function handleVerification(request, env) {
    try {
        // Verify request is from authorized backend
        const authHeader = request.headers.get('Authorization');
        if (!authHeader || authHeader !== `Bearer ${env.BACKEND_SECRET}`) {
            return jsonResponse({ error: 'Unauthorized' }, 401);
        }

        const { cid, address, actualSize } = await request.json();

        if (!cid || !address || !actualSize) {
            return jsonResponse({
                error: 'Missing required fields: cid, address, actualSize'
            }, 400);
        }

        // Call contract to verify the file
        const result = await verifyFileOnChain(address, cid, actualSize, env);

        return jsonResponse({
            success: result.success,
            txHash: result.txHash,
            message: result.success ? 'File verified on-chain' : 'Verification failed'
        }, 200);

    } catch (error) {
        console.error('Verification error:', error);
        return jsonResponse({
            error: 'Internal server error',
            details: error.message
        }, 500);
    }
}

/**
 * Check if a CID is registered in the contract
 */
async function checkCIDRegistration(cid, userAddress, env) {
    try {
        const CONTRACT_ADDRESS = env.CONTRACT_ADDRESS;
        const RPC_URL = env.RPC_URL;

        // Call getFileByCID(string cid) returns (FileInfo)
        // FileInfo struct: (string cid, uint256 declaredSize, uint256 actualSize, bool verified, uint256 timestamp)

        const functionSignature = '0x' + keccak256Text('getFileByCID(string)').slice(0, 8);

        // Encode string parameter (CID)
        const cidHex = stringToHex(cid);
        const offset = '0000000000000000000000000000000000000000000000000000000000000020'; // offset to string data
        const length = (cid.length).toString(16).padStart(64, '0');
        const data = functionSignature + offset + length + cidHex;

        const response = await fetch(RPC_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: '2.0',
                method: 'eth_call',
                params: [{
                    to: CONTRACT_ADDRESS,
                    data: data
                }, 'latest'],
                id: 1
            })
        });

        const result = await response.json();

        if (result.error) {
            // CID doesn't exist
            return { exists: false };
        }

        // Parse the FileInfo struct from result
        // This is simplified - you may need to use ethers.js for complex parsing
        const resultData = result.result.slice(2);

        // Parse struct fields (simplified)
        const declaredSize = parseInt(resultData.slice(64, 128), 16);
        const actualSize = parseInt(resultData.slice(128, 192), 16);
        const verified = parseInt(resultData.slice(192, 256), 16) === 1;

        // Get tolerance from contract
        const tolerance = await getContractTolerance(env);

        // Get CID owner
        const owner = await getCIDOwner(cid, env);

        return {
            exists: true,
            declaredSize: declaredSize,
            actualSize: actualSize,
            verified: verified,
            owner: owner,
            tolerance: tolerance
        };

    } catch (error) {
        console.error('Registration check error:', error);
        return { exists: false };
    }
}

/**
 * Get the size tolerance from contract
 */
async function getContractTolerance(env) {
    try {
        const CONTRACT_ADDRESS = env.CONTRACT_ADDRESS;
        const RPC_URL = env.RPC_URL;

        // Call sizeTolerance() public view returns (uint256)
        const functionSignature = '0x' + keccak256Text('sizeTolerance()').slice(0, 8);

        const response = await fetch(RPC_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: '2.0',
                method: 'eth_call',
                params: [{
                    to: CONTRACT_ADDRESS,
                    data: functionSignature
                }, 'latest'],
                id: 1
            })
        });

        const result = await response.json();
        return parseInt(result.result, 16);

    } catch (error) {
        console.error('Tolerance check error:', error);
        return 5; // Default 5%
    }
}

/**
 * Get CID owner from contract
 */
async function getCIDOwner(cid, env) {
    // This would call a mapping lookup on the contract
    // Simplified for now - you'd implement similar to checkCIDRegistration
    return '0x0000000000000000000000000000000000000000';
}

/**
 * Verify file on-chain by sending transaction
 * This requires a private key with ETH to pay for gas
 */
async function verifyFileOnChain(address, cid, actualSize, env) {
    // This would require:
    // 1. Building a transaction to call verifyFile(address, string, uint256)
    // 2. Signing it with your backend private key
    // 3. Broadcasting it to the network

    // For security, this should be done by a separate backend service
    // that has access to the private key, not in the edge worker

    console.log(`Would verify on-chain: ${address}, ${cid}, ${actualSize}`);

    return {
        success: true,
        txHash: '0x...' // Placeholder
    };
}

/**
 * Upload file to IPFS with specific CID verification
 */
async function uploadToIPFS(file, expectedCID, env) {
    try {
        const IPFS_API_URL = env.IPFS_API_URL;
        const IPFS_API_KEY = env.IPFS_API_KEY;

        const ipfsFormData = new FormData();
        ipfsFormData.append('file', file);

        // Upload to IPFS with pinning
        const uploadResponse = await fetch(`${IPFS_API_URL}/add?pin=true&cid-version=1`, {
            method: 'POST',
            headers: IPFS_API_KEY ? {
                'Authorization': `Bearer ${IPFS_API_KEY}`
            } : {},
            body: ipfsFormData
        });

        if (!uploadResponse.ok) {
            throw new Error(`IPFS upload failed: ${uploadResponse.statusText}`);
        }

        const ipfsResult = await uploadResponse.json();

        // Verify the CID matches what user claimed
        if (ipfsResult.Hash !== expectedCID) {
            // Unpin the uploaded file since it doesn't match
            await unpinFromIPFS(ipfsResult.Hash, env);
            throw new Error(`CID mismatch. Expected: ${expectedCID}, Got: ${ipfsResult.Hash}`);
        }

        return {
            hash: ipfsResult.Hash,
            name: ipfsResult.Name,
            size: ipfsResult.Size
        };

    } catch (error) {
        console.error('IPFS upload error:', error);
        throw error;
    }
}

/**
 * Unpin a file from IPFS
 */
async function unpinFromIPFS(cid, env) {
    try {
        const IPFS_API_URL = env.IPFS_API_URL;
        const IPFS_API_KEY = env.IPFS_API_KEY;

        await fetch(`${IPFS_API_URL}/pin/rm?arg=${cid}`, {
            method: 'POST',
            headers: IPFS_API_KEY ? {
                'Authorization': `Bearer ${IPFS_API_KEY}`
            } : {}
        });
    } catch (error) {
        console.error('IPFS unpin error:', error);
    }
}

/**
 * Get IPFS object statistics
 */
async function getIPFSStats(ipfsHash, env) {
    try {
        const IPFS_API_URL = env.IPFS_API_URL;
        const IPFS_API_KEY = env.IPFS_API_KEY;

        const statsResponse = await fetch(`${IPFS_API_URL}/object/stat?arg=${ipfsHash}`, {
            method: 'POST',
            headers: IPFS_API_KEY ? {
                'Authorization': `Bearer ${IPFS_API_KEY}`
            } : {}
        });

        if (!statsResponse.ok) {
            throw new Error(`IPFS stats failed: ${statsResponse.statusText}`);
        }

        const stats = await statsResponse.json();

        return {
            hash: ipfsHash,
            numLinks: stats.NumLinks,
            blockSize: stats.BlockSize,
            linksSize: stats.LinksSize,
            dataSize: stats.DataSize,
            cumulativeSize: stats.CumulativeSize
        };

    } catch (error) {
        console.error('IPFS stats error:', error);
        throw error;
    }
}

/**
 * Helper: Simple keccak256 for function signatures
 * In production, use js-sha3 library
 */
function keccak256Text(text) {
    // Placeholder - use js-sha3 in production
    // import { keccak256 } from 'js-sha3';
    // return keccak256(text);
    return 'a9059cbb'; // Placeholder
}

/**
 * Helper: Convert string to hex
 */
function stringToHex(str) {
    let hex = '';
    for (let i = 0; i < str.length; i++) {
        hex += str.charCodeAt(i).toString(16).padStart(2, '0');
    }
    // Pad to 32-byte boundary
    return hex.padEnd(Math.ceil(hex.length / 64) * 64, '0');
}

/**
 * Helper: CORS handler
 */
function handleCORS() {
    return new Response(null, {
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        }
    });
}

/**
 * Helper: JSON response
 */
function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status: status,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
        }
    });
}
