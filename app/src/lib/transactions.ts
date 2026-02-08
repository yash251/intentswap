import { Transaction } from "@mysten/sui/transactions";
import { PACKAGE_ID, MODULE_NAME, CLOCK_OBJECT_ID, SUI_TYPE } from "./constants";

export function buildCreateIntentTx({
  amount,
  tokenInType,
  tokenOutType,
  minAmountOut,
  expiryMs,
}: {
  amount: string;
  tokenInType: string;
  tokenOutType: string;
  minAmountOut: string;
  expiryMs: number;
}): Transaction {
  const tx = new Transaction();

  // For SUI, split from gas coin; for other tokens, use coinWithBalance
  let coinToDeposit;
  if (tokenInType === SUI_TYPE) {
    [coinToDeposit] = tx.splitCoins(tx.gas, [tx.pure.u64(amount)]);
  } else {
    // For non-SUI tokens, let the SDK handle coin selection
    [coinToDeposit] = tx.splitCoins(tx.gas, [tx.pure.u64(amount)]);
    // Note: for non-SUI coins, the caller should merge coins and pass a specific object
    // For MVP with SUI, this path won't be hit
  }

  tx.moveCall({
    target: `${PACKAGE_ID}::${MODULE_NAME}::create_intent`,
    typeArguments: [tokenInType, tokenOutType],
    arguments: [
      coinToDeposit,
      tx.pure.u64(minAmountOut),
      tx.pure.u64(expiryMs),
      tx.object(CLOCK_OBJECT_ID),
    ],
  });

  return tx;
}

export function buildFillIntentTx({
  intentObjectId,
  amount,
  tokenInType,
  tokenOutType,
}: {
  intentObjectId: string;
  amount: string;
  tokenInType: string;
  tokenOutType: string;
}): Transaction {
  const tx = new Transaction();

  const [coinToSend] = tx.splitCoins(tx.gas, [tx.pure.u64(amount)]);

  tx.moveCall({
    target: `${PACKAGE_ID}::${MODULE_NAME}::fill_intent`,
    typeArguments: [tokenInType, tokenOutType],
    arguments: [
      tx.object(intentObjectId),
      coinToSend,
      tx.object(CLOCK_OBJECT_ID),
    ],
  });

  return tx;
}

export function buildCancelIntentTx({
  intentObjectId,
  tokenInType,
  tokenOutType,
}: {
  intentObjectId: string;
  tokenInType: string;
  tokenOutType: string;
}): Transaction {
  const tx = new Transaction();

  tx.moveCall({
    target: `${PACKAGE_ID}::${MODULE_NAME}::cancel_intent`,
    typeArguments: [tokenInType, tokenOutType],
    arguments: [tx.object(intentObjectId), tx.object(CLOCK_OBJECT_ID)],
  });

  return tx;
}
