import Link from "next/link";
import deployment from "@/config/97.json";
import { FLAGSHIP, PORTAL, FACTORY, TEST_USD, TOKEN_IMPL, explorerAddr, explorerTx } from "@/lib/config";
import { shortAddr } from "@/lib/format";

const data = deployment as any;
const f = data.flagship;

export default function ProofPage() {
  const contracts = [
    { name: "Flap Pool Launch Portal (official)", addr: PORTAL },
    { name: "Official test USD quote (Flap testnet)", addr: TEST_USD },
    { name: "Flap tax token implementation (vanity base)", addr: TOKEN_IMPL },
    { name: "PentasealFactory (lf-v1)", addr: FACTORY, sourcify: true },
    { name: "PentasealLauncher implementation", addr: data.implementation, sourcify: true },
    { name: "Beacon proxy (permissioned to Flap guardian)", addr: data.beacon },
    { name: "Flagship Launcher (created via Portal)", addr: f.launcher, sourcify: true },
  ].filter((c) => c.addr);

  return (
    <section className="section">
      <div className="wrap">
        <div className="eyebrow" style={{ marginBottom: 10 }}>Evidence · Chain 97 · BSC Testnet</div>
        <h1 style={{ fontSize: "clamp(2.4rem, 5.5vw, 4.4rem)", marginBottom: 16 }}>Proof, not promises.</h1>
        <p className="muted" style={{ maxWidth: 760, marginBottom: 30 }}>
          Pentaseal ran end-to-end on BNB Smart Chain Testnet using the official Flap Pool Launch Portal and Zama FHEVM:
          Launcher creation, ten encrypted bids, KMS-verified public reveal of six handles, real Flap launch, and claims/refunds.
          Every row links to the artifact. Testnet prototype · official test USD only · not audited.
        </p>

        <div className="grid two">
          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 10 }}>Deployed addresses</div>
            <div className="tableWrap">
              <table>
                <thead><tr><th>Contract</th><th>Address</th><th>Verify</th></tr></thead>
                <tbody>
                  {contracts.map((c) => (
                    <tr key={c.addr}>
                      <td><strong>{c.name}</strong></td>
                      <td><a className="mono" href={explorerAddr(c.addr)} target="_blank" rel="noreferrer">{shortAddr(c.addr, 6)}</a></td>
                      <td>
                        {c.sourcify
                          ? <a href={`https://sourcify.dev/#/lookup/${c.addr}`} target="_blank" rel="noreferrer">Sourcify ↗</a>
                          : <span className="dim">Flap ↗</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small dim" style={{ marginTop: 10 }}>
              The real Flap Portal is at <code>0x00004210…60000</code> (v1.3.0 at snapshot). The Launcher is a beacon proxy from
              PentasealFactory; the beacon upgrade function is callable only by the Flap guardian. No owner, no withdraw, no pause in the Launcher.
            </p>
          </div>

          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 10 }}>Flagship lifecycle</div>
            <div className="tx-list">
              {data.factoryTxs?.deployImplementation && <a href={explorerTx(data.factoryTxs.deployImplementation)} target="_blank" rel="noreferrer">Deploy Launcher implementation ↗</a>}
              {data.factoryTxs?.deployFactory && <a href={explorerTx(data.factoryTxs.deployFactory)} target="_blank" rel="noreferrer">Deploy PentasealFactory + beacon ↗</a>}
              {f.createdTx && <a href={explorerTx(f.createdTx)} target="_blank" rel="noreferrer">Portal.newLauncher — Launcher created and salt locked ↗</a>}
              {(f.bids || []).map((b: any, i: number) => (
                <a key={b.txHash} href={explorerTx(b.txHash)} target="_blank" rel="noreferrer">Sealed bid #{i + 1} · {shortAddr(b.address)} · {shortAddr(b.txHash, 6)} ↗</a>
              ))}
              {f.requestRevealTx && <a href={explorerTx(f.requestRevealTx)} target="_blank" rel="noreferrer">requestReveal — exactly 6 handles made public ({f.handles?.length}) ↗</a>}
              {f.settleTx && <a href={explorerTx(f.settleTx)} target="_blank" rel="noreferrer"><strong>Settle — KMS proof checked + real Flap launch ↗</strong></a>}
              {(f.claims || []).map((c: any, i: number) => (
                <a key={c.txHash} href={explorerTx(c.txHash)} target="_blank" rel="noreferrer">Claim #{i + 1} · {shortAddr(c.address)} · {shortAddr(c.txHash, 6)} ↗</a>
              ))}
              {f.token && <a href={explorerAddr(f.token)} target="_blank" rel="noreferrer">Launched Flap token (ends 0x7777): {f.token} ↗</a>}
              {f.pool && <a href={explorerAddr(f.pool)} target="_blank" rel="noreferrer">Flap V2 pool: {f.pool} ↗</a>}
            </div>
            {!f.settleTx && <p className="small dim" style={{ marginTop: 8 }}>Flagship settlement evidence is synced here after the live round closes.</p>}
          </div>
        </div>

        <div className="grid two" style={{ marginTop: 18 }}>
          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 10 }}>Settlement result</div>
            {f.launched ? (
              <dl className="kv">
                <dt>Status</dt><dd><span className="badge"><span className="dot" />Launched on real Flap Portal</span></dd>
                <dt>Clearing price</dt><dd><strong className="gold">{Number(f.clearingPriceUnits)} test USD per 100,000-token lot</strong> (0.006 test USD/token)</dd>
                <dt>Public clear values</dt><dd className="mono">{JSON.stringify(f.publicClearValues)}</dd>
                <dt>poolQuote</dt><dd>{Number(f.poolQuote) / 1e18} test USD</dd>
                <dt>poolToken</dt><dd>{Number(f.poolToken) / 1e18} PSEAL</dd>
                <dt>Opening ratio</dt><dd>poolQuote / poolToken = clearing price / 100,000 (before taxes/fees)</dd>
                <dt>Winners</dt><dd>5 wallets × 100,000 PSEAL + 400 test USD refund each</dd>
                <dt>Losers</dt><dd>5 wallets × 1,000 test USD full ticket refund</dd>
              </dl>
            ) : (
              <p className="small muted">
                Flagship round is still open or awaiting settlement; this section syncs from the receipt after settlement.
              </p>
            )}
            <div className="hr" />
            <p className="small muted">
              <strong>KMS verification:</strong> <code>revealHandles()</code> returns six <code>bytes32</code> handles in fixed order
              [5th price, index 1..5]. <code>settle()</code> calls <code>FHE.checkSignatures</code> against those stored handles only,
              validates range and distinct indices, then launches. Invalid proofs revert; invalid clear values fail closed to refunds.
            </p>
          </div>

          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 10 }}>Reproduce it</div>
            <p className="small muted">From the repo root:</p>
            <pre className="formula" style={{ whiteSpace: "pre-wrap" }}>{`cd contracts && forge test
cd ../scripts && node keeper.mjs   # label=flagship
node claim.mjs                     # claims for all bidders
node evidence.mjs                  # read-only chain snapshot`}</pre>
            <p className="small muted" style={{ marginTop: 12 }}>
              Read-only tests cover top-5 encrypted insertion against a plaintext differential model, ties, invalid bids,
              reserve failure, Portal revert catch and refunds, native BNB quote, claims, emergency refunds, and guardian-only upgrade.
            </p>
            <div className="tx-list" style={{ marginTop: 10 }}>
              <a href="https://github.com/rahaman786mys/pentaseal-flap" target="_blank" rel="noreferrer">Codebase ↗</a>
              <a href="https://github.com/rahaman786mys/pentaseal-flap/tree/main/docs" target="_blank" rel="noreferrer">Docs (privacy, architecture, testing, readiness) ↗</a>
            </div>
          </div>
        </div>

        <div className="panel" style={{ marginTop: 18 }}>
          <div className="eyebrow" style={{ marginBottom: 10 }}>Privacy boundary — exact</div>
          <div className="tableWrap">
            <table>
              <thead><tr><th>Data</th><th>During bidding</th><th>After settlement</th><th>Who can decrypt</th></tr></thead>
              <tbody>
                <tr><td><strong>Bid price per lot</strong></td><td>FHE ciphertext handle</td><td>Never revealed (unless it serves as the one public clearing-price value)</td><td>No one (Zama FHE threshold for computation only)</td></tr>
                <tr><td><strong>Top-5 order &amp; slot values</strong></td><td>Handles only</td><td>Only 5th price + 5 winner indices decrypted</td><td>Public via KMS proof</td></tr>
                <tr><td><strong>Ticket</strong></td><td>Public fixed amount (1,000 test USD)</td><td>Public</td><td>Everyone</td></tr>
                <tr><td><strong>Bidder address, timing, count</strong></td><td>Public</td><td>Public — not anonymity</td><td>Everyone</td></tr>
                <tr><td><strong>Clearing price P</strong></td><td>Does not exist</td><td>Public (600 test USD/lot in flagship)</td><td>Everyone</td></tr>
                <tr><td><strong>Winners + 100k allocations</strong></td><td>—</td><td>Public at settle/claim</td><td>Everyone</td></tr>
                <tr><td><strong>Losing bids &amp; winners&apos; max bids above P</strong></td><td>Encrypted</td><td>Never decrypted</td><td>No one</td></tr>
                <tr><td><strong>Token balances / trades / claims</strong></td><td>—</td><td>Public ERC-20 + DEX data</td><td>Everyone</td></tr>
              </tbody>
            </table>
          </div>
          <p className="small dim" style={{ marginTop: 12 }}>
            Not a mixer; not anonymous; not Sybil-resistant (one actor may control several winning wallets). Zama threshold KMS and
            FHEVM coprocessor are trust points for encrypted computation and public decryption. Testnet only; official test USD has
            no value; no audit; no legal/tax advice. Trading taxes/fees apply after launch. Mainnet is blocked until Zama is live on
            BNB Chain and Flap audits and enables the factory.
          </p>
        </div>

        <div className="btn-row" style={{ marginTop: 20 }}>
          <Link className="btn" href="/bid/">Open bid console</Link>
          <Link className="btn ghost" href="/launch/">Create a round</Link>
        </div>
      </div>
    </section>
  );
}
