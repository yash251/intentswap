"use client";

import { ConnectButton as DappKitConnectButton } from "@mysten/dapp-kit";

export function ConnectButton() {
  return (
    <div className="connect-btn-wrapper">
      <DappKitConnectButton />
    </div>
  );
}
