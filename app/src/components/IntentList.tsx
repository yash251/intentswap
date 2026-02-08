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

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    open: "bg-green-500/20 text-green-400",
    filled: "bg-blue-500/20 text-blue-400",
    cancelled: "bg-red-500/20 text-red-400",
  };
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[status] || "bg-gray-700 text-gray-400"}`}
    >
      {status}
    </span>
  );
}

export function IntentList({ filter }: { filter?: { creator?: string; status?: string } }) {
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
    return <div className="text-gray-500 text-sm">Loading intents...</div>;
  }

  if (intents.length === 0) {
    return (
      <div className="text-gray-500 text-sm">No intents found.</div>
    );
  }

  return (
    <div className="space-y-3">
      {intents.map((intent) => (
        <Link
          key={intent.id}
          href={`/intents/${intent.id}`}
          className="block bg-gray-900 border border-gray-800 rounded-lg p-4 hover:border-gray-700 transition"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs text-gray-500">
              {intent.id.slice(0, 10)}...
            </span>
            <StatusBadge status={intent.status} />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span>
              {formatAmount(intent.amountIn, intent.tokenIn)}{" "}
              {getTokenSymbol(intent.tokenIn)}
            </span>
            <span className="text-gray-600">-&gt;</span>
            <span>
              min {formatAmount(intent.minAmountOut, intent.tokenOut)}{" "}
              {getTokenSymbol(intent.tokenOut)}
            </span>
          </div>
          <div className="text-xs text-gray-600 mt-1">
            {new Date(intent.createdAt).toLocaleString()}
          </div>
        </Link>
      ))}
    </div>
  );
}
