"use client";

import { useEffect, useState } from "react";
import { ConnectButton } from "@/components/ConnectButton";
import { Intent, Quote } from "@/lib/types";
import { SUPPORTED_TOKENS } from "@/lib/constants";
import { useCurrentAccount } from "@mysten/dapp-kit";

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

function QuoteForm({ intent }: { intent: Intent }) {
  const account = useCurrentAccount();
  const [amountOut, setAmountOut] = useState("");
  const [status, setStatus] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!account) {
      setStatus("Connect wallet first");
      return;
    }

    const tokenOutInfo = Object.values(SUPPORTED_TOKENS).find(
      (t) => t.type === intent.tokenOut
    );
    const rawAmount = BigInt(
      Math.floor(
        parseFloat(amountOut) * 10 ** (tokenOutInfo?.decimals || 9)
      )
    ).toString();

    try {
      const res = await fetch(`/api/intents/${intent.id}/quotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          solver: account.address,
          amountOut: rawAmount,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        setStatus(`Error: ${err.error}`);
        return;
      }

      setStatus("Quote submitted!");
      setAmountOut("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatus(`Error: ${msg}`);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-2 mt-2">
      <div className="flex-1">
        <input
          type="number"
          step="any"
          value={amountOut}
          onChange={(e) => setAmountOut(e.target.value)}
          placeholder={`Amount ${getTokenSymbol(intent.tokenOut)} to offer`}
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm"
          required
        />
      </div>
      <button
        type="submit"
        className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm transition whitespace-nowrap"
      >
        Submit Quote
      </button>
      {status && (
        <span className="text-xs text-gray-400">{status}</span>
      )}
    </form>
  );
}

export default function SolverPage() {
  const [intents, setIntents] = useState<Intent[]>([]);
  const [events, setEvents] = useState<string[]>([]);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/intents?status=open");
      const data = await res.json();
      setIntents(data);
    }
    load();

    const eventSource = new EventSource("/api/events");

    eventSource.addEventListener("intent_created", (e) => {
      const intent: Intent = JSON.parse(e.data);
      setIntents((prev) => [intent, ...prev]);
      setEvents((prev) => [
        `[${new Date().toLocaleTimeString()}] New intent: ${intent.id.slice(0, 10)}...`,
        ...prev.slice(0, 49),
      ]);
    });

    eventSource.addEventListener("auction_closed", (e) => {
      const data = JSON.parse(e.data);
      setEvents((prev) => [
        `[${new Date().toLocaleTimeString()}] Auction closed for ${data.intentId.slice(0, 10)}... Winner: ${data.winnerSolver?.slice(0, 10) || "none"}`,
        ...prev.slice(0, 49),
      ]);
      // Remove from active list
      setIntents((prev) => prev.filter((i) => i.id !== data.intentId));
    });

    eventSource.addEventListener("quote_submitted", (e) => {
      const quote: Quote = JSON.parse(e.data);
      setEvents((prev) => [
        `[${new Date().toLocaleTimeString()}] Quote on ${quote.intentId.slice(0, 10)}...: ${quote.amountOut}`,
        ...prev.slice(0, 49),
      ]);
    });

    return () => eventSource.close();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Solver Dashboard</h1>
        <ConnectButton />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h2 className="text-lg font-semibold mb-3">
            Open Intents ({intents.length})
          </h2>
          {intents.length === 0 ? (
            <p className="text-gray-500 text-sm">
              No open intents. Waiting for new ones via SSE...
            </p>
          ) : (
            <div className="space-y-3">
              {intents.map((intent) => (
                <div
                  key={intent.id}
                  className="bg-gray-900 border border-gray-800 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-xs text-gray-500">
                      {intent.id.slice(0, 10)}...
                    </span>
                    <span className="text-xs text-green-400">OPEN</span>
                  </div>
                  <p className="text-sm">
                    {formatAmount(intent.amountIn, intent.tokenIn)}{" "}
                    {getTokenSymbol(intent.tokenIn)} -&gt; min{" "}
                    {formatAmount(intent.minAmountOut, intent.tokenOut)}{" "}
                    {getTokenSymbol(intent.tokenOut)}
                  </p>
                  <QuoteForm intent={intent} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-3">Event Log</h2>
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 max-h-96 overflow-y-auto">
            {events.length === 0 ? (
              <p className="text-gray-500 text-sm">
                Listening for events...
              </p>
            ) : (
              <div className="space-y-1">
                {events.map((event, i) => (
                  <p key={i} className="text-xs font-mono text-gray-400">
                    {event}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
