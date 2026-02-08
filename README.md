# IntentSwap

**Intent-based token swap protocol on SUI** — users express swap intents, deposit tokens into on-chain escrow, and solvers compete in a live 30-second auction to fill at the best price.

Built for HackMoney 2026.

![SUI Testnet](https://img.shields.io/badge/SUI-Testnet-blue)
![Move](https://img.shields.io/badge/Smart%20Contract-Move-purple)
![Next.js](https://img.shields.io/badge/Frontend-Next.js%2016-black)

---

## How It Works

```
User creates intent          Solvers compete            Winner fills on-chain
┌──────────────────┐    ┌──────────────────────┐    ┌────────────────────┐
│  "Swap 0.1 SUI   │    │  30s auction window  │    │  Solver sends USDC │
│   for min 0.1    │───>│  Solvers submit bids │───>│  User gets tokens  │
│   USDC"          │    │  via SSE real-time   │    │  Solver gets SUI   │
│                  │    │  Best quote wins     │    │  All on-chain      │
│  Tokens locked   │    │                      │    │                    │
│  in escrow       │    │                      │    │                    │
└──────────────────┘    └──────────────────────┘    └────────────────────┘
```

1. **User** connects wallet, specifies a token pair and minimum output, and signs a transaction that deposits tokens into an on-chain escrow (`Intent` shared object).
2. **Backend** broadcasts the new intent to all connected solvers via Server-Sent Events (SSE).
3. **Solvers** calculate optimal quotes using price feeds and submit bids within a 30-second auction window.
4. **Auction closes** — the highest bidder wins. The winning solver calls `fill_intent` on-chain, atomically swapping escrowed tokens.
5. **If no solver fills** — the user can cancel after expiry and reclaim their funds via `cancel_intent`.

## Key Features

- **Non-custodial escrow** — Tokens are held in a SUI Move shared object, not by any server or intermediary.
- **Competitive solver auction** — Multiple solvers bid in real-time, driving better prices for users.
- **Fully on-chain settlement** — `fill_intent` and `cancel_intent` execute atomically on the SUI blockchain.
- **Real-time updates** — SSE-powered live feed for intent creation, quote submission, and auction results.
- **Cancellation safety** — Users can always reclaim funds after intent expiry if no solver fills.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    SUI Blockchain (Testnet)             │
│                                                         │
│  ┌─────────────────────────────────────────────────┐    │
│  │          IntentEscrow Move Module               │    │
│  │                                                 │    │
│  │  create_intent()  - deposit tokens into escrow  │    │
│  │  fill_intent()    - solver fills, atomic swap   │    │
│  │  cancel_intent()  - owner reclaims after expiry │    │
│  └─────────────────────────────────────────────────┘    │
└────────────────────────┬────────────────────────────────┘
                         │
          ┌──────────────┼─────────────┐
          │              │             │
  ┌───────▼──────┐ ┌─────▼─────┐ ┌─────▼──────┐
  │   Frontend   │ │  API      │ │ Solver Bot │
  │   (Next.js)  │ │  Routes   │ │(TypeScript)│
  │              │ │           │ │            │
  │  - Wallet    │ │  POST/GET │ │ - SSE      │
  │    connect   │ │  /intents │ │   listener │
  │  - Create    │ │  /quotes  │ │ - Price    │
  │    intents   │ │  /events  │ │   calc     │
  │  - View      │ │  (SSE)    │ │ - Auto     │
  │    quotes    │ │           │ │   fill     │
  └──────────────┘ └───────────┘ └────────────┘
```

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Smart Contract | SUI Move |
| Frontend | Next.js 16, React 19, Tailwind CSS v4 |
| SUI Integration | `@mysten/sui`, `@mysten/dapp-kit` |
| Solver Bot | TypeScript (Node.js) |
| Real-time | Server-Sent Events (SSE) |
| State | In-memory (testnet prototype) |

## Project Structure

```
hackmoney26/
├── contracts/                    # SUI Move smart contracts
│   ├── sources/
│   │   └── intent_escrow.move    # Core escrow module
│   ├── tests/
│   │   └── intent_escrow_tests.move
│   └── Move.toml
├── app/                          # Next.js full-stack app
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx          # Landing page + swap form
│   │   │   ├── layout.tsx        # App shell with nav
│   │   │   ├── history/          # User's intent history
│   │   │   ├── solver/           # Solver dashboard
│   │   │   ├── intents/[id]/     # Intent detail + live auction
│   │   │   └── api/
│   │   │       ├── intents/      # CRUD for intents & quotes
│   │   │       └── events/       # SSE endpoint
│   │   ├── components/
│   │   │   ├── CreateIntentForm.tsx
│   │   │   ├── IntentList.tsx
│   │   │   ├── ConnectButton.tsx
│   │   │   └── NavLinks.tsx
│   │   ├── lib/
│   │   │   ├── constants.ts      # Package ID, token config
│   │   │   ├── transactions.ts   # Move call builders
│   │   │   └── types.ts          # TypeScript types
│   │   └── solver/
│   │       └── solver-bot.ts     # Automated solver bot
│   └── package.json
└── README.md
```


## Getting Started

### Prerequisites

- [SUI CLI](https://docs.sui.io/build/install) installed
- Node.js 18+
- A SUI wallet browser extension (e.g., Sui Wallet)

### 1. Clone and Install

```bash
git clone https://github.com/YOUR_USERNAME/hackmoney26.git
cd hackmoney26/app
npm install
```

### 2. Deploy the Contract (optional — already deployed)

```bash
cd contracts
sui client switch --env testnet
sui client faucet                    # Get testnet SUI
sui move build
sui client publish --gas-budget 100000000
```

Copy the published package ID and set it in `app/.env.local`:

```env
NEXT_PUBLIC_PACKAGE_ID=0x3d378034a435d01979faaa3320b99cb9ee6e66a122af8dafd869d4d6a23f36a8
```

### 3. Run the App

```bash
cd app
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Run the Solver Bot

Generate a solver keypair and fund it:

```bash
sui keytool generate ed25519
sui client faucet --address <SOLVER_ADDRESS>
```

Start the bot:

```bash
cd app
SOLVER_PRIVATE_KEY=<your-private-key> \
NEXT_PUBLIC_PACKAGE_ID=0x3d378034a435d01979faaa3320b99cb9ee6e66a122af8dafd869d4d6a23f36a8 \
npx tsx src/solver/solver-bot.ts
```

## Demo Flow

1. Open the app and connect your SUI wallet (testnet)
2. Enter a swap amount (e.g., 0.1 SUI for min 0.1 USDC)
3. Sign the transaction — tokens are deposited into on-chain escrow
4. Watch the 30-second auction countdown on the intent detail page
5. The solver bot automatically detects the intent, calculates a quote, and submits a bid
6. After the auction closes, the winning solver fills the intent on-chain
7. Check the transaction on [SuiScan](https://suiscan.xyz/testnet)

## Supported Tokens (Testnet)

| Token | Type | Decimals |
|-------|------|----------|
| SUI | `0x2::sui::SUI` | 9 |
| USDC | Circle native USDC on SUI testnet | 6 |

## Future Improvements

- Persistent storage (database instead of in-memory)
- DeepBook v3 integration for real price feeds
- Multi-solver competition with reputation scoring
- Support for more token pairs
- Partial fills and order splitting
- Mainnet deployment

## License

MIT
