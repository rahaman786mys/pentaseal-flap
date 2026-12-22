"""Build the Pentaseal demo video (1080p, narration + caption per scene) from real app screenshots and live evidence."""
import asyncio, base64, html, json, os, subprocess, sys
from pathlib import Path
import edge_tts
from playwright.sync_api import sync_playwright

ROOT = Path(r"C:\Users\rhmna\pentaseal-flap")
ASSETS = ROOT / "submission-assets"
VID = ROOT / "video"
SLIDES = VID / "slides"; AUDIO = VID / "audio"; SEGS = VID / "segments"
for d in (SLIDES, AUDIO, SEGS):
    d.mkdir(parents=True, exist_ok=True)

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+14%"

def data_uri(name):
    p = ASSETS / name
    return "data:image/png;base64," + base64.b64encode(p.read_bytes()).decode()

SEGMENTS = [
    {
        "id": "01", "tag": "01 / THE PROBLEM", "title": "Token launches leak intent.",
        "caption": "Public bids leak intent; commit–reveal publishes the whole book.",
        "vo": "Token launches leak intent. Public bids show bots what you will pay before the auction closes. Commit reveal publishes the whole order book afterwards, losers included. And a trusted auctioneer sees everything. What if the contract could rank bids without ever opening them?",
    },
    {
        "id": "02", "tag": "02 / MEET PENTASEAL", "title": "Five sealed lots. One fair price.",
        "caption": "1,000,000 supply · 50% Flap pool · 5 lots × 100,000 · fixed ticket.",
        "vo": "Meet Pentaseal: a Flap Pool Launch Launcher for sealed-bid allocation launches, powered by Zama FHE. Supply is one million tokens: half seeds the Flap pool, half is five lots of one hundred thousand. Every wallet posts the same fixed ticket and encrypts one price per lot. The contract keeps the top five in ciphertext. Only the fifth-highest bid becomes the clearing price. The five winners pay that one price, and their payments become the pool quote, so the Flap pool opens at the clearing price.",
    },
    {
        "id": "03", "tag": "03 / LIVE CREATION", "title": "Real Flap Portal. Real Launcher.",
        "caption": "Portal.newLauncher → beacon proxy Launcher → salt locked by the Launcher.",
        "vo": "Here is the live app on BNB Smart Chain testnet. The round was created through the real Flap Pool Launch Portal. Portal dot newLauncher deployed a beacon proxy Launcher, which locked its own zero-x-seven-seven-seven-seven vanity salt and emitted the canonical description JSON. No mock portal. No fork-only demo.",
    },
    {
        "id": "04", "tag": "04 / SEALED BIDS", "title": "Ten encrypted bids. Zero prices on-chain.",
        "caption": "One wallet · one lot · one FHE input proof · only ciphertext handles stored.",
        "vo": "Ten independent wallets then sealed bids. Each bid was encrypted in the browser with Zama FHE and submitted with an input proof. On-chain there are only ciphertext handles and a bid count. No prices, no quantities, no order book. One wallet, one lot, one sealed price.",
    },
    {
        "id": "05", "tag": "05 / SETTLE + FLAP LAUNCH", "title": "Six values decrypt. Flap launches.",
        "caption": "KMS proof verifies on-chain → clearing price 600 → pool 3,000 test USD / 500,000 PSEAL.",
        "vo": "After close, anyone requests reveal. Exactly six handles become publicly decryptable: the fifth slot price and five leader indices. A keeper fetches the KMS signatures and calls settle, where checkSignatures verifies the proof against stored handles. The values decode to six hundred test USD and indices one through five. In the same transaction, the Launcher calls Flap's launchTaxTokenV2. Flap creates the token at a 0x7777 address, seeds the PancakeSwap V2 pool with three thousand test USD against five hundred thousand PSEAL, burns the LP, and sends the half to the Launcher.",
    },
    {
        "id": "06", "tag": "06 / CLAIMS", "title": "Winners claim. Losers refunded. Exact.",
        "caption": "10 tickets in = 3,000 poolQuote + 2,000 winner refunds + 5,000 loser refunds.",
        "vo": "Then claims. Five winners receive one hundred thousand PSEAL and a four hundred test USD refund each. Five losers receive their full one thousand test USD ticket back. Every receipt succeeded. The Launcher ends with zero tokens and zero quote. Conservation is exact.",
    },
    {
        "id": "07", "tag": "07 / PRIVACY + FLAP INTEGRATION", "title": "What stays sealed. And why it is real Flap.",
        "caption": "Not anonymity · not Sybil resistance · not a mixer · KMS/coprocessor trust applies.",
        "vo": "What stays private? Every bid value, the top-five order during bidding, and losing bids forever. What becomes public? Addresses, timing, the uniform ticket, the clearing price, and the five winners after settlement. Not anonymity, and not Sybil resistance. On the Flap side: lf-v1 factory, canonical Launcher JSON, creator extension, explicit distribution callback, real fee slots, and Sourcify verification.",
    },
    {
        "id": "08", "tag": "08 / HONEST LIMITS + CTA", "title": "Testnet prototype. No real value.",
        "caption": "Not audited · official test USD only · mainnet needs Zama mainnet + Flap audit/enable.",
        "vo": "Pentaseal is a testnet prototype with free test USD, no real value, and no audit. Native BNB is unit-tested, not live. Mainnet waits on Zama on BNB Chain and Flap audit and enablement. Code, docs, evidence and the live app are linked below. Five sealed lots. One fair price.",
    },
]

