"use client";

import { useEffect, useState } from "react";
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
    <form onSubmit={handleSubmit} className="flex items-end gap-2 mt-3">
      <div className="flex-1">
        <input
          type="number"
          step="any"
          value={amountOut}
          onChange={(e) => setAmountOut(e.target.value)}
          placeholder={`Amount ${getTokenSymbol(intent.tokenOut)} to offer`}
          className="w-full input-field rounded-xl px-3 py-2 text-sm"
          required
        />
      </div>
      <button
        type="submit"
        className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap"
      >
        Submit Quote
      </button>
      {status && (
        <span className="text-xs text-slate-400">{status}</span>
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
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
          <svg
            className="w-5 h-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5"
            />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-white">Solver Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Open Intents */}
        <div>
          <h2 className="text-lg font-semibold mb-3 text-white">
            Open Intents ({intents.length})
          </h2>
          {intents.length === 0 ? (
            <div className="glass rounded-2xl p-6 text-center">
              <p className="text-slate-500 text-sm">
                No open intents. Waiting for new ones via SSE...
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {intents.map((intent) => (
                <div
                  key={intent.id}
                  className="glass glass-hover rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs text-slate-500">
                      {intent.id.slice(0, 10)}...
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      OPEN
                    </span>
                  </div>
                  <p className="text-sm text-slate-300">
                    <span className="text-white font-medium">
                      {formatAmount(intent.amountIn, intent.tokenIn)}{" "}
                      {getTokenSymbol(intent.tokenIn)}
                    </span>
                    <span className="text-slate-600 mx-2">&rarr;</span>
                    min{" "}
                    {formatAmount(intent.minAmountOut, intent.tokenOut)}{" "}
                    {getTokenSymbol(intent.tokenOut)}
                  </p>
                  <QuoteForm intent={intent} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Event Log */}
        <div>
          <h2 className="text-lg font-semibold mb-3 text-white">Event Log</h2>
          <div className="glass rounded-2xl p-4 max-h-96 overflow-y-auto font-mono">
            {events.length === 0 ? (
              <p className="text-slate-500 text-sm font-sans">
                Listening for events...
              </p>
            ) : (
              <div className="space-y-1">
                {events.map((event, i) => (
                  <p key={i} className="text-xs text-slate-400">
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
