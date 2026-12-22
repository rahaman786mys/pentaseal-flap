"use client";

import { useState } from "react";
import Link from "next/link";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import { keccak256, toBytes, toHex, getContractAddress, encodeAbiParameters, decodeAbiParameters, parseEther } from "viem";
import { PORTAL, FACTORY, TEST_USD, TOKEN_IMPL, SALT_FEE, portalAbi, explorerTx, launchConfigComponents } from "@/lib/config";
import { fmtEther, fmtUsd, shortAddr } from "@/lib/format";

const CLONE_PREFIX = "0x3d602d80600a3d3981f3363d3d373d3d3d363d73";
const CLONE_SUFFIX = "5af43d82803e903d91602b57fd5bf3";

function mineSalt(): { salt: `0x${string}`; token: `0x${string}` } {
  const bytecode = (CLONE_PREFIX + TOKEN_IMPL.slice(2).toLowerCase() + CLONE_SUFFIX) as `0x${string}`;
  let salt = keccak256(toHex(crypto.getRandomValues(new Uint8Array(32)))) as `0x${string}`;
  for (let i = 0; i < 2_000_000; i++) {
    const token = getContractAddress({ from: PORTAL, salt: toBytes(salt), bytecode, opcode: "CREATE2" });
    if (token.toLowerCase().endsWith("7777")) return { salt, token };
    salt = keccak256(salt) as `0x${string}`;
  }
  throw new Error("salt mining failed");
}