CSS = """
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;background:#061013;overflow:hidden;color:#f3ead9;font-family:'Segoe UI',Arial,sans-serif}
.stage{position:relative;width:1920px;height:1080px;background:radial-gradient(1300px 760px at 82% 5%,#18433f 0%,#0a191c 50%,#061013 100%);overflow:hidden}
.grain{position:absolute;inset:0;opacity:.05;background-image:repeating-linear-gradient(0deg,#fff 0 1px,transparent 1px 4px);pointer-events:none}
.frame{position:absolute;inset:34px;border:1px solid rgba(217,180,111,.28);border-radius:22px;pointer-events:none}
.topbar{position:absolute;left:92px;right:92px;top:66px;display:flex;justify-content:space-between;align-items:center;z-index:3}
.brand{display:flex;align-items:center;gap:14px;font-family:Georgia,'Times New Roman',serif;letter-spacing:.12em;font-size:30px}
.mark{width:48px;height:48px;border:1.5px solid #d9b46f;border-radius:12px;display:grid;place-items:center;color:#d9b46f;font-size:30px}
.brand span.g{color:#d9b46f}
.topright{font-size:16px;letter-spacing:.24em;text-transform:uppercase;color:#8fa9a4}
.content{position:absolute;left:96px;right:96px;top:150px;bottom:136px;display:flex;flex-direction:column;z-index:2}
.tag{font-size:19px;letter-spacing:.34em;text-transform:uppercase;color:#d9b46f;font-weight:700;margin-bottom:22px}
h1{font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:86px;line-height:1.02;letter-spacing:-.015em;margin-bottom:38px;max-width:1600px}
h1 em{font-style:normal;color:#d9b46f}
.cols{display:flex;gap:64px;flex:1;min-height:0}
.col{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center}
.col.wide{flex:1.15}
.caption{position:absolute;left:0;right:0;bottom:0;height:108px;display:flex;align-items:center;padding:0 96px;background:linear-gradient(0deg,rgba(3,8,10,.96),rgba(3,8,10,.72));border-top:1px solid rgba(217,180,111,.22);font-size:27px;color:#e9ddc6;z-index:4}
.caption:before{content:"";width:42px;height:2px;background:#d9b46f;margin-right:22px;flex:none}
.foot{display:none}
.card{background:rgba(9,22,25,.78);border:1px solid rgba(217,180,111,.22);border-radius:22px;padding:28px 30px}
.card h3{font-family:Georgia,serif;font-weight:500;font-size:31px;margin-bottom:10px}
.card p{font-size:24px;line-height:1.45;color:#b4c9c4}
.card .k{font-size:16px;letter-spacing:.22em;text-transform:uppercase;color:#d9b46f;margin-bottom:12px;font-weight:700}
.stack{display:flex;flex-direction:column;gap:18px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:22px}
.grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:22px}
.big{font-family:Georgia,serif;font-size:64px;color:#f3ead9;line-height:1.05}
.gold{color:#d9b46f}.teal{color:#73d7c8}.muted{color:#9fb5b0}.small{font-size:21px;line-height:1.52;color:#a9bfba}
.mono{font-family:Consolas,'SFMono-Regular',monospace;font-size:20px;overflow-wrap:anywhere}
.shot{border:1px solid rgba(217,180,111,.3);border-radius:18px;box-shadow:0 26px 70px rgba(0,0,0,.45);max-width:100%;max-height:660px;object-fit:contain;object-position:top center;background:#081316}
.shotwrap{display:flex;align-items:center;justify-content:center;flex:1;min-height:0}
.pill{display:inline-flex;align-items:center;gap:9px;padding:9px 16px;border:1px solid rgba(115,215,200,.35);border-radius:999px;color:#73d7c8;font-size:19px;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}
.pill.gold{border-color:rgba(217,180,111,.4);color:#f0d59f}
.pill.red{border-color:rgba(224,138,122,.45);color:#f0b4a7}
.pips{display:flex;gap:14px;align-items:flex-end;justify-content:center;margin:14px 0 22px}
.pip{width:56px;height:150px;border:1.5px solid #d9b46f;border-radius:28px 28px 10px 10px;background:linear-gradient(180deg,rgba(217,180,111,.34),rgba(217,180,111,.05));position:relative;box-shadow:0 0 40px rgba(217,180,111,.12)}
.pip:nth-child(2){height:186px}.pip:nth-child(3){height:222px}.pip:nth-child(4){height:186px}.pip:nth-child(5){height:150px}
.pip:after{content:"";position:absolute;left:50%;top:48%;width:16px;height:16px;border:1.5px solid #f3ead9;border-radius:50%;transform:translateX(-50%);background:rgba(6,16,19,.7)}
.step{display:flex;gap:20px;align-items:flex-start}
.num{font-family:Georgia,serif;font-size:34px;color:#d9b46f;min-width:52px}
.step h4{font-size:29px;font-family:Georgia,serif;font-weight:500;margin-bottom:5px}
.step p{font-size:22px;color:#a9bfba;line-height:1.42}
.formula{font-family:Consolas,monospace;font-size:27px;line-height:1.65;color:#f0d59f;background:rgba(4,12,14,.72);border:1px solid rgba(217,180,111,.28);border-radius:16px;padding:26px 28px}
table{border-collapse:collapse;width:100%;font-size:22px}
th{text-align:left;font-size:15px;letter-spacing:.16em;text-transform:uppercase;color:#d9b46f;padding:12px 14px;border-bottom:1px solid rgba(217,180,111,.28);white-space:nowrap}
td{padding:13px 14px;border-bottom:1px solid rgba(217,180,111,.12);color:#b4c9c4;vertical-align:top}
td strong{color:#f3ead9;font-weight:600}
.list{display:flex;flex-direction:column;gap:14px}
.li{display:flex;gap:14px;font-size:25px;line-height:1.45;color:#b9cfc9}
.li b{color:#f3ead9;font-weight:600}
.dot{width:9px;height:9px;border-radius:50%;background:#d9b46f;margin-top:12px;flex:none}
.dot.teal{background:#73d7c8}.dot.red{background:#e08a7a}
"""

