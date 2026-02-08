import { SuiJsonRpcClient, getJsonRpcFullnodeUrl } from "@mysten/sui/jsonRpc";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { Transaction } from "@mysten/sui/transactions";
import { decodeSuiPrivateKey } from "@mysten/sui/cryptography";

// Config
const API_BASE = process.env.API_BASE || "http://localhost:3000";
const SOLVER_PRIVATE_KEY = process.env.SOLVER_PRIVATE_KEY;
const PACKAGE_ID = process.env.NEXT_PUBLIC_PACKAGE_ID || "0x0";
const MODULE_NAME = "intent_escrow";
const CLOCK_OBJECT_ID = "0x6";

// Official Circle USDC on SUI testnet
const USDC_TYPE =
  "0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC";

// Mock price feed: how much tokenOut per tokenIn
// In production, this would query DeepBook v3 pools
const MOCK_PRICES: Record<string, Record<string, number>> = {
  "0x2::sui::SUI": {
    [USDC_TYPE]: 1.5, // 1 SUI = ~1.5 USDC (example testnet mock price)
  },
  [USDC_TYPE]: {
    "0x2::sui::SUI": 0.666,
  },
};

// Token decimals
const TOKEN_DECIMALS: Record<string, number> = {
  "0x2::sui::SUI": 9,
  [USDC_TYPE]: 6,
};

// Spread applied to mock price (solver profit margin)
const SPREAD_BPS = 50; // 0.5%

if (!SOLVER_PRIVATE_KEY) {
  console.error("SOLVER_PRIVATE_KEY env var is required");
  console.error(
    "Generate one with: sui keytool generate ed25519"
  );
  console.error("Then export the hex private key");
  process.exit(1);
}

const { secretKey } = decodeSuiPrivateKey(SOLVER_PRIVATE_KEY);
const keypair = Ed25519Keypair.fromSecretKey(secretKey);
const solverAddress = keypair.getPublicKey().toSuiAddress();
const suiClient = new SuiJsonRpcClient({ url: getJsonRpcFullnodeUrl("testnet"), network: "testnet" });

console.log(`Solver bot started`);
console.log(`Address: ${solverAddress}`);
console.log(`Listening for intents at ${API_BASE}/api/events`);

interface IntentEvent {
  id: string;
  creator: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  minAmountOut: string;
  expiryMs: number;
}

interface AuctionClosedEvent {
  intentId: string;
  winnerId: string | null;
  winnerSolver: string | null;
  amountOut: string | null;
}

// Keep track of quotes we've submitted
const pendingQuotes = new Map<
  string,
  { intentId: string; amountOut: string; intent: IntentEvent }
>();

function calculateQuote(intent: IntentEvent): string | null {
  const price = MOCK_PRICES[intent.tokenIn]?.[intent.tokenOut];
  if (!price) {
    console.log(
      `  No price feed for ${intent.tokenIn} -> ${intent.tokenOut}`
    );
    return null;
  }

  const decimalsIn = TOKEN_DECIMALS[intent.tokenIn] || 9;
  const decimalsOut = TOKEN_DECIMALS[intent.tokenOut] || 9;

  // Convert raw amount to float
  const amountInFloat = Number(intent.amountIn) / 10 ** decimalsIn;

  // Calculate output with price
  const rawOutput = amountInFloat * price;

  // Apply spread (subtract solver profit)
  const outputAfterSpread = rawOutput * (1 - SPREAD_BPS / 10000);

  // Convert back to raw amount
  const rawAmountOut = Math.floor(outputAfterSpread * 10 ** decimalsOut);

  // Check if we can meet the minimum
  if (BigInt(rawAmountOut) < BigInt(intent.minAmountOut)) {
    console.log(
      `  Quote ${rawAmountOut} is below minimum ${intent.minAmountOut}`
    );
    return null;
  }

  return rawAmountOut.toString();
}

