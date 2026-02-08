export type IntentStatus = "open" | "filled" | "cancelled";

export interface Intent {
  id: string; // on-chain object ID
  creator: string; // SUI address
  tokenIn: string; // fully qualified type e.g. "0x2::sui::SUI"
  tokenOut: string;
  amountIn: string; // raw amount as string (u64)
  minAmountOut: string;
  expiryMs: number;
  status: IntentStatus;
  createdAt: number; // unix ms
  filledBy?: string; // solver address
  filledAmountOut?: string;
  txDigest?: string; // on-chain tx digest
}

export interface Quote {
  id: string;
  intentId: string;
  solver: string; // solver address
  amountOut: string; // offered amount
  createdAt: number;
}

export interface CreateIntentRequest {
  id: string; // on-chain object ID after deposit tx
  creator: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  minAmountOut: string;
  expiryMs: number;
  txDigest: string;
}

export interface SubmitQuoteRequest {
  solver: string;
  amountOut: string;
}

export type SSEEventType =
  | "intent_created"
  | "quote_submitted"
  | "auction_closed"
  | "intent_filled"
  | "intent_cancelled"
  | "keepalive";

export interface SSEEvent {
  type: SSEEventType;
  data: Record<string, unknown>;
}