def base_html(seg, body):
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="stage"><div class="grain"></div><div class="frame"></div>
<div class="topbar"><div class="brand"><div class="mark">P</div><div>PENTA<span class="g">SEAL</span></div></div><div class="topright">Flap Pool Launch · Testnet prototype · Test USD only · Not audited</div></div>
<div class="content"><div class="tag">{html.escape(seg['tag'])}</div><h1>{seg['title']}</h1>{body}</div>
<div class="caption">{html.escape(seg['caption'])}</div></div></body></html>"""

def body_for(i):
    if i == 0:
        return f"""<div class="cols"><div class="col wide stack">
<div class="card"><div class="k">Public bid book</div><p>Every bid is visible while the auction is open. Bots copy, front-run and react before you land.</p></div>
<div class="card"><div class="k">Commit–reveal</div><p>Bids stay hidden until a reveal phase — then the entire book is published, losers included.</p></div>
<div class="card"><div class="k">Trusted auctioneer</div><p>Someone has to see every bid to rank them. That is a trust assumption, not privacy.</p></div>
</div><div class="col"><div class="card" style="padding:32px 36px">
<div class="pips"><div class="pip" style="height:126px"></div><div class="pip" style="height:156px"></div><div class="pip" style="height:186px"></div><div class="pip" style="height:156px"></div><div class="pip" style="height:126px"></div></div>
<div class="big" style="text-align:center;font-size:50px;line-height:1.1">What if the contract could rank bids<br><em class="gold">without ever opening them?</em></div>
<p class="small" style="text-align:center;margin-top:18px;font-size:22px">Five sealed lots. One clearing price. No reveal transaction for the book.</p>
</div></div></div>"""
    if i == 1:
        return f"""<div class="cols"><div class="col wide stack" style="gap:24px">