async function submitQuote(intent: IntentEvent, amountOut: string) {
  try {
    const res = await fetch(`${API_BASE}/api/intents/${intent.id}/quotes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        solver: solverAddress,
        amountOut,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      console.log(`  Quote rejected: ${err.error}`);
      return;
    }

    const quote = await res.json();
    console.log(`  Quote submitted: ${quote.id}, offering ${amountOut}`);
    pendingQuotes.set(quote.id, { intentId: intent.id, amountOut, intent });
  } catch (err) {
    console.error(`  Failed to submit quote:`, err);
  }
}

async function fillIntent(intentId: string, amountOut: string, intent: IntentEvent) {
  console.log(`Filling intent ${intentId} with ${amountOut}...`);

  try {
    // Get solver's coins for the output token
    const coins = await suiClient.getCoins({
      owner: solverAddress,
      coinType: intent.tokenOut,
    });

    if (coins.data.length === 0) {
      console.log(`  No ${intent.tokenOut} coins available to fill`);
      return;
    }

    // Get SUI coins for gas payment
    const suiCoins = await suiClient.getCoins({
      owner: solverAddress,
      coinType: "0x2::sui::SUI",
    });

    if (suiCoins.data.length === 0) {
      console.log(`  No SUI coins available for gas`);
      return;
    }

    const tx = new Transaction();
    tx.setSender(solverAddress);
    tx.setGasBudget(50_000_000);
    tx.setGasPayment(suiCoins.data.map((c) => ({
      objectId: c.coinObjectId,
      version: c.version,
      digest: c.digest,
    })));

    const [coinToSend] = tx.splitCoins(tx.object(coins.data[0].coinObjectId), [
      tx.pure.u64(amountOut),
    ]);

    tx.moveCall({
      target: `${PACKAGE_ID}::${MODULE_NAME}::fill_intent`,
      typeArguments: [intent.tokenIn, intent.tokenOut],
      arguments: [
        tx.object(intentId),
        coinToSend,
        tx.object(CLOCK_OBJECT_ID),
      ],
    });

    const result = await suiClient.signAndExecuteTransaction({
      signer: keypair,
      transaction: tx,
    });

    console.log(`  Intent filled! Tx: ${result.digest}`);

    // Notify backend
    await fetch(`${API_BASE}/api/intents/${intentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "filled",
        filledBy: solverAddress,
        filledAmountOut: amountOut,
      }),
    });
  } catch (err) {
    console.error(`  Failed to fill intent:`, err);
  }
}

function handleIntentCreated(intent: IntentEvent) {
  console.log(`\nNew intent: ${intent.id}`);
  console.log(
    `  ${intent.amountIn} ${intent.tokenIn} -> min ${intent.minAmountOut} ${intent.tokenOut}`
  );

  const amountOut = calculateQuote(intent);
  if (amountOut) {
    console.log(`  Calculated quote: ${amountOut}`);
    submitQuote(intent, amountOut);
  }
}

function handleAuctionClosed(event: AuctionClosedEvent) {
  console.log(`\nAuction closed for ${event.intentId}`);

  if (event.winnerSolver === solverAddress && event.winnerId) {
    console.log(`  We won! Filling intent...`);
    const quoteData = pendingQuotes.get(event.winnerId);
    if (quoteData) {
      fillIntent(event.intentId, quoteData.amountOut, quoteData.intent);
      pendingQuotes.delete(event.winnerId);
    }
  } else {
    console.log(
      `  We didn't win. Winner: ${event.winnerSolver || "none"}`
    );
    // Clean up any pending quotes for this intent
    for (const [qId, data] of pendingQuotes) {
      if (data.intentId === event.intentId) {
        pendingQuotes.delete(qId);
      }
    }
  }
}

// Connect to SSE stream
function connect() {
  // Use native EventSource (available in Node 18+ with undici)
  // For environments without EventSource, we use a fetch-based approach
  console.log("Connecting to SSE stream...");

  const controller = new AbortController();

  async function streamEvents() {
    try {
      const res = await fetch(`${API_BASE}/api/events`, {
        signal: controller.signal,
        headers: { Accept: "text/event-stream" },
      });

      if (!res.body) {
        console.error("No response body");
        setTimeout(connect, 5000);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        let eventType = "";
        let eventData = "";

        for (const line of lines) {
          if (line.startsWith("event: ")) {
            eventType = line.slice(7).trim();
          } else if (line.startsWith("data: ")) {
            eventData = line.slice(6).trim();
          } else if (line === "" && eventType && eventData) {
            // End of event
            try {
              const parsed = JSON.parse(eventData);
              if (eventType === "intent_created") {
                handleIntentCreated(parsed);
              } else if (eventType === "auction_closed") {
                handleAuctionClosed(parsed);
              } else if (eventType === "connected") {
                console.log("SSE connected");
              } else if (eventType === "keepalive") {
                // Ignore keepalive
              }
            } catch {
              // Skip unparseable events
            }
            eventType = "";
            eventData = "";
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      console.error("SSE connection error:", err);
    }

    console.log("SSE stream ended. Reconnecting in 5s...");
    setTimeout(connect, 5000);
  }

  streamEvents();

  // Handle graceful shutdown
  process.on("SIGINT", () => {
    console.log("\nShutting down solver bot...");
    controller.abort();
    process.exit(0);
  });
}

connect();
