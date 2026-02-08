import { AUCTION_WINDOW_MS } from "./constants";
import { getBestQuote, getIntent, setAuctionWinner } from "./intent-store";
import { broadcast } from "./sse-manager";

const activeTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function startAuction(intentId: string): void {
  if (activeTimers.has(intentId)) return;

  const timer = setTimeout(() => {
    closeAuction(intentId);
  }, AUCTION_WINDOW_MS);

  activeTimers.set(intentId, timer);
}

function closeAuction(intentId: string): void {
  activeTimers.delete(intentId);

  const intent = getIntent(intentId);
  if (!intent || intent.status !== "open") return;

  const bestQuote = getBestQuote(intentId);

  if (bestQuote) {
    setAuctionWinner(intentId, bestQuote.id);
    broadcast({
      type: "auction_closed",
      data: {
        intentId,
        winnerId: bestQuote.id,
        winnerSolver: bestQuote.solver,
        amountOut: bestQuote.amountOut,
      },
    });
  } else {
    // No quotes received — intent stays open for cancellation
    broadcast({
      type: "auction_closed",
      data: {
        intentId,
        winnerId: null,
        winnerSolver: null,
        amountOut: null,
      },
    });
  }
}

export function cancelAuction(intentId: string): void {
  const timer = activeTimers.get(intentId);
  if (timer) {
    clearTimeout(timer);
    activeTimers.delete(intentId);
  }
}

export function isAuctionActive(intentId: string): boolean {
  return activeTimers.has(intentId);
}
