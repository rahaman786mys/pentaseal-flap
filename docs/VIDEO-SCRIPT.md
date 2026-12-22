# Demo video script (~2:30, 1080p)

Testnet prototype; official test USD only; no real value. Record actual app + chain receipts; no fake UI.

## 0:00–0:18 — The problem
**Visual:** dark title, five lot glyphs, public order-book lines getting sniped/copied.
**VO:** "Token launches leak intent. Public launches show every bid before it lands; commit–reveal publishes the whole
book after close. Bots copy-bid, snipers react, and losing bids stay exposed forever. Flap makes the launch programmable.
Pentaseal makes the allocation sealed."

## 0:18–0:50 — The mechanism
**Visual:** four-step flow; formula `poolQuote = 5 × P`, `poolToken = 5 × 100,000`.
**VO:** "Pentaseal is a Flap Pool Launch Launcher for five sealed lots. Supply is one million: half goes to the Flap pool,
half is five lots of one hundred thousand tokens. Every bidder posts the same fixed ticket — one thousand test USD — and
submits one FHE-encrypted price per lot. The contract keeps the top five entirely in ciphertext. At settlement only two
things decrypt: the fifth-highest bid — the clearing price — and five winning indices. Not a reveal phase. Losing bids
never open. The five winners pay that one price; their five payments become the Flap pool quote, so the pool opens at the
clearing price."

## 0:50–1:45 — Live on BSC testnet
**Visual:** app landing + live round; ten sealed bid tx list; `requestReveal` handles; keeper output; settle tx; token and
pool links; winners; claims/refunds.
**VO:** "This is live on BNB Smart Chain Testnet, through the real Flap Pool Launch Portal. Ten wallets sealed encrypted
bids. On chain there are only handles — no prices. After close, anyone requests reveal, and the six stored handles are made
publicly decryptable. Keeper pulls the KMS proof, and calls settle. On chain the KMS signatures verify, the values decode
to 600 test USD and indices one through five, and in the same transaction the Launcher calls Flap's launchTaxTokenV2.
Flap creates the tax token at a vanity 7777 address, seeds the PancakeSwap V2 pool with 3,000 test USD against 500,000
PSEAL, burns the LP, and routes the other 500,000 tokens back to the Launcher. Five winners claim 100,000 PSEAL plus a
400 test USD refund; five losers claim their full 1,000 test USD ticket back. Every hash is linked in the proof page."

## 1:45–2:10 — Why it is private (and why Flap)
**Visual:** privacy table: bid encrypted; ticket public; addresses public; clearing price public after; losing bids never.
**VO:** "What stays private: every bid price, the top-five order until settlement, and every losing bid forever. What is
public: wallet addresses, timing, the uniform ticket, the clearing price, and the five winners after launch. Not anonymity
— addresses are public — and not Sybil resistance. Zama's threshold KMS verifies public decryption. Flap gets a new
Launcher class: described with its canonical JSON, salt locked by the Launcher itself, real Portal launch, real fee slots."

## 2:10–2:30 — Honest limits + CTA
**Visual:** disclaimer + links; GitHub, app, docs, X post.
**VO:** "This is a testnet prototype with free test USD, no real value, and no audit. Native BNB quote is tested in Foundry
but not live. Mainnet needs Zama on BNB Chain plus Flap audit and factory enablement. Code, docs, evidence and the live app
are linked below. Five sealed lots. One fair price. Pentaseal."
