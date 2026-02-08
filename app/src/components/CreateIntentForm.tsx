"use client";

import { useState } from "react";
import {
  useCurrentAccount,
  useSignAndExecuteTransaction,
  useSuiClient,
} from "@mysten/dapp-kit";
import { SUPPORTED_TOKENS, AUCTION_WINDOW_MS } from "@/lib/constants";
import { buildCreateIntentTx } from "@/lib/transactions";

function TokenSelector({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <div className="flex gap-1.5">
      {options.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all duration-200 ${
            value === t
              ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40"
              : "bg-white/5 text-slate-400 border border-white/5 hover:bg-white/10 hover:text-slate-300"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

export function CreateIntentForm() {
  const account = useCurrentAccount();
  const suiClient = useSuiClient();
  const { mutateAsync: signAndExecute, isPending } =
    useSignAndExecuteTransaction();

  const [tokenIn, setTokenIn] = useState("SUI");
  const [tokenOut, setTokenOut] = useState("USDC");
  const [amountIn, setAmountIn] = useState("");
  const [minAmountOut, setMinAmountOut] = useState("");
  const [status, setStatus] = useState<string>("");

  if (!account) {
    return (
      <div className="glass-strong rounded-2xl gradient-border p-10 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-indigo-500/10 flex items-center justify-center">
          <svg
            className="w-8 h-8 text-indigo-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3"
            />
          </svg>
        </div>
        <p className="text-slate-400 text-lg mb-1">Connect Your Wallet</p>
        <p className="text-slate-500 text-sm">
          to start swapping with intent-based execution
        </p>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;

    setStatus("Preparing transaction...");

    try {
      const tokenInInfo = SUPPORTED_TOKENS[tokenIn];
      const tokenOutInfo = SUPPORTED_TOKENS[tokenOut];

      const rawAmountIn = BigInt(
        Math.floor(parseFloat(amountIn) * 10 ** tokenInInfo.decimals)
      ).toString();
      const rawMinAmountOut = BigInt(
        Math.floor(parseFloat(minAmountOut) * 10 ** tokenOutInfo.decimals)
      ).toString();

      const expiryMs = Date.now() + AUCTION_WINDOW_MS + 60_000;

      const tx = buildCreateIntentTx({
        amount: rawAmountIn,
        tokenInType: tokenInInfo.type,
        tokenOutType: tokenOutInfo.type,
        minAmountOut: rawMinAmountOut,
        expiryMs,
      });

      setStatus("Sign the transaction in your wallet...");

      const result = await signAndExecute({
        transaction: tx,
      });

      setStatus("Transaction submitted. Waiting for confirmation...");

      const txResult = await suiClient.waitForTransaction({
        digest: result.digest,
        options: { showObjectChanges: true },
      });

      const createdObject = txResult.objectChanges?.find(
        (change) =>
          change.type === "created" &&
          change.objectType.includes("Intent")
      );

      if (!createdObject || createdObject.type !== "created") {
        setStatus("Could not find created intent object");
        return;
      }

      const intentId = createdObject.objectId;

      await fetch("/api/intents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: intentId,
          creator: account.address,
          tokenIn: tokenInInfo.type,
          tokenOut: tokenOutInfo.type,
          amountIn: rawAmountIn,
          minAmountOut: rawMinAmountOut,
          expiryMs,
          txDigest: result.digest,
        }),
      });

      setStatus(
        `Intent created! ID: ${intentId.slice(0, 8)}... Auction is live for ${AUCTION_WINDOW_MS / 1000}s`
      );
      setAmountIn("");
      setMinAmountOut("");
    } catch (err: unknown) {
      console.error("Create intent error:", err);
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatus(`Error: ${msg}`);
    }
  }

  const tokenOptions = Object.keys(SUPPORTED_TOKENS);

  return (
    <form
      onSubmit={handleSubmit}
      className="glass-strong rounded-2xl gradient-border p-6 space-y-1"
    >
      {/* You Send */}
      <div className="rounded-xl bg-white/[0.03] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">You Send</span>
          <TokenSelector
            value={tokenIn}
            onChange={setTokenIn}
            options={tokenOptions}
          />
        </div>
        <input
          type="number"
          step="any"
          value={amountIn}
          onChange={(e) => setAmountIn(e.target.value)}
          placeholder="0.0"
          className="w-full bg-transparent text-3xl font-light text-white placeholder-slate-600 outline-none"
          required
        />
      </div>

      {/* Swap arrow */}
      <div className="flex justify-center -my-3 relative z-10">
        <div className="w-10 h-10 rounded-xl bg-[#0f1428] border border-white/10 flex items-center justify-center hover:rotate-180 transition-transform duration-300 cursor-pointer">
          <svg
            className="w-4 h-4 text-slate-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19 14l-7 7m0 0l-7-7m7 7V3"
            />
          </svg>
        </div>
      </div>

      {/* You Receive */}
      <div className="rounded-xl bg-white/[0.03] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">You Receive (min)</span>
          <TokenSelector
            value={tokenOut}
            onChange={setTokenOut}
            options={tokenOptions}
          />
        </div>
        <input
          type="number"
          step="any"
          value={minAmountOut}
          onChange={(e) => setMinAmountOut(e.target.value)}
          placeholder="0.0"
          className="w-full bg-transparent text-3xl font-light text-white placeholder-slate-600 outline-none"
          required
        />
      </div>

      {/* Submit */}
      <div className="pt-3">
        <button
          type="submit"
          disabled={isPending || !amountIn || !minAmountOut}
          className="w-full btn-primary py-4 rounded-xl text-base"
        >
          {isPending ? "Signing..." : "Deposit & Create Intent"}
        </button>
      </div>

      {/* Status */}
      {status && (
        <p
          className={`text-sm mt-3 break-all ${status.startsWith("Error") ? "text-rose-400" : "text-slate-400"}`}
        >
          {status}
        </p>
      )}
    </form>
  );
}