<div class="step"><div class="num">01</div><div><h4>Same fixed ticket</h4><p>Every wallet posts 1,000 test USD. One wallet, one lot. Size leaks nothing.</p></div></div>
<div class="step"><div class="num">02</div><div><h4>Encrypted price, top five in ciphertext</h4><p>One FHE bid per wallet. Zama FHEVM computes the encrypted top five with gt + select.</p></div></div>
<div class="step"><div class="num">03</div><div><h4>Only six values become public</h4><p>The 5th-highest bid = clearing price P, plus five winning indices. KMS proof verified on-chain.</p></div></div>
<div class="step"><div class="num">04</div><div><h4>Flap launches at P</h4><p>Winners pay P each; 5 × P becomes poolQuote. The Flap pool opens at the clearing price.</p></div></div>
</div><div class="col"><div class="card">
<div class="k">Clearing price alignment</div>
<div class="formula">poolQuote = 5 × P<br>poolToken = 5 × 100,000<br><span class="teal">poolQuote / poolToken = P / 100,000</span></div>
<p class="small" style="margin-top:20px">1,000,000 supply: 500,000 PSEAL seed the Flap V2 pool, 500,000 are auctioned as five 100,000-token lots.</p>
<p class="small" style="margin-top:14px">P = 600 test USD → poolQuote 3,000 → opening price 0.006 test USD / PSEAL before taxes/fees.</p>
</div><div style="margin-top:20px;display:flex;gap:12px;flex-wrap:wrap"><span class="pill gold">Real Flap Portal</span><span class="pill">Zama FHEVM</span><span class="pill">No reveal phase</span></div></div></div>"""
    if i == 2:
        return f"""<div class="cols"><div class="col" style="flex:.95"><div class="stack">
<div class="card"><div class="k">Portal.newLauncher</div><div class="mono">0x1a792a44…c59e</div><p style="margin-top:8px">Block 149910809 · gas 1,011,319 · salt fee 0.005 tBNB</p></div>
<div class="card"><div class="k">Launcher (beacon proxy)</div><div class="mono">0x072593DFD5C17F29fc41b2534d94d18f919aad48</div><p style="margin-top:8px">Salt locked by the Launcher itself. Creator recorded in Flap's event via the creator extension.</p></div>
<div class="card"><div class="k">Canonical description JSON</div><p>All 10 LauncherHelper v1 keys written into <span class="mono">FlapNewLauncherCreated</span> by the real Portal.</p></div>
</div></div><div class="col wide"><div class="shotwrap"><img class="shot" src="{data_uri('shot-flagship-panel.png')}"></div></div></div>"""
    if i == 3:
        return f"""<div class="cols"><div class="col" style="flex:.9"><div class="stack">
<div class="card"><div class="k">10 real FHE bids</div><p>Ten independent wallets, one bid each. Every <span class="mono">bid()</span> tx status 1. Browser encryption via Zama SDK with an input proof bound to Launcher + bidder.</p></div>
<div class="card"><div class="k">On-chain data</div><p>Only encrypted handles: six handles made public later. No bid price ever written in plaintext. One wallet, one lot, one sealed price.</p></div>
<div class="card"><div class="k">Bids 1..1000 tick units</div><p>Invalid bids above the 1,000 ticket are sanitized to zero inside FHE. Equal bids keep the earlier bid.</p></div>
</div></div><div class="col wide"><div class="shotwrap"><img class="shot" src="{data_uri('shot-proof-lifecycle.png')}"></div></div></div>"""
    if i == 4:
        return f"""<div class="cols"><div class="col" style="flex:.95"><div class="stack">
