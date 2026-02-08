"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Intent } from "@/lib/types";
import { SUPPORTED_TOKENS } from "@/lib/constants";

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

function TokenDot({ symbol }: { symbol: string }) {
  const colors: Record<string, string> = {
    SUI: "bg-cyan-400",
    USDC: "bg-emerald-400",
  };
  return (
    <span
      className={`inline-block w-2.5 h-2.5 rounded-full ${colors[symbol] || "bg-indigo-400"}`}
    />
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    open: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
    filled: "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20",
    cancelled: "bg-rose-500/10 text-rose-400 border border-rose-500/20",
  };
  return (
    <span
      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || "bg-white/5 text-slate-400 border border-white/5"}`}
    >
      {status}
    </span>
  );
}

function SkeletonCard() {
  return (
    <div className="glass rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="skeleton h-4 w-24 rounded-lg" />
        <div className="skeleton h-5 w-14 rounded-full" />
      </div>
      <div className="skeleton h-5 w-48 rounded-lg" />
      <div className="skeleton h-3 w-32 rounded-lg" />
    </div>
  );
}

export function IntentList({
  filter,
}: {
  filter?: { creator?: string; status?: string };
}) {
  const [intents, setIntents] = useState<Intent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const params = new URLSearchParams();
      if (filter?.creator) params.set("creator", filter.creator);
      if (filter?.status) params.set("status", filter.status);
      const res = await fetch(`/api/intents?${params.toString()}`);
      const data = await res.json();
      setIntents(data);
      setLoading(false);
    }
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [filter?.creator, filter?.status]);

  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (intents.length === 0) {
    return (
      <div className="glass rounded-2xl p-8 text-center">
        <p className="text-slate-500 text-sm">No intents found.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {intents.map((intent) => {
        const symbolIn = getTokenSymbol(intent.tokenIn);
        const symbolOut = getTokenSymbol(intent.tokenOut);
        return (
          <Link
            key={intent.id}
            href={`/intents/${intent.id}`}
            className="block glass glass-hover rounded-2xl p-4 transition-all duration-200"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-xs text-slate-500">
                {intent.id.slice(0, 10)}...
              </span>
              <StatusBadge status={intent.status} />
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="flex items-center gap-1.5">
                <TokenDot symbol={symbolIn} />
                <span className="text-white font-medium">
                  {formatAmount(intent.amountIn, intent.tokenIn)} {symbolIn}
                </span>
              </span>
              <svg
                className="w-4 h-4 text-slate-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
              <span className="flex items-center gap-1.5">
                <TokenDot symbol={symbolOut} />
                <span className="text-slate-300">
                  min {formatAmount(intent.minAmountOut, intent.tokenOut)}{" "}
                  {symbolOut}
                </span>
              </span>
            </div>
            <div className="text-xs text-slate-600 mt-2">
              {new Date(intent.createdAt).toLocaleString()}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
