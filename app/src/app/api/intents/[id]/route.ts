import { NextRequest, NextResponse } from "next/server";
import { getIntent, updateIntent } from "@/lib/intent-store";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const intent = getIntent(id);
  if (!intent) {
    return NextResponse.json({ error: "Intent not found" }, { status: 404 });
  }
  return NextResponse.json(intent);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const updated = updateIntent(id, body);
  if (!updated) {
    return NextResponse.json({ error: "Intent not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}
