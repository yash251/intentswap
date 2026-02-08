"use client";

import { CreateIntentForm } from "@/components/CreateIntentForm";
import { IntentList } from "@/components/IntentList";

const features = [
  {
    title: "Solver Competition",
    description:
      "Multiple solvers compete in a timed auction to fill your swap at the best price.",
    icon: (
      <svg
        className="w-6 h-6"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"
        />
      </svg>
    ),
  },
  {
    title: "Non-Custodial",
    description:
      "Tokens stay in an on-chain escrow smart contract — no middleman, no trust required.",
    icon: (
      <svg
        className="w-6 h-6"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
        />
      </svg>
    ),
  },
  {
    title: "Best Execution",
    description:
      "Intent-based design ensures you always get the best available price from competing solvers.",
    icon: (
      <svg
        className="w-6 h-6"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941"
        />
      </svg>
    ),
  },
];

export default function Home() {
  return (
    <div className="space-y-16">
      {/* Hero */}
      <section className="text-center pt-8 pb-4 animate-fade-in-up">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium mb-6">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Live on SUI Testnet
        </div>
        <h1 className="text-5xl md:text-6xl font-bold mb-4 gradient-text leading-tight">
          Swap with Intent
        </h1>
        <p className="text-slate-400 text-lg max-w-xl mx-auto">
          Express your swap intent, deposit tokens into escrow, and let solvers
          compete in a live auction for the best price.
        </p>
      </section>

      {/* Swap Form */}
      <section className="max-w-lg mx-auto">
        <CreateIntentForm />
      </section>

      {/* Features */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {features.map((feature) => (
          <div
            key={feature.title}
            className="glass glass-hover rounded-2xl p-6 space-y-3"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
              {feature.icon}
            </div>
            <h3 className="text-white font-semibold">{feature.title}</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              {feature.description}
            </p>
          </div>
        ))}
      </section>

      {/* Active Intents */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <h2 className="text-lg font-semibold text-white">Active Intents</h2>
        </div>
        <IntentList filter={{ status: "open" }} />
      </section>
    </div>
  );
}
