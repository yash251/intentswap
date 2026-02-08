"use client";

import { useCurrentAccount } from "@mysten/dapp-kit";
import { ConnectButton } from "@/components/ConnectButton";
import { IntentList } from "@/components/IntentList";

export default function HistoryPage() {
  const account = useCurrentAccount();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Intent History</h1>
        <ConnectButton />
      </div>

      {account ? (
        <IntentList filter={{ creator: account.address }} />
      ) : (
        <p className="text-gray-500">Connect your wallet to see your intent history.</p>
      )}
    </div>
  );
}
