"use client";

import { useState } from "react";
import {
  useCurrentAccount,
  useSignAndExecuteTransaction,
  useSuiClient,
} from "@mysten/dapp-kit";
import { SUPPORTED_TOKENS, AUCTION_WINDOW_MS } from "@/lib/constants";
import { buildCreateIntentTx } from "@/lib/transactions";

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
      <div className="bg-gray-900 rounded-xl p-8 border border-gray-800 text-center">
        <p className="text-gray-400 mb-4">Connect your wallet to create a swap intent</p>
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

      const expiryMs = Date.now() + AUCTION_WINDOW_MS + 60_000; // auction + 1 min buffer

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

      // Wait for the transaction to be confirmed
      const txResult = await suiClient.waitForTransaction({
        digest: result.digest,
        options: { showObjectChanges: true },
      });

      // Find the created Intent object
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

      // Register the intent with the backend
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
      className="bg-gray-900 rounded-xl p-6 border border-gray-800 space-y-4"
    >
      <h2 className="text-lg font-semibold">Create Swap Intent</h2>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-400 mb-1">You Send</label>
          <div className="flex gap-2">
            <select
              value={tokenIn}
              onChange={(e) => setTokenIn(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm"
            >
              {tokenOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="any"
              value={amountIn}
              onChange={(e) => setAmountIn(e.target.value)}
              placeholder="0.0"
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm"
              required
            />
          </div>
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">
            You Receive (min)
          </label>
          <div className="flex gap-2">
            <select
              value={tokenOut}
              onChange={(e) => setTokenOut(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm"
            >
              {tokenOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="any"
              value={minAmountOut}
              onChange={(e) => setMinAmountOut(e.target.value)}
              placeholder="0.0"
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm"
              required
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending || !amountIn || !minAmountOut}
        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-medium py-3 rounded-lg transition"
      >
        {isPending ? "Signing..." : "Deposit & Create Intent"}
      </button>

      {status && (
        <p className="text-sm text-gray-400 mt-2 break-all">{status}</p>
      )}
    </form>
  );
}
