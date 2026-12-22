"use client";

import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import Link from "next/link";
import { useLauncherState, readUserLauncher } from "@/lib/useLauncher";
import { FLAGSHIP, LAUNCHER, PHASE_LABEL, explorerAddr, explorerTx, ZERO } from "@/lib/config";
import { fmtEther, fmtUsd, fmtTime, shortAddr, timeLeft, fmtUnits } from "@/lib/format";

export function FlagshipLive({ launcher, showLinks = true }: { launcher?: string; showLinks?: boolean }) {
  const { address } = useAccount();
  const state = useLauncherState(launcher || LAUNCHER);
  const [now, setNow] = useState(Math.floor(Date.now() / 1000));
  const [user, setUser] = useState<{ hasBid: boolean; claimed: boolean; isWinner: boolean } | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!address || !state.loaded) { setUser(null); return; }
    readUserLauncher(state.address, address, state.token, state.quoteToken).then((u) => setUser(u)).catch(() => setUser(null));
  }, [address, state.loaded, state.address, state.settled, state.bidCount]);

  const phase = state.loaded ? state.phase : 0;
  const badgeClass = phase === 3 ? "badge" : phase === 4 || phase === 5 ? "badge red" : phase === 2 ? "badge gold" : "badge gold";
  const quoteIsNative = state.quoteToken === ZERO;
  const fmtQuote = (v: bigint | string | number | null | undefined) => quoteIsNative ? fmtEther(v, 4) : fmtUsd(v, 4);
  const clear = state.clearingPriceUnits > 0 ? fmtQuote(state.clearingPrice) : "Sealed";
  const tokenPrice = state.launched && state.clearingPrice > 0n ? (Number(state.clearingPriceUnits) / 100000) : null;

  return (
    <div className="panel" style={{ borderColor: phase === 3 ? "rgba(115,215,200,.36)" : undefined }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "start", flexWrap: "wrap" }}>
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Live flagship round · Flap Pool Launch</div>
          <h3 style={{ marginBottom: 4 }}>
            {state.loaded ? state.name : "Loading…"} <span className="gold" style={{ fontSize: "0.8em" }}>{state.loaded ? state.symbol : ""}</span>
          </h3>
          <div className="small muted wrapAnywhere">
            Launcher <a href={explorerAddr(state.address)} target="_blank" rel="noreferrer">{shortAddr(state.address, 6)}</a>
            {" · "}Creator <a href={explorerAddr(state.creator)} target="_blank" rel="noreferrer">{shortAddr(state.creator)}</a>
          </div>
        </div>
        <span className={badgeClass}><span className="dot" />{state.loaded ? PHASE_LABEL[phase] || "Unknown" : "Reading chain…"}</span>
      </div>

      {state.error && <div className="notice warn" style={{ marginTop: 16 }}>RPC read error: {state.error}</div>}

      <div className="stat-grid" style={{ marginTop: 20 }}>
        <div className="stat">
          <div className="label">Fixed ticket</div>
          <div className="value">{state.loaded ? fmtQuote(state.ticketAmount) : "—"}</div>
          <div className="sub">identical for every wallet</div>
        </div>
        <div className="stat">
          <div className="label">Sealed bids</div>
          <div className="value">{state.loaded ? state.bidCount : "—"} <span className="muted" style={{ fontSize: ".62em" }}>/ 5 lots</span></div>
          <div className="sub">one bid per wallet; values encrypted</div>
        </div>
        <div className="stat">
          <div className="label">Clearing price</div>
          <div className="value">{state.loaded ? (state.launched ? clear : state.failed ? "No clearing" : "Sealed") : "—"}</div>
          <div className="sub">{state.launched ? "5th-highest bid · uniform" : "revealed only at settlement"}</div>
        </div>
        <div className="stat">
          <div className="label">{phase === 0 ? "Closes in" : phase === 3 ? "Flap pool" : "Close time"}</div>
          <div className="value">{phase === 0 ? timeLeft(state.closeTime || now) : (state.loaded ? fmtTime(state.closeTime) : "—")}</div>
          <div className="sub">{state.launched ? "LP burned · opens at clearing price" : quoteIsNative ? "native tBNB quote" : "official test USD quote"}</div>
        </div>
      </div>

      {state.launched && (
        <div className="notice ok" style={{ marginTop: 16 }}>
          <strong>Launched through the real Flap Pool Launch Portal.</strong>{" "}
          5 winners pay {clear} each → <strong>{fmtQuote(state.poolQuote)}</strong> seeded as poolQuote against{" "}
          <strong>{fmtUnits(state.poolToken, 18, 0)} {state.symbol}</strong> as poolToken. Opening reserve ratio = clearing price
          {tokenPrice ? ` ≈ ${tokenPrice} test USD / ${state.symbol}` : ""} before trading taxes/fees. LP burned by Flap.
        </div>
      )}

      {state.settled && state.failed && (
        <div className="notice warn" style={{ marginTop: 16 }}>
          This round settled as <strong>failed</strong> (below-reserve clearing or Portal launch failure). Every bidder can claim a full ticket refund; no token was launched.
        </div>
      )}

      {state.launched && state.winners.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <div className="eyebrow" style={{ marginBottom: 10 }}>Five public winners · 100,000 {state.symbol} each</div>
          <div className="tx-list">
            {state.winners.map((w, i) => (
              <div key={w} className="small">
                <span className="gold mono">#{i + 1}</span>{" "}
                <a href={explorerAddr(w)} target="_blank" rel="noreferrer" className="mono">{w}</a>
                {address && w.toLowerCase() === address.toLowerCase() && <span className="badge" style={{ marginLeft: 8 }}>you</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {address && state.loaded && (
        <div className="notice gold" style={{ marginTop: 16 }}>
          {user?.hasBid ? (
            <>
              Your wallet has a sealed bid.{" "}
              {state.launched && user.isWinner ? <strong>Winner: 100,000 {state.symbol} + refund.</strong> : state.settled ? <strong>{state.failed ? "Full refund" : "Refund"}</strong> : "Outcome is still sealed."}{" "}
              {user.claimed ? "Already claimed." : state.settled ? <>Not claimed yet. <Link href="/bid/">Open bid console to claim →</Link></> : "Claim opens after settlement."}
            </>
          ) : phase === 0 ? (
            <>This wallet has not bid yet. <Link href="/bid/">Seal a bid in the console →</Link></>
          ) : (
            <>This wallet did not bid in this round.</>
          )}
        </div>
      )}

      {showLinks && (
        <div className="btn-row" style={{ marginTop: 20 }}>
          <Link className="btn small" href="/bid/">Open bid console</Link>
          {state.launched && state.token !== ZERO && (
            <a className="btn small ghost" href={explorerAddr(state.token)} target="_blank" rel="noreferrer">Token {shortAddr(state.token)} ↗</a>
          )}
          {state.launched && state.pool !== ZERO && (
            <a className="btn small ghost" href={explorerAddr(state.pool)} target="_blank" rel="noreferrer">Pool {shortAddr(state.pool)} ↗</a>
          )}
          {FLAGSHIP.settleTx && <a className="btn small ghost" href={explorerTx(FLAGSHIP.settleTx)} target="_blank" rel="noreferrer">Settlement tx ↗</a>}
          {FLAGSHIP.createdTx && <a className="btn small ghost" href={explorerTx(FLAGSHIP.createdTx)} target="_blank" rel="noreferrer">Launcher created via Flap Portal ↗</a>}
        </div>
      )}
    </div>
  );
}
