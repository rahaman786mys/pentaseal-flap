"use client";

import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { BSC_TESTNET } from "@/lib/config";
import { shortAddr } from "@/lib/format";

export function WalletButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching } = useSwitchChain();

  if (!mounted) return <button className="btn small ghost" disabled>Connect wallet</button>;
  if (!isConnected) {
    return (
      <button
        className="btn small"
        disabled={isPending || connectors.length === 0}
        onClick={() => connectors[0] && connect({ connector: connectors[0] })}
        title={error?.message}
      >
        {isPending ? "Connecting…" : "Connect wallet"}
      </button>
    );
  }
  if (chainId !== BSC_TESTNET.id) {
    return (
      <button className="btn small teal" disabled={switching} onClick={() => switchChain({ chainId: BSC_TESTNET.id })}>
        {switching ? "Switching…" : "Switch to BSC Testnet"}
      </button>
    );
  }
  return (
    <span className="btn-row" style={{ gap: 8 }}>
      <span className="badge"><span className="dot" />{shortAddr(address)}</span>
      <button className="btn small ghost" onClick={() => disconnect()}>Disconnect</button>
    </span>
  );
}
