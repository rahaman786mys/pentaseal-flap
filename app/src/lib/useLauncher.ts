"use client";

import { useEffect, useState } from "react";
import { createPublicClient, fallback, http, type Address } from "viem";
import { BSC_TESTNET, RPC_URLS, launcherAbi, LAUNCHER } from "./config";

const client = createPublicClient({
  chain: BSC_TESTNET,
  transport: fallback(RPC_URLS.map((u) => http(u, { timeout: 20_000 }))),
});

export type LauncherState = {
  address: Address;
  loaded: boolean;
  error?: string;
  phase: number;
  settled: boolean;
  failed: boolean;
  launched: boolean;
  cancelled: boolean;
  revealRequested: boolean;
  name: string;
  symbol: string;
  meta: string;
  creator: Address;
  quoteToken: Address;
  ticketUnits: number;
  reserveUnits: number;
  tickScale: bigint;
  ticketAmount: bigint;
  closeTime: number;
  bidCount: number;
  clearingPriceUnits: number;
  clearingPrice: bigint;
  poolQuote: bigint;
  poolToken: bigint;
  token: Address;
  pool: Address;
  winners: Address[];
  description: string;
};

const EMPTY: LauncherState = {
  address: "0x0000000000000000000000000000000000000000",
  loaded: false,
  phase: 0,
  settled: false,
  failed: false,
  launched: false,
  cancelled: false,
  revealRequested: false,
  name: "",
  symbol: "",
  meta: "",
  creator: "0x0000000000000000000000000000000000000000",
  quoteToken: "0x0000000000000000000000000000000000000000",
  ticketUnits: 0,
  reserveUnits: 0,
  tickScale: 0n,
  ticketAmount: 0n,
  closeTime: 0,
  bidCount: 0,
  clearingPriceUnits: 0,
  clearingPrice: 0n,
  poolQuote: 0n,
  poolToken: 0n,
  token: "0x0000000000000000000000000000000000000000",
  pool: "0x0000000000000000000000000000000000000000",
  winners: [],
  description: "",
};

export async function readLauncher(addr: Address): Promise<LauncherState> {
  const c = { address: addr, abi: launcherAbi } as const;
  const reads = await Promise.all([
    client.readContract({ ...c, functionName: "phase" }),
    client.readContract({ ...c, functionName: "settled" }),
    client.readContract({ ...c, functionName: "failed" }),
    client.readContract({ ...c, functionName: "launched" }),
    client.readContract({ ...c, functionName: "cancelled" }),
    client.readContract({ ...c, functionName: "revealRequested" }),
    client.readContract({ ...c, functionName: "tokenName" }),
    client.readContract({ ...c, functionName: "tokenSymbol" }),
    client.readContract({ ...c, functionName: "tokenMeta" }),
    client.readContract({ ...c, functionName: "creator" }),
    client.readContract({ ...c, functionName: "quoteToken" }),
    client.readContract({ ...c, functionName: "ticketUnits" }),
    client.readContract({ ...c, functionName: "reserveUnits" }),
    client.readContract({ ...c, functionName: "tickScale" }),
    client.readContract({ ...c, functionName: "ticketAmount" }),
    client.readContract({ ...c, functionName: "closeTime" }),
    client.readContract({ ...c, functionName: "bidCount" }),
    client.readContract({ ...c, functionName: "clearingPriceUnits" }),
    client.readContract({ ...c, functionName: "clearingPrice" }),
    client.readContract({ ...c, functionName: "poolQuote" }),
    client.readContract({ ...c, functionName: "poolToken" }),
    client.readContract({ ...c, functionName: "token" }),
    client.readContract({ ...c, functionName: "pool" }),
    client.readContract({ ...c, functionName: "description" }),
  ]);
  const launching = Number(reads[2]) === 0 && Boolean(reads[3]);
  const winners: Address[] = [];
  if (launching) {
    for (let i = 0; i < 5; i++) {
      winners.push(await client.readContract({ ...c, functionName: "winners", args: [BigInt(i)] }));
    }
  }
  return {
    address: addr,
    loaded: true,
    phase: Number(reads[0]),
    settled: Boolean(reads[1]),
    failed: Boolean(reads[2]),
    launched: Boolean(reads[3]),
    cancelled: Boolean(reads[4]),
    revealRequested: Boolean(reads[5]),
    name: reads[6],
    symbol: reads[7],
    meta: reads[8],
    creator: reads[9],
    quoteToken: reads[10],
    ticketUnits: Number(reads[11]),
    reserveUnits: Number(reads[12]),
    tickScale: reads[13],
    ticketAmount: reads[14],
    closeTime: Number(reads[15]),
    bidCount: Number(reads[16]),
    clearingPriceUnits: Number(reads[17]),
    clearingPrice: reads[18],
    poolQuote: reads[19],
    poolToken: reads[20],
    token: reads[21],
    pool: reads[22],
    winners,
    description: reads[23],
  };
}

export function useLauncherState(addr?: Address | string | null, pollMs = 12000) {
  const target = ((addr && /^0x[0-9a-fA-F]{40}$/.test(addr) ? addr : LAUNCHER) || LAUNCHER) as Address;
  const [state, setState] = useState<LauncherState>({ ...EMPTY, address: target });

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loaded: false, address: target }));
    const load = async () => {
      try {
        const next = await readLauncher(target);
        if (alive) setState(next);
      } catch (e: any) {
        if (alive) setState((s) => ({ ...s, loaded: true, error: e?.shortMessage || e?.message || "read failed", address: target }));
      }
    };
    load();
    const t = setInterval(load, pollMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [target, pollMs]);
  return state;
}

export async function readUserLauncher(addr: Address, user: Address, token?: Address, quoteToken?: Address) {
  const c = { address: addr, abi: launcherAbi } as const;
  const [hasBid, claimed, isWinner, quoteBal, allowance] = await Promise.all([
    client.readContract({ ...c, functionName: "hasBid", args: [user] }),
    client.readContract({ ...c, functionName: "claimed", args: [user] }),
    client.readContract({ ...c, functionName: "isWinner", args: [user] }),
    quoteToken && quoteToken !== "0x0000000000000000000000000000000000000000"
      ? client.readContract({ address: quoteToken, abi: [{ type: "function", name: "balanceOf", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" }] as const, functionName: "balanceOf", args: [user] })
      : Promise.resolve(0n),
    quoteToken && quoteToken !== "0x0000000000000000000000000000000000000000"
      ? client.readContract({ address: quoteToken, abi: [{ type: "function", name: "allowance", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" }] as const, functionName: "allowance", args: [user, addr] })
      : Promise.resolve(0n),
  ]);
  return { hasBid, claimed, isWinner, quoteBal, allowance };
}
