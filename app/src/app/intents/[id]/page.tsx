"use client";

import { useEffect, useState, use } from "react";
import {
  useCurrentAccount,
  useSignAndExecuteTransaction,
  useSuiClient,
} from "@mysten/dapp-kit";
import Link from "next/link";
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
    return (
      <div className="space-y-4">
        <div className="skeleton h-6 w-32 rounded-lg" />
        <div className="glass rounded-2xl p-6 space-y-4">
          <div className="skeleton h-4 w-full rounded-lg" />
          <div className="skeleton h-8 w-48 rounded-lg" />
          <div className="skeleton h-4 w-64 rounded-lg" />
        </div>
      </div>
    );
  }

  const isOwner = account?.address === intent.creator;
  const auctionEnded = countdown === 0 && intent.status === "open";
  const canCancel = isOwner && auctionEnded;

  const sortedQuotes = [...quotes].sort(
    (a, b) => Number(BigInt(b.amountOut) - BigInt(a.amountOut))
  );

  const statusStyles: Record<string, string> = {
    open: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
    filled: "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20",
    cancelled: "bg-rose-500/10 text-rose-400 border border-rose-500/20",
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Back link */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
          />
        </svg>
        Back to Swap
      </Link>

      <h1 className="text-2xl font-bold text-white">Intent Detail</h1>

      {/* Main info card */}
      <div className="glass-strong rounded-2xl gradient-border p-6 space-y-5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-slate-500">
            {intent.id}
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusStyles[intent.status] || "bg-white/5 text-slate-400"}`}
          >
            {intent.status}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-1">
            <span className="text-sm text-slate-500">Sending</span>
            <p className="text-xl font-semibold text-white">
              {formatAmount(intent.amountIn, intent.tokenIn)}{" "}
              <span className="text-indigo-400">
                {getTokenSymbol(intent.tokenIn)}
              </span>
            </p>
          </div>
          <div className="space-y-1">
            <span className="text-sm text-slate-500">Min Receiving</span>
            <p className="text-xl font-semibold text-white">
              {formatAmount(intent.minAmountOut, intent.tokenOut)}{" "}
              <span className="text-emerald-400">
                {getTokenSymbol(intent.tokenOut)}
              </span>
            </p>
          </div>
        </div>

        {/* Countdown */}
        {intent.status === "open" && countdown > 0 && (
          <div className="text-center py-3 rounded-xl bg-white/[0.03]">
            <span className="text-slate-500 text-sm">Auction ends in</span>
            <p className="text-3xl font-mono gradient-text animate-countdown-pulse mt-1">
              {(countdown / 1000).toFixed(1)}s
            </p>
          </div>
        )}

        {intent.txDigest && (
          <p className="text-xs text-slate-600">
            Tx:{" "}
            <a
              href={`https://suiscan.xyz/testnet/tx/${intent.txDigest}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-400 hover:text-indigo-300 transition"
            >
              {intent.txDigest.slice(0, 16)}...
            </a>
          </p>
        )}

        {canCancel && (
          <div>
            <button
              onClick={handleCancel}
              className="border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 px-4 py-2 rounded-xl text-sm transition"
            >
              Cancel & Reclaim Funds
            </button>
            {cancelStatus && (
              <p className="text-sm text-slate-400 mt-2">{cancelStatus}</p>
            )}
          </div>
        )}
      </div>

      {/* Quotes */}
      <div>
        <h2 className="text-lg font-semibold mb-3 text-white">
          Quotes ({quotes.length})
        </h2>
        {sortedQuotes.length === 0 ? (
          <div className="glass rounded-2xl p-6 text-center">
            <p className="text-slate-500 text-sm">
              No quotes yet. Waiting for solvers...
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {sortedQuotes.map((quote) => {
              const isWinner = quote.id === winnerId;
              return (
                <div
                  key={quote.id}
                  className={`glass rounded-2xl p-4 text-sm ${
                    isWinner ? "gradient-border" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-slate-500">
                      Solver: {quote.solver.slice(0, 10)}...
                    </span>
                    {isWinner && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        WINNER
                      </span>
                    )}
                  </div>
                  <p className="mt-2">
                    Offering{" "}
                    <span className="font-semibold text-white">
                      {formatAmount(quote.amountOut, intent.tokenOut)}{" "}
                      {getTokenSymbol(intent.tokenOut)}
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
