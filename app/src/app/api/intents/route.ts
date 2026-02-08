import { NextRequest, NextResponse } from "next/server";
import { addIntent, getAllIntents } from "@/lib/intent-store";
import { startAuction } from "@/lib/auction-engine";
import { broadcast } from "@/lib/sse-manager";
import { CreateIntentRequest, Intent } from "@/lib/types";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const creator = searchParams.get("creator") || undefined;
  const status = searchParams.get("status") || undefined;

  const intents = getAllIntents({ creator, status });
  return NextResponse.json(intents);
}

export async function POST(request: NextRequest) {
  const body: CreateIntentRequest = await request.json();

  if (!body.id || !body.creator || !body.tokenIn || !body.tokenOut) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  const intent: Intent = {
    id: body.id,
    creator: body.creator,
    tokenIn: body.tokenIn,
    tokenOut: body.tokenOut,
    amountIn: body.amountIn,
    minAmountOut: body.minAmountOut,
    expiryMs: body.expiryMs,
    status: "open",
    createdAt: Date.now(),
    txDigest: body.txDigest,
  };

  addIntent(intent);
  startAuction(intent.id);

  broadcast({
    type: "intent_created",
    data: intent as unknown as Record<string, unknown>,
  });

  return NextResponse.json(intent, { status: 201 });
}
