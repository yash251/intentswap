export const PACKAGE_ID = process.env.NEXT_PUBLIC_PACKAGE_ID || "0x0";
export const MODULE_NAME = "intent_escrow";
export const CLOCK_OBJECT_ID = "0x6";
export const AUCTION_WINDOW_MS = 30_000; // 30 seconds

export const SUI_TYPE = "0x2::sui::SUI";
// Official Circle native USDC on SUI testnet (https://developers.circle.com/stablecoins/quickstart-setup-transfer-usdc-sui)
export const USDC_TYPE =
  "0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC";

export const SUPPORTED_TOKENS: Record<string, { symbol: string; decimals: number; type: string }> =
  {
    SUI: { symbol: "SUI", decimals: 9, type: SUI_TYPE },
    USDC: { symbol: "USDC", decimals: 6, type: USDC_TYPE },
  };

export const NETWORK = "testnet" as const;
