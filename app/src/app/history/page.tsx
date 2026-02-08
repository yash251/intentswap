"use client";

import { useCurrentAccount } from "@mysten/dapp-kit";
import { IntentList } from "@/components/IntentList";

export default function HistoryPage() {
  const account = useCurrentAccount();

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
              d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-white">My Intent History</h1>
      </div>

      {account ? (
        <IntentList filter={{ creator: account.address }} />
      ) : (
        <div className="glass rounded-2xl p-8 text-center">
          <p className="text-slate-500">
            Connect your wallet to see your intent history.
          </p>
        </div>
      )}
    </div>
  );
}