<div class="card"><div class="k">Reveal → KMS proof → settle</div>
<p>requestReveal marks exactly 6 handles public. Keeper calls Zama <span class="mono">decryptPublicValues</span>; <span class="mono">settle()</span> verifies <span class="mono">FHE.checkSignatures</span> against stored handles.</p>
<div class="formula" style="margin-top:18px;font-size:25px">decoded: [600, 1, 2, 3, 4, 5]</div></div>
<div class="card"><div class="k">Real Flap Pool Launch</div>
<p>Same tx calls <span class="mono">launchTaxTokenV2</span>. Token <span class="mono">0xA85F…7777</span>, pool <span class="mono">0x5a1e…A1e4</span>. Reserves <b>3,000 test USD / 500,000 PSEAL</b>. LP burned 100%. Provider fee slots 10/15/75.</p></div>
</div></div><div class="col wide"><div class="shotwrap"><img class="shot" src="{data_uri('shot-proof-result.png')}"></div></div></div>"""
    if i == 5:
        rows = "".join([
            "<tr><td><strong>w0</strong> · 0xF6D0…CbFC</td><td>winner</td><td><strong>100,000 PSEAL</strong></td><td>400 test USD</td></tr>",
            "<tr><td><strong>w1</strong> · 0xb9BB…0641</td><td>winner</td><td><strong>100,000 PSEAL</strong></td><td>400 test USD</td></tr>",
            "<tr><td><strong>w2</strong> · 0xA4e4…E476</td><td>winner</td><td><strong>100,000 PSEAL</strong></td><td>400 test USD</td></tr>",
            "<tr><td><strong>w3</strong> · 0x8Db2…7286</td><td>winner</td><td><strong>100,000 PSEAL</strong></td><td>400 test USD</td></tr>",
            "<tr><td><strong>w4</strong> · 0x2565…f1E6</td><td>winner</td><td><strong>100,000 PSEAL</strong></td><td>400 test USD</td></tr>",
            "<tr><td><strong>w5–w9</strong> · five losers</td><td>loser</td><td>0</td><td>1,000 test USD</td></tr>",
        ])
        return f"""<div class="cols"><div class="col wide"><div class="card" style="padding:22px 28px"><table><thead><tr><th>Bidder</th><th>Outcome</th><th>PSEAL</th><th>Refund</th></tr></thead><tbody>{rows}</tbody></table></div></div>
<div class="col"><div class="stack">
<div class="card"><div class="k">One claim() for everyone</div><p>All 10 claims succeeded. Winners get 100,000 tokens + 400 refund; losers get their full 1,000 ticket back. No winner list needed by the contract at claim: it was set at settlement.</p></div>
<div class="card"><div class="k">Exact conservation</div><div class="formula" style="font-size:23px">10 × 1,000 in = 3,000 poolQuote<br>+ 5 × 400 winner refunds<br>+ 5 × 1,000 loser refunds</div><p class="small" style="margin-top:12px">Launcher ends at 0 quote and 0 PSEAL.</p></div>
</div></div></div>"""
    if i == 6:
        return f"""<div class="cols"><div class="col wide"><div class="card" style="padding:24px 28px"><table>
<thead><tr><th>Data</th><th>During bidding</th><th>After settlement</th></tr></thead><tbody>
<tr><td><strong>Bid price per lot</strong></td><td>FHE ciphertext handle</td><td><strong>Never revealed</strong> (except P as a value, not linked to wallet)</td></tr>
<tr><td><strong>Top-5 order</strong></td><td>Encrypted handles</td><td>Only 5th price + 5 winner indices (KMS proof)</td></tr>
<tr><td><strong>Losing bids / winner max bids</strong></td><td>Encrypted</td><td><strong>Never decrypted</strong></td></tr>
<tr><td><strong>Ticket</strong></td><td>Public fixed 1,000 test USD</td><td>Public — leaks no size</td></tr>
<tr><td><strong>Addresses, timing, count</strong></td><td>Public</td><td>Public — <em>not anonymity</em></td></tr>
<tr><td><strong>Clearing price / winners</strong></td><td>Does not exist</td><td>Public after settle/claim</td></tr>
</tbody></table></div></div>
<div class="col"><div class="stack">
<div class="card"><div class="k">Real Flap surfaces</div><div class="li"><span class="dot teal"></span><span><b>lf-v1</b> LauncherFactoryBase; salt locked by Launcher</span></div>
<div class="li"><span class="dot teal"></span><span>Canonical description JSON + <b>creator extension</b></span></div>
<div class="li"><span class="dot teal"></span><span><b>launchTaxTokenV2</b> + Distribution(EXPLICIT) + IStrategy callback</span></div>
<div class="li"><span class="dot teal"></span><span>Real fee slots: 10% deflation / 15% LP / 75% dividends</span></div>
<div class="li"><span class="dot teal"></span><span>Sourcify match: implementation + factory</span></div></div>
<div class="card" style="border-color:rgba(224,138,122,.35)"><div class="k" style="color:#e08a7a">Trust &amp; limits</div><p class="small">Zama KMS/coprocessor/relayer, FHE input verifier and ACL assumptions apply. Testnet only.</p></div>
</div></div></div>"""
    return f"""<div class="cols"><div class="col wide"><div class="stack">