export function LaunchConsole() {
  const { address, isConnected, chainId } = useAccount();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient();
  const [name, setName] = useState("Sealed Test Token");
  const [symbol, setSymbol] = useState("SEALT");
  const [meta, setMeta] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "warn" | "info"; text: string; tx?: string } | null>(null);
  const [result, setResult] = useState<{ launcher: `0x${string}`; token: `0x${string}`; salt: `0x${string}`; tx: string } | null>(null);

  const create = async () => {
    setBusy("create");
    setStatus({ kind: "info", text: "Mining a 0x7777 vanity salt and submitting Portal.newLauncher…" });
    setResult(null);
    try {
      if (!isConnected || !address) throw new Error("connect a wallet first");
      if (chainId !== 97) throw new Error("switch to BSC Testnet (chain 97)");
      if (!walletClient || !publicClient) throw new Error("wallet client not ready");
      if (!name.trim() || !symbol.trim()) throw new Error("name and symbol are required");
      const mins = Number(minutes);
      if (!Number.isFinite(mins) || mins < 1 || mins > 7 * 24 * 60) throw new Error("duration must be 1–10080 minutes");
      const quote = TEST_USD;
      const [enabled, priceUsd] = await publicClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "launchQuoteConfig", args: [0, quote] }) as [boolean, bigint];
      const disabled = await publicClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "quoteTokenCreationDisabled", args: [quote] });
      if (!enabled || disabled) throw new Error("official test USD quote is not usable on Portal right now");
      const fee = await publicClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "SALT_LOCK_FEE" });
      if (fee !== SALT_FEE) throw new Error(`Portal salt fee changed: ${fee}`);

      const { salt, token } = mineSalt();
      const closeTime = BigInt(Math.floor(Date.now() / 1000) + Math.floor(mins * 60));
      const config = {
        name: name.trim(), symbol: symbol.trim(), meta: meta.trim(), quoteToken: quote, salt,
        ticketUnits: 1000n, reserveUnits: 300n, unitScale: 10n ** 18n, closeTime,
      };
      const data = encodeAbiParameters([{ type: "tuple", components: launchConfigComponents as any }], [config as any]);
      const hash = await (walletClient as any).writeContract({
        address: PORTAL, abi: portalAbi, functionName: "newLauncher", args: [FACTORY, data], value: fee, chain: undefined,
      });
      setStatus({ kind: "info", text: "Waiting for Portal.newLauncher receipt…", tx: hash });
      const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
      if (receipt.status !== "success") throw new Error("Portal.newLauncher reverted");
      const topic0 = keccak256(toBytes("FlapNewLauncherCreated(address,address,address,string)"));
      const log = receipt.logs.find((l: any) => l.address.toLowerCase() === PORTAL.toLowerCase() && l.topics[0]?.toLowerCase() === topic0.toLowerCase());
      let launcher: `0x${string}` | null = null;
      if (log?.data) {
        const [emitted] = decodeAbiParameters([{ type: "address" }, { type: "address" }, { type: "address" }, { type: "string" }], log.data);
        launcher = emitted as `0x${string}`;
      }
      if (!launcher) throw new Error("launcher created but event not decoded; inspect the tx");
      setResult({ launcher, token, salt, tx: hash });
      setStatus({ kind: "ok", text: `Launcher created through real Flap Portal. Salt fee ${fmtEther(fee)}; quote price $${Number(priceUsd) / 1e18}.`, tx: hash });
    } catch (e: any) {
      setStatus({ kind: "warn", text: e?.shortMessage || e?.message || String(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, .9fr)", gap: 22 }}>
      <div className="panel">
        <div className="eyebrow" style={{ marginBottom: 8 }}>Create a round · Flap Portal newLauncher</div>
        <h2 style={{ fontSize: "clamp(1.8rem, 3vw, 2.5rem)", marginBottom: 10 }}>Launch five sealed lots.</h2>
        <p className="muted small" style={{ marginBottom: 18 }}>
          This sends a real <code>Portal.newLauncher</code> transaction from your wallet. The factory deploys a beacon-proxy Launcher,
          which locks its own <code>0x7777</code> vanity salt. Fixed economics: 1,000,000 supply · 5 × 100,000-token lots · 50% pool ·
          1,000 test USD ticket · 300 test USD reserve. Testnet prototype only.
        </p>

        <div className="row">
          <div className="field"><label>Token name</label><input className="input" value={name} maxLength={64} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field" style={{ maxWidth: 180 }}><label>Symbol</label><input className="input" value={symbol} maxLength={16} onChange={(e) => setSymbol(e.target.value)} /></div>
        </div>
        <div className="field">
          <label>Metadata IPFS CID (optional)</label>
          <input className="input mono" value={meta} maxLength={256} placeholder="bafkrei… from Flap upload API" onChange={(e) => setMeta(e.target.value)} />
        </div>
        <div className="row">
          <div className="field"><label>Bidding window (minutes)</label><input className="input" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></div>
          <div className="field"><label>Quote token</label><input className="input" value="Official test USD (0x190C…0157)" disabled /></div>
        </div>
        <div className="field">
          <label>Quick choices for a test launch</label>
          <div className="btn-row">
            <button type="button" className="btn small ghost" onClick={() => setMinutes("5")}>5 min</button>
            <button type="button" className="btn small ghost" onClick={() => setMinutes("15")}>15 min</button>
            <button type="button" className="btn small ghost" onClick={() => setMinutes("60")}>1 hour</button>
            <button type="button" className="btn small ghost" onClick={() => setMinutes("1440")}>1 day</button>
          </div>
        </div>
        <div className="btn-row">
          <button className="btn" disabled={busy === "create" || !isConnected} onClick={create}>
            {busy === "create" ? <span className="spin" /> : null} Mine 0x7777 salt &amp; create Launcher
          </button>
          {!isConnected && <span className="small muted">Connect a wallet with a little tBNB for the 0.005 tBNB salt fee + gas.</span>}
        </div>

        {status && (
          <div className={`notice ${status.kind === "ok" ? "ok" : status.kind === "warn" ? "warn" : "gold"}`} style={{ marginTop: 16 }}>
            {status.text} {status.tx && <a href={explorerTx(status.tx)} target="_blank" rel="noreferrer">tx ↗</a>}
          </div>
        )}
        {result && (
          <div className="notice ok" style={{ marginTop: 14 }}>
            <strong>Round is live.</strong><br />
            Launcher <span className="mono wrapAnywhere">{result.launcher}</span><br />
            Predicted token <span className="mono wrapAnywhere">{result.token}</span><br />
            Salt <span className="mono wrapAnywhere">{result.salt}</span><br />
            <div className="btn-row" style={{ marginTop: 12 }}>
              <Link className="btn small" href={`/bid/?launcher=${result.launcher}`}>Open bid console for this Launcher →</Link>
            </div>
          </div>
        )}
      </div>

      <div className="grid" style={{ gap: 18, alignContent: "start" }}>
        <div className="panel tight">
          <div className="eyebrow" style={{ marginBottom: 8 }}>What this transaction does</div>
          <ol className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.75 }}>
            <li>Your wallet calls <code>Portal.newLauncher(factory, data)</code> with exactly <code>0.005 tBNB</code>.</li>
            <li>The Portal calls <code>PentasealFactory.newLauncher</code>, which deploys a fresh beacon proxy using your vanity salt.</li>
            <li>The Launcher locks the token salt itself with <code>Portal.lockSalt</code> and stores your round config.</li>
            <li>The Portal reads the Launcher&apos;s <code>description()</code> JSON for its creation log.</li>
          </ol>
        </div>
        <div className="panel tight">
          <div className="eyebrow" style={{ marginBottom: 8 }}>Why 0.005 tBNB?</div>
          <p className="small muted">
            That is Flap&apos;s fixed <code>SALT_LOCK_FEE()</code> on the Pool Launch Portal. It is not a Pentaseal fee. The salt must be
            locked by the Launcher itself; only the locker can use it at launch. This is why the factory forwards the fee to the
            Launcher initializer, which calls <code>lockSalt</code>.
          </p>
          <p className="small dim" style={{ marginTop: 10 }}>
            Factory: <span className="mono">{shortAddr(FACTORY, 6)}</span><br />
            Portal: <span className="mono">{shortAddr(PORTAL, 6)}</span>
          </p>
        </div>
        <div className="panel tight" style={{ borderColor: "rgba(224,138,122,.32)" }}>
          <p className="small muted">
            <strong>Testnet only.</strong> No mainnet factory is enabled. On mainnet Flap must audit and enable a LauncherFactory;
            Zama FHEVM is not live on BNB Chain mainnet. Bid only free test USD.
          </p>
        </div>
      </div>
    </div>
  );
}
