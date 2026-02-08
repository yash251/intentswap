import { Intent, Quote } from "./types";

// In-memory store — resets on server restart (fine for hackathon)
const intents = new Map<string, Intent>();
const quotes = new Map<string, Quote[]>(); // intentId -> quotes
const auctionWinners = new Map<string, string>(); // intentId -> winning quoteId

export function addIntent(intent: Intent): void {
  intents.set(intent.id, intent);
  quotes.set(intent.id, []);
}

export function getIntent(id: string): Intent | undefined {
  return intents.get(id);
}

export function getAllIntents(filter?: {
  creator?: string;
  status?: string;
}): Intent[] {
  let result = Array.from(intents.values());
  if (filter?.creator) {
    result = result.filter((i) => i.creator === filter.creator);
  }
  if (filter?.status) {
    result = result.filter((i) => i.status === filter.status);
  }
  return result.sort((a, b) => b.createdAt - a.createdAt);
}

export function updateIntent(
  id: string,
  updates: Partial<Intent>
): Intent | undefined {
  const intent = intents.get(id);
  if (!intent) return undefined;
  const updated = { ...intent, ...updates };
  intents.set(id, updated);
  return updated;
}

export function addQuote(intentId: string, quote: Quote): void {
  const list = quotes.get(intentId) || [];
  list.push(quote);
  quotes.set(intentId, list);
}

export function getQuotes(intentId: string): Quote[] {
  return quotes.get(intentId) || [];
}

export function getBestQuote(intentId: string): Quote | undefined {
  const list = quotes.get(intentId) || [];
  if (list.length === 0) return undefined;
  return list.reduce((best, q) =>
    BigInt(q.amountOut) > BigInt(best.amountOut) ? q : best
  );
}

export function setAuctionWinner(intentId: string, quoteId: string): void {
  auctionWinners.set(intentId, quoteId);
}

export function getAuctionWinner(intentId: string): string | undefined {
  return auctionWinners.get(intentId);
}
