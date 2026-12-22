"""Generate PENTASEAL-EVIDENCE.pdf (A4) from deployments/97.json + evidence JSON."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(r"C:\Users\rhmna\pentaseal-flap")
dep = json.loads((ROOT / "deployments/97.json").read_text(encoding="utf-8"))
ev = json.loads((ROOT / "deployments/evidence-flagship.json").read_text(encoding="utf-8"))
r = dep["rounds"]["flagship"]
st = ev["state"]
tok = ev["token"]; pool = ev["pool"]

def short(h): return h[:10] + "…" + h[-6:]
bids = "".join(
    f"<tr><td>{b['key']}</td><td class='mono'>{b['address']}</td><td class='mono'>{short(b['txHash'])}</td><td class='r'>{b['block']}</td></tr>"
    for b in r["bids"]
)
claims = "".join(
    f"<tr><td>{c['key']}</td><td class='mono'>{c['address']}</td><td class='mono'>{short(c['txHash'])}</td><td class='r'>{c['block']}</td></tr>"
    for c in r["claims"]
)

HTML = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@page {{ size: A4; margin: 13mm 12mm 13mm 12mm; }}
* {{ box-sizing: border-box; }}
body {{ font-family: 'Segoe UI', Arial, sans-serif; color: #14201f; font-size: 8.6pt; line-height: 1.38; margin:0; }}
h1 {{ font-family: Georgia, serif; font-size: 23pt; margin: 0 0 2mm; color:#0b1b1a; font-weight: 500; }}
h2 {{ font-family: Georgia, serif; font-size: 13pt; margin: 5mm 0 1.6mm; color:#0b1b1a; border-bottom: 0.5pt solid #c9a668; padding-bottom: 1mm; font-weight:500; }}
h3 {{ font-size: 9pt; margin: 3mm 0 1mm; text-transform: uppercase; letter-spacing: .08em; color:#8a6a35; }}
p {{ margin: 0 0 2mm; }}
.muted {{ color:#5f6f6c; }}
.small {{ font-size: 7.4pt; }}
.mono {{ font-family: Consolas, monospace; font-size: 7.1pt; word-break: break-all; }}
table {{ width:100%; border-collapse: collapse; margin: 1.5mm 0 2.5mm; font-size: 7.8pt; }}
th {{ text-align:left; background:#eef3f1; color:#213d39; padding: 1.3mm 1.6mm; border-bottom: 0.6pt solid #9fb5b0; font-size: 7pt; text-transform: uppercase; letter-spacing: .05em; }}
td {{ padding: 1.2mm 1.6mm; border-bottom: 0.4pt solid #dce5e2; vertical-align: top; }}
.r {{ text-align: right; }}
.hero {{ background:#0b1b1a; color:#f3ead9; padding: 9mm 9mm 7mm; border-radius: 3mm; margin-bottom: 5mm; }}
.hero .k {{ color:#d9b46f; font-size: 7.4pt; letter-spacing: .2em; text-transform: uppercase; }}
.hero h1 {{ color:#f3ead9; margin-top: 2mm; }}
.hero p {{ color:#b9cfc9; margin-bottom:0; }}
.rows {{ display:flex; gap: 4mm; }}
.box {{ border: 0.5pt solid #cfdcd8; border-radius: 2mm; padding: 3mm 3.5mm; flex:1; background:#fafcfb; }}
.box .k {{ color:#8a6a35; font-size: 6.8pt; letter-spacing: .12em; text-transform: uppercase; margin-bottom: 1mm; }}
.box .v {{ font-family: Georgia, serif; font-size: 13pt; color:#0b1b1a; }}
.note {{ background:#f7f1e6; border-left: 1.2mm solid #c9a668; padding: 2.2mm 3mm; margin: 2mm 0 3mm; font-size: 7.8pt; }}
.warn {{ background:#fbefed; border-left-color:#cf6f5f; }}
.pb {{ page-break-before: always; }}
.ok {{ color:#1e6f5c; font-weight:600; }}
.pill {{ display:inline-block; border:0.5pt solid #b9a074; border-radius: 6pt; padding: 0.4mm 1.8mm; font-size: 6.9pt; color:#76571f; margin-right:1mm; }}
.footer {{ position: fixed; bottom: -7mm; left:0; right:0; color:#7f918d; font-size: 6.6pt; text-align:center; }}
</style></head><body>
<div class="hero">
  <div class="k">Flap Pool Launch · Zama FHEVM · BNB Smart Chain Testnet (chain 97)</div>
  <h1>PENTASEAL — Five sealed lots. One fair price.</h1>
  <p>Sealed-bid allocation Launcher for Flap Pool Launch. Evidence &amp; disclosure sheet · 22 December 2026 · testnet prototype only · official test USD · no real value · not audited.</p>
</div>

<div class="rows" style="margin-bottom:4mm">
  <div class="box"><div class="k">Flagship Launcher (via Portal)</div><div class="v">0x072593DF…aad48</div><div class="small muted">created by real Portal.newLauncher</div></div>
  <div class="box"><div class="k">Launched token (0x7777)</div><div class="v">PSEAL</div><div class="small muted mono">0xA85Ff926…437777</div></div>
  <div class="box"><div class="k">Flap V2 pool</div><div class="v">3,000 / 500,000</div><div class="small muted">test USD / PSEAL · LP burned</div></div>
</div>

<h2>1. What was verified live (all receipts status 1)</h2>
<table>
<tr><th>Step</th><th>Transaction</th><th>Block</th><th class="r">Gas</th></tr>
<tr><td><b>Portal.newLauncher</b> → factory deploys beacon proxy; Launcher locks its own salt</td><td class="mono">0x1a792a44…c59e</td><td>149910809</td><td class="r">1,011,319</td></tr>
<tr><td>10 FHE-encrypted bids from 10 wallets (one per wallet)</td><td class="small">10 txs — table below</td><td>149910890–149911182</td><td class="r">≈1.32M each</td></tr>
<tr><td><b>requestReveal</b> — exactly 6 stored handles made publicly decryptable</td><td class="mono">0xd4d59135…d86d</td><td>149914160</td><td class="r">425,300</td></tr>
<tr><td><b>settle</b> — KMS proof verified on-chain + real Portal.launchTaxTokenV2 in same tx</td><td class="mono">0x03ed7006…a622</td><td>149914173</td><td class="r">5,271,804</td></tr>
<tr><td>10 claims — 5 winners (100k PSEAL + 400 test USD), 5 losers (1,000 test USD refund)</td><td class="small">10 txs — table below</td><td>149914195–149914277</td><td class="r">97k–239k</td></tr>
</table>
<p class="mono muted">Handles: 0x61437f40…610500 · 0x837d7954…610500 · 0x2fd7d4b2…610500 · 0xcd08e748…610500 · 0xb3698434…610500 · 0x607d7425…610500</p>
<div class="note"><b>KMS public values:</b> <span class="mono">[600, 1, 2, 3, 4, 5]</span> — clearing price <b>600 test USD per 100,000-token lot</b> and five winning bid indices. Losing bid values are never decrypted. Their values are not published here or in the repository.</div>

<h3>Flap launch result</h3>
<table>
<tr><th>Item</th><th>Value</th></tr>
<tr><td>Token</td><td><span class="mono">0xA85Ff926c152383C344e5eD0Cf6b961da4437777</span> · Pentaseal / PSEAL · 18 decimals · 1,000,000 supply · ends 0x7777</td></tr>
<tr><td>Pool (PancakeSwap V2 pair)</td><td><span class="mono">0x5a1e6C19484Ca059e561400558897Fa69cddA1e4</span> · token0 test USD, token1 PSEAL</td></tr>
<tr><td>Reserves</td><td><b>3,000 test USD</b> / <b>500,000 PSEAL</b> · opening reserve ratio 0.006 test USD per PSEAL = 600 / 100,000</td></tr>
<tr><td>LP burned</td><td>LP total 38,729,833,462,074,168,851,792 · dead 38,729,833,462,074,168,850,792 · zero 1,000 → <b>100% burned</b></td></tr>
<tr><td>Fee slots / taxes</td><td>10% deflation · 15% LP · 75% dividends in quote · 3% buy / 5% sell · 30d · anti-farmer 1d · creator extension present</td></tr>
<tr><td>Launcher balances after claims</td><td>quote 0 · tokens 0 (exact conservation; 10,000 in = 3,000 poolQuote + 2,000 winner refunds + 5,000 loser refunds)</td></tr>
</table>

<div class="pb"></div>
<h2>2. Flagship lifecycle</h2>
<h3>Encrypted bids — on-chain data is only opaque handles</h3>
<table><tr><th>Bidder</th><th>Address</th><th>Bid tx</th><th class="r">Block</th></tr>{bids}</table>
<h3>Claims — one claim() for all</h3>
<table><tr><th>Bidder</th><th>Address</th><th>Claim tx</th><th class="r">Block</th></tr>{claims}</table>

<h2>3. Deployment &amp; source verification</h2>
<table>
<tr><th>Contract</th><th>Address</th><th>Sourcify</th></tr>
<tr><td>PentasealLauncher implementation</td><td class="mono">0xb309c7bd95c9fe4afea4a1be403d0fa38956d6ed</td><td>match (creation + runtime) · 2026-12-22T06:48:09Z</td></tr>
<tr><td>PentasealFactory (lf-v1)</td><td class="mono">0x7cc935c71a54a77ad25352a9d57f2b6b9a869465</td><td>match (creation + runtime) · 2026-12-22T06:48:40Z</td></tr>
<tr><td>Beacon (solady UpgradeableBeacon, owner = factory)</td><td class="mono">0xe1bF4B6Eef227D7cc30BC651d74d383e98255D04</td><td>guardian-only upgrade via factory</td></tr>
<tr><td>Official Flap Pool Launch Portal</td><td class="mono">0x000042108465206185A077Edc3F3fd2b49060000</td><td>v1.3.0 at snapshot</td></tr>
<tr><td>Official test USD quote</td><td class="mono">0x190C989D5665a0e404B444b53CAE9AbCfb600157</td><td>18 decimals, quotePriceUsd $1, free mint</td></tr>
</table>
<p class="small muted">Sourcify = deployed bytecode matches published source/settings. It is not an audit, not a KMS proof, and not a guarantee of security.</p>

<h2>4. Live failure-path evidence (kept under rounds.failed-gas-test)</h2>
<p>First live round verified the same KMS decode [600,1,2,3,4,5], but Portal.launchTaxTokenV2 reverted inside try/catch from an under-estimated gas limit (wallet estimate simulated the caught revert path; 5.35M limit). The round settled as failed and <b>all 10 tickets were refunded live via claim()</b> (launcher 0xBbf400819174E856b5fFD944f3E21d329D10B9B6, settle 0xf3e42a88…fc23). Fix: catch reverts <code>LaunchOutOfGas</code> when gasleft() &lt; 400k so estimation raises the gas limit; keeper/UI pass explicit 15M gas. The re-run above succeeded.</p>

<h2>5. Tests</h2>
<p><b>14 Foundry tests pass</b> (<code>forge test</code>): creation/schema/description; full ERC-20 lifecycle (7 bids); below-reserve failure; 4 valid bids failure; Portal revert catch + allowance reset + refunds; invalid bid &gt; ticket sanitized to zero; access/phase guards; invalid KMS proof reverts; emergency refund after 3 days; native BNB quote full lifecycle; guardian-only beacon upgrade; 128-run differential fuzz of encrypted top-5 vs plaintext model; 12-bidder load lifecycle. App: strict TypeScript, 3 Vitest tests, static Next.js export, Playwright checks 200 across routes with zero console errors and no horizontal overflow at 390/768/1440 px.</p>

<h2>6. Privacy boundary (exact)</h2>
<table>
<tr><th>Data</th><th>During bidding</th><th>After settlement</th></tr>
<tr><td><b>Bid price per lot</b></td><td>FHE ciphertext handle</td><td><b>Never revealed</b> unless that value is P as a number (not linked to wallet)</td></tr>
<tr><td><b>Top-5 ranking</b></td><td>Encrypted handles</td><td>Only 5th price + 5 winner indices, via KMS proof</td></tr>
<tr><td><b>Ticket</b></td><td>Public fixed 1,000 test USD</td><td>Public; leaks no size</td></tr>
<tr><td><b>Addresses, timing, count</b></td><td>Public</td><td>Public — not anonymity</td></tr>
<tr><td><b>Clearing price P / winners</b></td><td>Does not exist</td><td>Public at settle/claim</td></tr>
<tr><td><b>Losing bids / winner max bids</b></td><td>Encrypted</td><td><b>Never decrypted</b></td></tr>
</table>

<div class="note warn"><b>Honest limits:</b> testnet prototype only; official test USD has no value; not audited; not legal/investment advice. Not anonymity, not a mixer, not Sybil-resistant (one actor may control several wallets). Zama KMS/coprocessor/relayer and input verifier trust applies. Native BNB quote is unit-tested, not live; post-launch trading/taxes/fee distribution were not exercised. Mainnet requires Zama on BNB Chain + Flap audit/enablement + independent audit + legal review. No owner, no pause, no withdraw; factory beacon upgrade is guardian-only (Flap testnet guardian in live deployment; no upgrade performed).</div>

<h2>7. Links</h2>
<p class="small">Live app: https://rahaman786mys.github.io/pentaseal-flap/ · HackQuest: https://www.hackquest.io/projects/Pentaseal · Code: https://github.com/rahaman786mys/pentaseal-flap · Evidence: https://github.com/rahaman786mys/pentaseal-flap/blob/main/docs/EVIDENCE.md · Video: https://youtu.be/zmJiNVomBlk · X thread: https://x.com/envel_xyz/status/2135277598733447502</p>
<p class="footer" style="display:none">PENTASEAL evidence sheet · BSC testnet 97 · 2026-12-22 · TESTNET PROTOTYPE · TEST USD ONLY · NO REAL VALUE · NOT AUDITED</p>
</body></html>"""

out_html = ROOT / "docs" / "_evidence.html"
out_html.write_text(HTML, encoding="utf-8")
pdf_path = ROOT / "docs" / "PENTASEAL-EVIDENCE.pdf"
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    pg = b.new_page()
    pg.goto(out_html.as_uri(), wait_until="load")
    pg.pdf(path=str(pdf_path), format="A4", print_background=True, margin={"top":"12mm","bottom":"14mm","left":"11mm","right":"11mm"})
    b.close()
print("PDF", pdf_path, pdf_path.stat().st_size)
