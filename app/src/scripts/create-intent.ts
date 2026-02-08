import { SuiJsonRpcClient, getJsonRpcFullnodeUrl } from "@mysten/sui/jsonRpc";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { Transaction } from "@mysten/sui/transactions";
import { decodeSuiPrivateKey } from "@mysten/sui/cryptography";

const PACKAGE_ID = process.env.NEXT_PUBLIC_PACKAGE_ID!;
const MODULE_NAME = "intent_escrow";
const CLOCK_OBJECT_ID = "0x6";
const API_BASE = process.env.API_BASE || "http://localhost:3000";

const SUI_TYPE = "0x2::sui::SUI";
const USDC_TYPE =
  "0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC";

const TOKEN_DECIMALS: Record<string, number> = {
  SUI: 9,
  USDC: 6,
};

const TOKEN_TYPES: Record<string, string> = {
  SUI: SUI_TYPE,
  USDC: USDC_TYPE,
};

// Parse CLI args
const args = process.argv.slice(2);
if (args.length < 4) {
  console.log("Usage: create-intent <tokenIn> <amountIn> <tokenOut> <minAmountOut>");
  console.log("Example: create-intent SUI 0.1 USDC 0.1");
  process.exit(1);
}

const [tokenInSymbol, amountInStr, tokenOutSymbol, minAmountOutStr] = args;

const PRIVATE_KEY = process.env.USER_PRIVATE_KEY;
if (!PRIVATE_KEY) {
  console.error("USER_PRIVATE_KEY env var is required");
  process.exit(1);
}

const { secretKey } = decodeSuiPrivateKey(PRIVATE_KEY);
const keypair = Ed25519Keypair.fromSecretKey(secretKey);
const address = keypair.getPublicKey().toSuiAddress();

const suiClient = new SuiJsonRpcClient({
  url: getJsonRpcFullnodeUrl("testnet"),
  network: "testnet",
});

const tokenInType = TOKEN_TYPES[tokenInSymbol];
const tokenOutType = TOKEN_TYPES[tokenOutSymbol];
const decimalsIn = TOKEN_DECIMALS[tokenInSymbol];
const decimalsOut = TOKEN_DECIMALS[tokenOutSymbol];

if (!tokenInType || !tokenOutType) {
  console.error(`Unknown token. Supported: ${Object.keys(TOKEN_TYPES).join(", ")}`);
  process.exit(1);
}

const rawAmountIn = BigInt(Math.floor(parseFloat(amountInStr) * 10 ** decimalsIn)).toString();
const rawMinAmountOut = BigInt(Math.floor(parseFloat(minAmountOutStr) * 10 ** decimalsOut)).toString();
const expiryMs = Date.now() + 30_000 + 60_000; // 30s auction + 1 min buffer

console.log(`Creating intent from ${address}`);
console.log(`  Swap: ${amountInStr} ${tokenInSymbol} -> min ${minAmountOutStr} ${tokenOutSymbol}`);
console.log(`  Raw: ${rawAmountIn} -> min ${rawMinAmountOut}`);

const tx = new Transaction();

const [coinToDeposit] = tx.splitCoins(tx.gas, [tx.pure.u64(rawAmountIn)]);

tx.moveCall({
  target: `${PACKAGE_ID}::${MODULE_NAME}::create_intent`,
  typeArguments: [tokenInType, tokenOutType],
  arguments: [
    coinToDeposit,
    tx.pure.u64(rawMinAmountOut),
    tx.pure.u64(expiryMs),
    tx.object(CLOCK_OBJECT_ID),
  ],
});

console.log("Signing and executing...");

const result = await suiClient.signAndExecuteTransaction({
  signer: keypair,
  transaction: tx,
  options: { showObjectChanges: true },
});

console.log(`Transaction: ${result.digest}`);

// Find created Intent object
const createdObject = result.objectChanges?.find(
  (change) => change.type === "created" && change.objectType?.includes("Intent")
);

if (!createdObject || createdObject.type !== "created") {
  console.error("Could not find created intent object");
  console.log("Object changes:", JSON.stringify(result.objectChanges, null, 2));
  process.exit(1);
}

const intentId = createdObject.objectId;
console.log(`Intent created: ${intentId}`);

// Register with backend
const res = await fetch(`${API_BASE}/api/intents`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    id: intentId,
    creator: address,
    tokenIn: tokenInType,
    tokenOut: tokenOutType,
    amountIn: rawAmountIn,
    minAmountOut: rawMinAmountOut,
    expiryMs,
    txDigest: result.digest,
  }),
});

if (res.ok) {
  console.log("Intent registered with backend. Auction is live for 30s!");
  console.log(`View at: ${API_BASE}/intents/${intentId}`);
} else {
  console.error("Failed to register with backend:", await res.text());
}
