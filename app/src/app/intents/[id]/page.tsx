"use client";

import { useEffect, useState, use } from "react";
import {
  useCurrentAccount,
  useSignAndExecuteTransaction,
  useSuiClient,
} from "@mysten/dapp-kit";
import { ConnectButton } from "@/components/ConnectButton";
import { Intent, Quote } from "@/lib/types";
import { SUPPORTED_TOKENS, AUCTION_WINDOW_MS } from "@/lib/constants";
import { buildCancelIntentTx } from "@/lib/transactions";

function getTokenSymbol(type: string): string {
  for (const [symbol, info] of Object.entries(SUPPORTED_TOKENS)) {
    if (info.type === type) return symbol;
  }
  return type.split("::").pop() || type;
}

function formatAmount(raw: string, tokenType: string): string {
  for (const info of Object.values(SUPPORTED_TOKENS)) {
    if (info.type === tokenType) {
      return (Number(raw) / 10 ** info.decimals).toFixed(4);
    }
  }
  return raw;
}

export default function IntentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const account = useCurrentAccount();
  const suiClient = useSuiClient();
  const { mutateAsync: signAndExecute } = useSignAndExecuteTransaction();

  const [intent, setIntent] = useState<Intent | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(0);
  const [cancelStatus, setCancelStatus] = useState("");

  // Fetch intent data
  useEffect(() => {
    async function load() {
      const [intentRes, quotesRes] = await Promise.all([
        fetch(`/api/intents/${id}`),
        fetch(`/api/intents/${id}/quotes`),
      ]);
      const intentData = await intentRes.json();
      const quotesData = await quotesRes.json();
      setIntent(intentData);
      setQuotes(quotesData.quotes || []);
      setWinnerId(quotesData.winnerId || null);
    }
    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, [id]);

  // SSE for live updates
  useEffect(() => {
    const eventSource = new EventSource("/api/events");

    eventSource.addEventListener("quote_submitted", (e) => {
      const quote: Quote = JSON.parse(e.data);
      if (quote.intentId === id) {
        setQuotes((prev) => [...prev, quote]);
      }
    });

    eventSource.addEventListener("auction_closed", (e) => {
      const data = JSON.parse(e.data);
      if (data.intentId === id) {
        setWinnerId(data.winnerId);
      }
    });

    eventSource.addEventListener("intent_filled", (e) => {
      const data = JSON.parse(e.data);
      if (data.intentId === id) {
        setIntent((prev) =>
          prev ? { ...prev, status: "filled", ...data } : prev
        );
      }
    });

    return () => eventSource.close();
  }, [id]);

  // Auction countdown
  useEffect(() => {
    if (!intent || intent.status !== "open") return;
    const endTime = intent.createdAt + AUCTION_WINDOW_MS;
    const timer = setInterval(() => {
      const remaining = Math.max(0, endTime - Date.now());
      setCountdown(remaining);
      if (remaining <= 0) clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, [intent]);

  async function handleCancel() {
    if (!intent || !account) return;
    setCancelStatus("Signing...");
    try {
      const tx = buildCancelIntentTx({
        intentObjectId: intent.id,
        tokenInType: intent.tokenIn,
        tokenOutType: intent.tokenOut,
      });
      const result = await signAndExecute({ transaction: tx });
      await suiClient.waitForTransaction({ digest: result.digest });

      await fetch(`/api/intents/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });

      setCancelStatus("Intent cancelled!");
      setIntent((prev) => (prev ? { ...prev, status: "cancelled" } : prev));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setCancelStatus(`Error: ${msg}`);
    }
  }

  if (!intent) {
    return <div className="text-gray-500">Loading...</div>;
  }

  const isOwner = account?.address === intent.creator;
  const auctionEnded = countdown === 0 && intent.status === "open";
  const canCancel = isOwner && auctionEnded;

  const sortedQuotes = [...quotes].sort(
    (a, b) => Number(BigInt(b.amountOut) - BigInt(a.amountOut))
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Intent Detail</h1>
        <ConnectButton />
      </div>

      <div className="bg-gray-900 rounded-xl p-6 border border-gray-800 space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-gray-500">{intent.id}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              intent.status === "open"
                ? "bg-green-500/20 text-green-400"
                : intent.status === "filled"
                  ? "bg-blue-500/20 text-blue-400"
                  : "bg-red-500/20 text-red-400"
            }`}
          >
            {intent.status}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-500">Sending</span>
            <p className="text-lg font-medium">
              {formatAmount(intent.amountIn, intent.tokenIn)}{" "}
              {getTokenSymbol(intent.tokenIn)}
            </p>
          </div>
          <div>
            <span className="text-gray-500">Min Receiving</span>
            <p className="text-lg font-medium">
              {formatAmount(intent.minAmountOut, intent.tokenOut)}{" "}
              {getTokenSymbol(intent.tokenOut)}
            </p>
          </div>
        </div>

        {intent.status === "open" && countdown > 0 && (
          <div className="text-center">
            <span className="text-gray-500 text-sm">Auction ends in</span>
            <p className="text-2xl font-mono text-blue-400">
              {(countdown / 1000).toFixed(1)}s
            </p>
          </div>
        )}

        {intent.txDigest && (
          <p className="text-xs text-gray-600">
            Tx:{" "}
            <a
              href={`https://suiscan.xyz/testnet/tx/${intent.txDigest}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:underline"
            >
              {intent.txDigest.slice(0, 16)}...
            </a>
          </p>
        )}

        {canCancel && (
          <div>
            <button
              onClick={handleCancel}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm transition"
            >
              Cancel & Reclaim Funds
            </button>
            {cancelStatus && (
              <p className="text-sm text-gray-400 mt-2">{cancelStatus}</p>
            )}
          </div>
        )}
      </div>

      <div>
        <h2 className="text-lg font-semibold mb-3">
          Quotes ({quotes.length})
        </h2>
        {sortedQuotes.length === 0 ? (
          <p className="text-gray-500 text-sm">
            No quotes yet. Waiting for solvers...
          </p>
        ) : (
          <div className="space-y-2">
            {sortedQuotes.map((quote) => (
              <div
                key={quote.id}
                className={`bg-gray-900 border rounded-lg p-3 text-sm ${
                  quote.id === winnerId
                    ? "border-green-600 bg-green-500/5"
                    : "border-gray-800"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-gray-500">
                    Solver: {quote.solver.slice(0, 10)}...
                  </span>
                  {quote.id === winnerId && (
                    <span className="text-green-400 text-xs font-medium">
                      WINNER
                    </span>
                  )}
                </div>
                <p className="mt-1">
                  Offering{" "}
                  <span className="font-medium text-white">
                    {formatAmount(quote.amountOut, intent.tokenOut)}{" "}
                    {getTokenSymbol(intent.tokenOut)}
                  </span>
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
