"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import Link from "next/link";
import { ZERO, TEST_USD, launcherAbi, erc20Abi, explorerTx, PHASE_LABEL, LAUNCHER } from "@/lib/config";
import { useLauncherState, readUserLauncher } from "@/lib/useLauncher";
import { getZamaSdk } from "@/lib/zama";
import { fmtUnits, fmtUsd, fmtEther, fmtTime, shortAddr, timeLeft } from "@/lib/format";

type UserState = { hasBid: boolean; claimed: boolean; isWinner: boolean; quoteBal: bigint; allowance: bigint } | null;

export function BidConsole() {
  const params = useSearchParams();
  const initial = params.get("launcher");
  const [launcherInput, setLauncherInput] = useState(initial || LAUNCHER);
  const [activeLauncher, setActiveLauncher] = useState((initial || LAUNCHER) as `0x${string}`);
  const [price, setPrice] = useState("600");
  const [status, setStatus] = useState<{ kind: "info" | "ok" | "warn"; text: string; tx?: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [user, setUser] = useState<UserState>(null);
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(Math.floor(Date.now() / 1000));

  const state = useLauncherState(activeLauncher);
  const { address, isConnected, chainId } = useAccount();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient();

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  const reloadUser = useCallback(async () => {
    if (!address || !state.loaded) { setUser(null); return; }
    try {
      setUser(await readUserLauncher(state.address, address, state.token, state.quoteToken));
    } catch { setUser(null); }
  }, [address, state.loaded, state.address, state.token, state.quoteToken]);

  useEffect(() => { reloadUser(); }, [reloadUser, tick, state.bidCount, state.settled]);

  const quoteIsNative = state.quoteToken === ZERO;
  const quoteLabel = quoteIsNative ? "tBNB" : state.quoteToken.toLowerCase() === TEST_USD.toLowerCase() ? "test USD" : "quote";
  const fmtQ = (v?: bigint | null) => quoteIsNative ? fmtEther(v, 4) : fmtUsd(v, 4);

  const run = async (label: string, fn: () => Promise<string | void>) => {
    setBusy(label);
    setStatus({ kind: "info", text: `${label}…` });
    try {
      const hash = await fn();
      if (hash) setStatus({ kind: "ok", text: `${label} confirmed`, tx: hash });
      else setStatus({ kind: "ok", text: `${label} done` });
    } catch (e: any) {
      const msg = e?.shortMessage || e?.message || String(e);
      setStatus({ kind: "warn", text: `${label} failed: ${msg}` });
    } finally {
      setBusy(null);
      setTick((x) => x + 1);
    }
  };

  const wait = async (hash: `0x${string}`) => {
    if (!publicClient) throw new Error("no public client");
    const r = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
    if (r.status !== "success") throw new Error("transaction reverted");
    return hash;
  };

  const requireWallet = () => {
    if (!isConnected || !address) throw new Error("connect wallet first");
    if (chainId !== 97) throw new Error("switch wallet to BSC Testnet (chain 97)");
    if (!walletClient) throw new Error("wallet client not ready");
    return { address, walletClient };
  };

  const onLoadLauncher = () => {
    const v = launcherInput.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(v)) { setStatus({ kind: "warn", text: "Enter a valid Launcher address." }); return; }
    setActiveLauncher(v as `0x${string}`);
    setStatus(null);
  };

  const mintTestUsd = () => run("Mint test USD", async () => {
    const { address, walletClient } = requireWallet();
    if (user && user.quoteBal >= state.ticketAmount) return;
    const need = state.ticketAmount - (user?.quoteBal || 0n);
    const hash = await walletClient.writeContract({ address: TEST_USD, abi: erc20Abi, functionName: "mint", args: [address, need], chain: undefined } as any);
    return wait(hash as `0x${string}`);
  });

  const approveTicket = () => run("Approve ticket", async () => {
    const { walletClient } = requireWallet();
    if (user && user.allowance >= state.ticketAmount) return;
    const hash = await walletClient.writeContract({ address: state.quoteToken, abi: erc20Abi, functionName: "approve", args: [state.address, state.ticketAmount], chain: undefined } as any);
    return wait(hash as `0x${string}`);
  });

  const sealBid = () => run("Seal encrypted bid", async () => {
    const { address, walletClient } = requireWallet();
    if (state.phase !== 0) throw new Error("bidding is closed");
    if (state.quoteToken.toLowerCase() === TEST_USD.toLowerCase() && !quoteIsNative) {
      if (!user || user.quoteBal < state.ticketAmount) throw new Error("mint test USD first");
      if (user.allowance < state.ticketAmount) throw new Error("approve the ticket first");
    }
    let p: bigint;
    try { p = BigInt(price.trim()); } catch { throw new Error("bid must be an integer in tick units"); }
    if (p < 1n || p > BigInt(state.ticketUnits)) throw new Error(`bid must be between 1 and ${state.ticketUnits}`);
    if (!(window as any).ethereum) throw new Error("no injected wallet provider");
    const sdk = await getZamaSdk({ account: address, ethereum: (window as any).ethereum });
    const enc = await sdk.encryptBid(p, state.address);
    sdk.terminate();
    const hash = await walletClient.writeContract({
      address: state.address, abi: launcherAbi, functionName: "bid", args: [enc.handle, enc.proof],
      value: quoteIsNative ? state.ticketAmount : 0n, chain: undefined,
    } as any);
    return wait(hash as `0x${string}`);
  });

  const requestReveal = () => run("Request reveal", async () => {
    const { walletClient } = requireWallet();
    const hash = await walletClient.writeContract({ address: state.address, abi: launcherAbi, functionName: "requestReveal", args: [], chain: undefined } as any);
    return wait(hash as `0x${string}`);
  });

  const settleWithKms = () => run("Public-decrypt & settle", async () => {
    const { address, walletClient } = requireWallet();
    if (!publicClient) throw new Error("no public client");
    if (!(window as any).ethereum) throw new Error("no injected wallet provider");
    const handles = await publicClient.readContract({ address: state.address, abi: launcherAbi, functionName: "revealHandles" }) as `0x${string}`[];
    const sdk = await getZamaSdk({ account: address, ethereum: (window as any).ethereum });
    const dec = await sdk.revealAndSettle(handles);
    sdk.terminate();
    const hash = await walletClient.writeContract({ address: state.address, abi: launcherAbi, functionName: "settle", args: [dec.abiEncodedClearValues, dec.decryptionProof], gas: 15_000_000n, chain: undefined } as any);
    return wait(hash as `0x${string}`);
  });

  const claim = () => run("Claim", async () => {
    const { walletClient } = requireWallet();
    const hash = await walletClient.writeContract({ address: state.address, abi: launcherAbi, functionName: "claim", args: [], chain: undefined } as any);
    return wait(hash as `0x${string}`);
  });

  const emergency = () => run("Emergency refund", async () => {
    const { walletClient } = requireWallet();
    const hash = await walletClient.writeContract({ address: state.address, abi: launcherAbi, functionName: "emergencyRefund", args: [], chain: undefined } as any);
    return wait(hash as `0x${string}`);
  });

  const phase = state.phase;
  const canBid = state.loaded && phase === 0 && now < state.closeTime;
  const needMint = !quoteIsNative && (!user || user.quoteBal < state.ticketAmount);
  const needApprove = !quoteIsNative && (!user || user.allowance < state.ticketAmount);
  const showClaim = state.loaded && state.settled && user?.hasBid && !user?.claimed;
  const canEmergency = state.loaded && !state.settled && !state.cancelled && now > state.closeTime + 3 * 86400 && user?.hasBid && !user?.claimed;

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, .9fr)", gap: 22 }}>
      <div className="panel">
        <div className="eyebrow" style={{ marginBottom: 8 }}>Bid console · BSC testnet</div>
        <h2 style={{ fontSize: "clamp(1.8rem, 3vw, 2.5rem)", marginBottom: 10 }}>Seal a bid without showing it.</h2>
        <p className="muted small" style={{ marginBottom: 18 }}>
          Ticket is fixed for every wallet. Your bid is encrypted in the browser with Zama FHE and submitted with an input proof.
          Nobody sees the value on-chain — not during bidding and, if you lose, never.
        </p>

        <div className="field">
          <label>Launcher address</label>
          <div className="row">
            <input className="input mono" value={launcherInput} onChange={(e) => setLauncherInput(e.target.value)} placeholder="0x…" style={{ flex: "1 1 300px" }} />
            <button className="btn small ghost" type="button" onClick={onLoadLauncher} style={{ flex: "0 0 auto" }}>Load</button>
          </div>
        </div>

        {state.loaded ? (
          <>
            <div className="stat-grid" style={{ marginBottom: 18 }}>
              <div className="stat"><div className="label">Round</div><div className="value" style={{ fontSize: "1.15rem" }}>{state.name} <span className="gold">{state.symbol}</span></div><div className="sub">{PHASE_LABEL[phase]}</div></div>
              <div className="stat"><div className="label">Fixed ticket</div><div className="value" style={{ fontSize: "1.15rem" }}>{fmtQ(state.ticketAmount)}</div><div className="sub">one lot per winning wallet</div></div>
              <div className="stat"><div className="label">Bids</div><div className="value">{state.bidCount} <span className="muted" style={{ fontSize: ".6em" }}>/ 5 slots</span></div><div className="sub">{phase === 0 ? `closes in ${timeLeft(state.closeTime)}` : fmtTime(state.closeTime)}</div></div>
              <div className="stat"><div className="label">Clearing price</div><div className="value">{state.launched ? fmtQ(state.clearingPrice) : state.failed ? "No clearing" : "Sealed"}</div><div className="sub">5th-highest bid</div></div>
            </div>

            {(phase === 0 || user?.hasBid) && (
              <div className="notice gold" style={{ marginBottom: 16 }}>
                {user?.hasBid ? (
                  <>
                    <strong>Your bid is sealed.</strong>{" "}
                    {state.settled
                      ? state.launched && user.isWinner
                        ? `You won one lot: 100,000 ${state.symbol} + ${fmtQ(state.ticketAmount - state.clearingPrice)} refund.`
                        : `You are not a winner: claim your full ${fmtQ(state.ticketAmount)} ticket refund.`
                      : "Only the clearing price and five winner indices will be revealed at settlement."}
                  </>
                ) : (
                  <>No bid from your wallet on this launcher yet. {phase === 0 ? "Use the ticket flow below." : "Bidding has closed."}</>
                )}
              </div>
            )}

            {canBid && (
              <>
                <div className="eyebrow" style={{ marginBottom: 10 }}>Seal your bid</div>
                {!quoteIsNative && (
                  <div className="btn-row" style={{ marginBottom: 14 }}>
                    <button className="btn small ghost" disabled={!!busy || !isConnected} onClick={mintTestUsd}>
                      {busy === "Mint test USD" ? <span className="spin" /> : null} 1 · Mint {fmtQ(state.ticketAmount)} test USD
                    </button>
                    <button className="btn small ghost" disabled={!!busy || !isConnected || needMint} onClick={approveTicket}>
                      {busy === "Approve ticket" ? <span className="spin" /> : null} 2 · Approve ticket
                    </button>
                    <span className="small muted">
                      balance {user ? fmtQ(user.quoteBal) : "—"} · allowance {user ? fmtQ(user.allowance) : "—"}
                    </span>
                  </div>
                )}
                <div className="row" style={{ alignItems: "end" }}>
                  <div className="field" style={{ flex: "1 1 220px" }}>
                    <label>Your sealed price per lot ({quoteLabel}, 1–{state.ticketUnits})</label>
                    <input className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
                  </div>
                  <div className="field" style={{ flex: "0 0 auto" }}>
                    <button className="btn" disabled={!!busy || !isConnected || (needMint || needApprove) && !quoteIsNative} onClick={sealBid}>
                      {busy === "Seal encrypted bid" ? <span className="spin" /> : null} 3 · Seal bid with FHE
                    </button>
                  </div>
                </div>
                <p className="small dim" style={{ marginTop: -4 }}>
                  Your bid is an integer number of {quoteLabel} per 100,000-token lot. Bids above the ticket or zero are treated as zero.
                  Ties keep the earlier bid. One bid per wallet. {isConnected ? "" : "Connect a wallet to bid."}
                </p>
              </>
            )}

            {phase !== 0 && (
              <div className="btn-row" style={{ marginTop: 14 }}>
                {phase === 1 && <button className="btn small" disabled={!!busy || !isConnected} onClick={requestReveal}>{busy === "Request reveal" ? <span className="spin" /> : null} Request reveal (permissionless)</button>}
                {phase === 2 && <button className="btn small teal" disabled={!!busy || !isConnected} onClick={settleWithKms}>{busy === "Public-decrypt & settle" ? <span className="spin" /> : null} Public-decrypt 6 handles & settle</button>}
                {phase === 2 && <span className="small muted">Or run <code>node scripts/keeper.mjs</code> — KMS proof verified on-chain.</span>}
                {showClaim && <button className="btn small" disabled={!!busy || !isConnected} onClick={claim}>{busy === "Claim" ? <span className="spin" /> : null} Claim {state.launched && user?.isWinner ? `100,000 ${state.symbol} + refund` : "ticket refund"}</button>}
                {user?.claimed && <span className="badge"><span className="dot" />Already claimed</span>}
                {canEmergency && <button className="btn small ghost" disabled={!!busy || !isConnected} onClick={emergency}>Emergency refund (timeout)</button>}
              </div>
            )}
          </>
        ) : (
          <p className="muted">Reading launcher state from BSC testnet…</p>
        )}

        {status && (
          <div className={`notice ${status.kind === "ok" ? "ok" : status.kind === "warn" ? "warn" : "gold"}`} style={{ marginTop: 16 }}>
            {status.text}{" "}
            {status.tx && <a href={explorerTx(status.tx)} target="_blank" rel="noreferrer">tx ↗</a>}
          </div>
        )}

        <div className="hr" />
        <p className="small dim">
          Need a fresh round? <Link href="/launch/">Create one through Flap Portal →</Link>{" "}
          New here? Read the <Link href="/proof/">proof & privacy boundary →</Link>
        </p>
      </div>

      <div className="grid" style={{ gap: 18, alignContent: "start" }}>
        <div className="panel tight">
          <div className="eyebrow" style={{ marginBottom: 8 }}>Launcher snapshot</div>
          {state.loaded ? (
            <dl className="kv">
              <dt>Launcher</dt><dd><a href={`https://testnet.bscscan.com/address/${state.address}`} target="_blank" rel="noreferrer" className="mono">{state.address}</a></dd>
              <dt>Phase</dt><dd><span className="badge gold"><span className="dot" />{PHASE_LABEL[phase]}</span></dd>
              <dt>Creator</dt><dd className="mono">{shortAddr(state.creator, 6)}</dd>
              <dt>Quote</dt><dd>{quoteLabel} <span className="mono dim">({shortAddr(state.quoteToken)})</span></dd>
              <dt>Ticket</dt><dd>{fmtQ(state.ticketAmount)}</dd>
              <dt>Reserve / lot</dt><dd>{fmtQ(BigInt(state.reserveUnits) * state.tickScale)}</dd>
              <dt>Close time</dt><dd>{fmtTime(state.closeTime)}</dd>
              <dt>Bid count</dt><dd>{state.bidCount}</dd>
              {state.launched && <><dt>Token</dt><dd><a className="mono" href={`https://testnet.bscscan.com/address/${state.token}`} target="_blank" rel="noreferrer">{state.token}</a></dd></>}
              {state.launched && <><dt>Pool</dt><dd><a className="mono" href={`https://testnet.bscscan.com/address/${state.pool}`} target="_blank" rel="noreferrer">{state.pool}</a></dd></>}
              {state.launched && <><dt>poolQuote / poolToken</dt><dd>{fmtQ(state.poolQuote)} / {fmtUnits(state.poolToken, 18, 0)} {state.symbol}</dd></>}
            </dl>
          ) : <p className="small muted">Reading…</p>}
        </div>
        <div className="panel tight">
          <div className="eyebrow" style={{ marginBottom: 8 }}>What stays sealed</div>
          <p className="small muted">
            Your bid value is an <code>euint64</code> ciphertext. Only handles are stored. After close, the contract marks exactly
            six handles public: the fifth-highest price and the five winning bid indices. The clearing price becomes public;
            other bids are never decrypted. Wallet address, ticket transfer and claim are public.
          </p>
          <p className="small dim" style={{ marginTop: 8 }}>
            Zama KMS threshold and coprocessor are trusted for FHE execution and public decryption proofs. Testnet prototype,
            official test USD, no real value, not audited.
          </p>
        </div>
      </div>
    </div>
  );
}
