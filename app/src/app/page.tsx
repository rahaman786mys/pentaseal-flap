import Link from "next/link";
import { FlagshipLive } from "@/components/FlagshipLive";
import { FLAGSHIP, PORTAL, FACTORY, TEST_USD, explorerTx, explorerAddr } from "@/lib/config";
import { shortAddr } from "@/lib/format";

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <div className="eyebrow">Flap Pool Launch · Zama FHEVM · BSC Testnet</div>
            <h1>Five sealed lots.<br /><em>One fair price.</em></h1>
            <p className="hero-lede">
              Pentaseal is a sealed-bid allocation Launcher for Flap. Bidders post the same fixed ticket and submit one
              FHE-encrypted price. The contract ranks the top five <em>inside ciphertext</em>; only the fifth-highest bid and the
              five winners are revealed. The pool opens at the clearing price through Flap Portal — and losing bids stay sealed forever.
            </p>
            <div className="btn-row hero-actions">
              <a className="btn" href="#live">View live round</a>
              <Link className="btn ghost" href="/bid/">Seal a bid</Link>
              <Link className="btn ghost" href="/proof/">Inspect the proof</Link>
            </div>
            <div className="hero-note">
              <span className="chip"><b>Real</b> Flap Portal launch</span>
              <span className="chip"><b>FHE</b> top-5 in ciphertext</span>
              <span className="chip"><b>No</b> reveal phase</span>
              <span className="chip"><b>50/50</b> pool / auction supply</span>
            </div>
          </div>
          <div className="panel tight" style={{ background: "rgba(6,16,19,.45)" }}>
            <div className="lot-art" aria-hidden="true">
              <div className="lot" /><div className="lot" /><div className="lot" /><div className="lot" /><div className="lot" />
            </div>
            <div className="center">
              <div className="eyebrow" style={{ marginBottom: 8 }}>Clearing price alignment</div>
              <div className="formula" style={{ display: "inline-block", textAlign: "left" }}>
                poolQuote = 5 × P<br />
                poolToken = 5 × 100,000<br />
                poolQuote / poolToken = P / 100,000
              </div>
              <p className="small muted" style={{ marginTop: 12 }}>
                Winners pay <strong className="gold">P</strong> each; their five payments seed the Flap V2 pool. The DEX opens at the
                auction clearing price (before trading taxes/fees).
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="live" className="section" style={{ paddingTop: 16 }}>
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="eyebrow">Live on BNB Smart Chain testnet</div>
              <h2>The flagship sealed round</h2>
            </div>
            <p>Read live from chain 97. Ten scripted wallets sealed FHE-encrypted bids; the clearing price and five winning indices were verified with a Zama KMS proof inside the settlement transaction.</p>
          </div>
          <FlagshipLive />
          <p className="small dim" style={{ marginTop: 12 }}>
            Testnet prototype with official free-mintable test USD; no real value. The on-chain launch is real Flap Pool Launch
            Portal state: token created with a <code>0x7777</code> vanity address, V2 pool seeded, LP burned.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="eyebrow">How it works</div>
              <h2>Sealed in. Five winners. One price out.</h2>
            </div>
            <p>Every step is on-chain and permissionless. No owner, no admin pause, no withdraw, no reveal transaction for the book.</p>
          </div>
          <div className="flow">
            <div className="step">
              <h4>Seal a bid</h4>
              <p>Approve the fixed <strong>1,000 test USD</strong> ticket (identical for everyone). Encrypt your price per lot with Zama FHEVM in the browser and submit it with a proof. One bid per wallet; bids 1–1,000.</p>
            </div>
            <div className="step">
              <h4>FHE ranks top 5</h4>
              <p>The Launcher inserts each encrypted bid into encrypted price/index slots. No one — not the creator, not validators — can see the running demand while bidding is open.</p>
            </div>
            <div className="step">
              <h4>Only 6 values decrypt</h4>
              <p>After close, anyone requests reveal. Only the 5th-highest bid and the 5 winner indices become publicly decryptable. A KMS signature proof is verified on-chain; all other bids stay sealed.</p>
            </div>
            <div className="step">
              <h4>Flap launches at P</h4>
              <p>In the same settlement transaction, the Launcher calls <code>launchTaxTokenV2</code> with <code>poolQuote = 5P</code> and <code>poolToken = 500,000</code>. Winners claim 100,000 tokens + refund; losers get their full ticket back.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 8 }}>
        <div className="wrap grid two">
          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 10 }}>Why FHE, not commit-reveal</div>
            <h3>A sealed bid should stay sealed.</h3>
            <p className="muted" style={{ marginTop: 10 }}>
              Commit–reveal auctions hide bids only until reveal — then publish the entire order book, losers included, and add
              non-reveal slashing and last-revealer games. A trusted auctioneer sees everything. Pentaseal uses FHE so the contract
              computes the top five on ciphertext and decrypts only the minimum needed to settle and launch.
            </p>
            <div className="hr" />
            <ul className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
              <li>No public order book, ever; losing bid values are never decrypted.</li>
              <li>Uniform ticket hides size; no deposit-size signal.</li>
              <li>Uniform price: the 5th-highest bid sets what all five winners pay.</li>
              <li>Fixed lots: no quantity side channel and one lot per winning wallet.</li>
              <li>Pool opens at the clearing price: no auction-to-pool arbitrage gap.</li>
            </ul>
          </div>
          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 10 }}>Privacy boundary</div>
            <h3>What is public and what is not</h3>
            <div className="tableWrap" style={{ marginTop: 14 }}>
              <table>
                <thead><tr><th>Data</th><th>During bidding</th><th>After settlement</th></tr></thead>
                <tbody>
                  <tr><td><strong>Bid price per lot</strong></td><td>FHE ciphertext handle</td><td><strong>Never revealed</strong> unless it is P as a value; not linked to wallet</td></tr>
                  <tr><td><strong>Top-5 ranking</strong></td><td>Encrypted handles</td><td>Only 5 winner indices public</td></tr>
                  <tr><td><strong>Ticket</strong></td><td>Public fixed amount</td><td>Public; leaks no size</td></tr>
                  <tr><td><strong>Addresses, timing, count</strong></td><td>Public</td><td>Public — not anonymous</td></tr>
                  <tr><td><strong>Clearing price P</strong></td><td>Does not exist yet</td><td>Public via KMS proof</td></tr>
                  <tr><td><strong>Winners + allocations</strong></td><td>—</td><td>Public at settle/claim</td></tr>
                  <tr><td><strong>Losing bids</strong></td><td>Encrypted</td><td><strong>Never decrypted</strong></td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 8 }}>
        <div className="wrap grid three">
          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 8 }}>Flap integration</div>
            <p className="small muted">
              <code>PentasealFactory</code> implements Flap&apos;s <code>lf-v1</code> LauncherFactory surface. Each round is a recorded
              Launcher created through <code>Portal.newLauncher</code>, locks its vanity <code>0x7777</code> salt itself, emits the
              canonical description JSON, and calls real <code>launchTaxTokenV2</code> with the creator extension and <code>Distribution(EXPLICIT)</code>.
            </p>
            <div className="tx-list" style={{ marginTop: 12 }}>
              <a href={explorerAddr(PORTAL)} target="_blank" rel="noreferrer">Pool Launch Portal {shortAddr(PORTAL)} ↗</a>
              <a href={explorerAddr(FACTORY)} target="_blank" rel="noreferrer">PentasealFactory {shortAddr(FACTORY)} ↗</a>
              <a href={explorerAddr(TEST_USD)} target="_blank" rel="noreferrer">Official test USD quote {shortAddr(TEST_USD)} ↗</a>
            </div>
          </div>
          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: 8 }}>Working prototype</div>
            <p className="small muted">
              Live on BSC testnet: real Portal launcher creation, 10 real FHE-encrypted bids from independent burner wallets,
              KMS-proof public decryption, real launch, claims and refunds. Source verified on Sourcify; Foundry unit/fuzz
              suite and a live HCU measurement back every claim.
            </p>
            <div className="tx-list" style={{ marginTop: 12 }}>
              {FLAGSHIP.createdTx && <a href={explorerTx(FLAGSHIP.createdTx)} target="_blank" rel="noreferrer">newLauncher tx {shortAddr(FLAGSHIP.createdTx, 5)} ↗</a>}
              {FLAGSHIP.settleTx && <a href={explorerTx(FLAGSHIP.settleTx)} target="_blank" rel="noreferrer">settle + launch tx {shortAddr(FLAGSHIP.settleTx, 5)} ↗</a>}
              <Link href="/proof/">Full evidence & docs →</Link>
            </div>
          </div>
          <div className="panel" style={{ borderColor: "rgba(224,138,122,.32)" }}>
            <div className="eyebrow" style={{ marginBottom: 8, color: "var(--rose)" }}>Honest limits</div>
            <p className="small muted">
              Testnet prototype; official test USD only; no real value; not audited; not legal or investment advice. Not anonymity
              or a mixer: wallet addresses, timing, tickets, the clearing price and winners are public, and one actor can use
              multiple wallets. Zama threshold KMS/coprocessor trust applies. Mainnet needs Zama on BNB Chain plus Flap audit and
              factory enablement. No private post-launch trading or vault.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