<div class="li"><span class="dot red"></span><span><b>Testnet prototype</b> — official free test USD, no real value, <b>no audit</b>.</span></div>
<div class="li"><span class="dot red"></span><span><b>Not anonymity, not Sybil-resistant</b> — addresses, timing, tickets, clearing price and winners are public; one actor may use multiple wallets.</span></div>
<div class="li"><span class="dot red"></span><span><b>Native BNB path</b> is unit-tested; the live round used official test USD.</span></div>
<div class="li"><span class="dot red"></span><span><b>Post-launch trading/taxes</b> were not exercised; standard Flap tax slots apply after launch.</span></div>
<div class="li"><span class="dot red"></span><span><b>Mainnet blocked</b> by Zama on BNB Chain + Flap audit/enablement + independent audit + legal review.</span></div>
</div></div><div class="col"><div class="card" style="padding:38px 40px">
<div class="pips"><div class="pip"></div><div class="pip"></div><div class="pip"></div><div class="pip"></div><div class="pip"></div></div>
<div class="big" style="text-align:center;font-size:52px">Five sealed lots.<br><em class="gold">One fair price.</em></div>
<p class="small" style="text-align:center;margin-top:22px">Live app<br><span class="mono gold" style="font-size:21px">rahaman786mys.github.io/pentaseal-flap</span></p>
<p class="small" style="text-align:center;margin-top:14px">Code, docs &amp; evidence<br><span class="mono gold" style="font-size:21px">github.com/rahaman786mys/pentaseal-flap</span></p>
</div></div></div>"""

def render_slides():
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", headless=True)
        pg = b.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        for i, seg in enumerate(SEGMENTS):
            html_text = base_html(seg, body_for(i))
            hp = SLIDES / f"{seg['id']}.html"
            hp.write_text(html_text, encoding="utf-8")
            pg.goto(hp.as_uri(), wait_until="load", timeout=60000)
            pg.wait_for_timeout(350)
            pg.screenshot(path=str(SLIDES / f"{seg['id']}.png"), clip={"x": 0, "y": 0, "width": 1920, "height": 1080})
            print("slide", seg["id"])
        b.close()

async def synth():
    for seg in SEGMENTS:
        mp3 = AUDIO / f"{seg['id']}.mp3"
        ok = False
        for attempt in range(6):
            if mp3.exists() and mp3.stat().st_size > 2000:
                ok = True; break
            try:
                voice = VOICE if attempt < 3 else "en-US-BrianMultilingualNeural"
                c = edge_tts.Communicate(seg["vo"], voice, rate=RATE)
                await c.save(str(mp3))
                if mp3.exists() and mp3.stat().st_size > 2000:
                    ok = True; break
            except Exception as e:
                print("tts retry", seg["id"], attempt, str(e)[:100])
            await asyncio.sleep(4 + attempt * 2)
        if not ok:
            raise RuntimeError(f"tts failed for {seg['id']}")
        d = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(mp3)], text=True).strip()
        print("vo", seg["id"], d)
        await asyncio.sleep(1.2)

def build_video():
    concat = []
    for seg in SEGMENTS:
        mp3 = AUDIO / f"{seg['id']}.mp3"
        ad = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(mp3)], text=True).strip())
        lead = 0.25; trail = 0.55
        dur = ad + lead + trail
        out = SEGS / f"{seg['id']}.mp4"
        vf = f"fade=t=in:st=0:d=0.35,fade=t=out:st={dur-0.35:.3f}:d=0.35"
        af = f"adelay={int(lead*1000)}|{int(lead*1000)},apad=pad_dur={trail}"
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-framerate", "30", "-t", f"{dur:.3f}", "-i", str(SLIDES / f"{seg['id']}.png"),
               "-i", str(mp3), "-vf", vf, "-af", af, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
               "-r", "30", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-t", f"{dur:.3f}", str(out)]
        subprocess.run(cmd, check=True)
        concat.append(f"file '{out.as_posix()}'")
        print("seg", seg["id"], f"{dur:.2f}s", ad)
    (VID / "concat.txt").write_text("\n".join(concat) + "\n", encoding="utf-8")
    final = VID / "Pentaseal-Demo-1080p.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(VID / "concat.txt"), "-c", "copy", "-movflags", "+faststart", str(final)], check=True)
    total = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(final)], text=True).strip()
    print("FINAL", final, "duration", total)

if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    if mode in ("slides", "all"):
        render_slides()
    if mode in ("audio", "all"):
        asyncio.run(synth())
    if mode in ("video", "all"):
        build_video()
