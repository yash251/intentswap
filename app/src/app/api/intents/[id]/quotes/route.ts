import { NextRequest, NextResponse } from "next/server";
import {
  addQuote,
  getIntent,
  getQuotes,
  getAuctionWinner,
} from "@/lib/intent-store";
import { isAuctionActive } from "@/lib/auction-engine";
import { broadcast } from "@/lib/sse-manager";
import { Quote, SubmitQuoteRequest } from "@/lib/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const quotes = getQuotes(id);
  const winnerId = getAuctionWinner(id);
  return NextResponse.json({ quotes, winnerId });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body: SubmitQuoteRequest = await request.json();

  const intent = getIntent(id);
  if (!intent) {
    return NextResponse.json({ error: "Intent not found" }, { status: 404 });
  }

  if (intent.status !== "open") {
    return NextResponse.json(
      { error: "Intent is not open" },
      { status: 400 }
    );
  }

  if (!isAuctionActive(id)) {
    return NextResponse.json(
      { error: "Auction window closed" },
      { status: 400 }
    );
  }

  if (BigInt(body.amountOut) < BigInt(intent.minAmountOut)) {
    return NextResponse.json(
      { error: "Quote below minimum amount out" },
      { status: 400 }
    );
  }

  const quote: Quote = {
    id: `${id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    intentId: id,
    solver: body.solver,
    amountOut: body.amountOut,
    createdAt: Date.now(),
  };

  addQuote(id, quote);

  broadcast({
    type: "quote_submitted",
    data: quote as unknown as Record<string, unknown>,
  });

  return NextResponse.json(quote, { status: 201 });
}
