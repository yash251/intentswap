"use client";

import { ConnectButton } from "@/components/ConnectButton";
import { CreateIntentForm } from "@/components/CreateIntentForm";
import { IntentList } from "@/components/IntentList";

export default function Home() {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Intent-Based Swap</h1>
          <p className="text-gray-400 text-sm mt-1">
            Express your swap intent, deposit tokens, and let solvers compete
            for the best price.
          </p>
        </div>
        <ConnectButton />
      </div>

      <CreateIntentForm />

      <div>
        <h2 className="text-lg font-semibold mb-4">Active Intents</h2>
        <IntentList filter={{ status: "open" }} />
      </div>
    </div>
  );
}
