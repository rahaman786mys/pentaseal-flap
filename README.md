# Pentaseal — five sealed lots, one fair price, launched on Flap

[![CI](https://github.com/rahaman786mys/pentaseal-flap/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rahaman786mys/pentaseal-flap/actions/workflows/ci.yml)
![Network](https://img.shields.io/badge/network-BSC%20Testnet%2097-c9a227?style=flat-square)
![FHE](https://img.shields.io/badge/FHE-Zama%20FHEVM-7a5e0d?style=flat-square)
![Flap](https://img.shields.io/badge/Flap-Pool%20Launch%20lf--v1-2f6f4f?style=flat-square)
![Contracts](https://img.shields.io/badge/contracts-Foundry%2014%20tests-2f6f4f?style=flat-square)
![App](https://img.shields.io/badge/app-Next.js%20static-383126?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-9d3028?style=flat-square)

> **TESTNET PROTOTYPE — TEST USD ONLY — NO REAL VALUE — NOT AUDITED.** Not an offer, solicitation, investment advice or
> legal/tax advice. No mainnet deployment. Not anonymity, not a mixer, not Sybil-resistant. Official test USD is
> free-mintable on BSC testnet. Flap mainnet requires Flap audit + factory enablement; Zama FHEVM is not live on BNB Chain
> mainnet.

**Pentaseal** is a **Flap Pool Launch Launcher** (`lf-v1`) for **FHE-sealed, uniform-price allocation launches** on BNB
Smart Chain Testnet. Five lots, one fixed ticket per wallet, one encrypted price per bid. The contract ranks the top five
inside Zama FHEVM ciphertext. At settlement only the **5th-highest bid** (clearing price P) and the **five winning indices**
are publicly decrypted and verified by a KMS proof; losing bids are never revealed. The five winners' payments become
`poolQuote = 5P`; with `poolToken = 500,000` and lots of `100,000`, the Flap V2 pool opens at the clearing price.

Built for the **Flap — Privacy-Powered Token Launches** track of the **BNB Chain Privacy Hackathon** (HackQuest).

## Links

| | |
|---|---|
| **Live app** | https://rahaman786mys.github.io/pentaseal-flap/ |
| **Codebase** | https://github.com/rahaman786mys/pentaseal-flap |
| **HackQuest project** | https://www.hackquest.io/projects/Pentaseal (submitted to the Flap track) |
| **Demo video** | https://youtu.be/zmJiNVomBlk |
| **X thread** | https://x.com/envel_xyz/status/2135277598733447502 |
| **Evidence PDF** | [`docs/PENTASEAL-EVIDENCE.pdf`](docs/PENTASEAL-EVIDENCE.pdf) |
| **Flap Pool Launch Portal (testnet)** | [`0x000042108465206185A077Edc3F3fd2b49060000`](https://testnet.bscscan.com/address/0x000042108465206185A077Edc3F3fd2b49060000) |
| **Flagship Launcher** | [`0x072593DFD5C17F29fc41b2534d94d18f919aad48`](https://testnet.bscscan.com/address/0x072593DFD5C17F29fc41b2534d94d18f919aad48) |
| **Flagship token (0x7777)** | [`0xA85Ff926c152383C344e5eD0Cf6b961da4437777`](https://testnet.bscscan.com/address/0xA85Ff926c152383C344e5eD0Cf6b961da4437777) |
| **Flagship V2 pool** | [`0x5a1e6C19484Ca059e561400558897Fa69cddA1e4`](https://testnet.bscscan.com/address/0x5a1e6C19484Ca059e561400558897Fa69cddA1e4) |
| **Sourcify** | implementation + factory `match` (creation + runtime) — [docs/SOURCIFY.md](docs/SOURCIFY.md) |

## At a glance

| | |
|---|---|
| Supply | 1,000,000 tokens (18 decimals) · **50%** Flap V2 pool · **50%** = five 100,000-token lots |
| Bid | One FHE-encrypted price per wallet (integer 1–1,000 test USD per lot); one bid per wallet |
| Ticket | Fixed **1,000 test USD** per wallet (identical for everyone) |
| Clearing | **5th-highest valid bid** = uniform price P; ties keep earlier bid |
| Settlement | KMS proof over **six stored handles** verified on-chain; `settle()` calls real `Portal.launchTaxTokenV2` in the same tx |
| Pool alignment | `poolQuote = 5P`, `poolToken = 500,000` → opening reserve ratio = P / 100,000 (before taxes/fees) |
| Payouts | 5 winners: 100,000 PSEAL + `1,000 − P` test USD refund; losers: full 1,000 test USD refund |
| Floors (live) | 5 × 600 test USD = 3,000 poolQuote → creation floor $1,500; graduation floor $3,000 → **Graduated** |
| Contracts | `PentasealFactory` + beacon-proxy `PentasealLauncher`; FHEVM config initialized on the proxy; no owner/pause/withdraw; guardian-only beacon upgrade via factory |

### Flagship launch ? live, real Flap Portal

| | |
|---|---|
| Launcher created via `Portal.newLauncher` | `0x072593DFD5C17F29fc41b2534d94d18f919aad48` ? tx [`0x1a792a44?c59e`](https://testnet.bscscan.com/tx/0x1a792a44a492fbc612b37d66a8df6eb17bf9564dd90ae634ba1ef8042342c59e) |
| Sealed FHE bids | **10** wallets (all tx status 1; only opaque ciphertext handles on chain; bid prices not published) |
| KMS public decryption | `requestReveal` [`0xd4d59135?d86d`](https://testnet.bscscan.com/tx/d4d5913513d367e1d914280d0a02adab2bf10fbb01012966f9ae872be320d86d) ? 6 handles ? clear values **[600, 1, 2, 3, 4, 5]** |
| `settle` + real `launchTaxTokenV2` | [`0x03ed7006?a622`](https://testnet.bscscan.com/tx/03ed70066ffb795171024e5beaaa58a79d32880befd5e68bb47e738676c3a622) ? block 149914173 ? gas 5,271,804 |
| Result | **Launched ? Graduated** ? clearing price **600 test USD/lot**, `poolQuote = 3,000`, `poolToken = 500,000` |
| Flap token (`0x7777`) | `0xA85Ff926c152383C344e5eD0Cf6b961da4437777` ? `Pentaseal` / `PSEAL` ? 1,000,000 supply ? [BscScan](https://testnet.bscscan.com/address/0xA85Ff926c152383C344e5eD0Cf6b961da4437777) |
| PancakeSwap V2 pool | `0x5a1e6C19484Ca059e561400558897Fa69cddA1e4` ? reserves **3,000 test USD / 500,000 PSEAL** ? **LP burned** (dead + zero = total LP) |
| Claims (all 10 wallets) | 5 winners: 100,000 PSEAL + 400 test USD refund each ? 5 losers: full 1,000 test USD refund each ? Launcher balances zero |

**Failed-path evidence:** an earlier live round hit a caught low-gas Portal revert after the same KMS decode and refunded all
10 tickets via `claim()`; the gas-floor fix (`LaunchOutOfGas`) + explicit 15M settle gas produced the successful round above.
Raw: [`deployments/97.json`](deployments/97.json), [`deployments/evidence-flagship.json`](deployments/evidence-flagship.json),
[`docs/EVIDENCE.md`](docs/EVIDENCE.md).

## How it works

1. **Create** — anyone calls `Portal.newLauncher(PentasealFactory, abi.encode(LaunchConfig))` with the `0.005 tBNB` salt
   fee. The factory deploys a deterministic beacon proxy; the Launcher validates config and quote, locks its own
   `0x7777` vanity salt through the Portal, sets the FHEVM coprocessor config on the proxy, and initializes encrypted slots.
   The Portal records the Launcher and copies its canonical `description()` JSON into `FlapNewLauncherCreated`.
2. **Seal** — a bidder mints/approves the fixed test USD ticket and calls `bid(encryptedBid, inputProof)`. The contract
   pulls the exact ticket, validates the FHE input proof bound to `(Launcher, bidder)`, sanitizes `bid > ticket` to zero,
   and inserts the encrypted `(price, index)` into encrypted top-5 slots with branchless `FHE.gt` + `FHE.select`.
3. **Reveal** — after `closeTime`, anyone calls `requestReveal()`. Only `_b5` and `_l1.._l5` are made publicly decryptable;
   the six handles are stored on-chain and emitted.
4. **Settle** — a keeper calls Zama SDK `decryptPublicValues(handles)` and passes the KMS proof to `settle()`. The contract
   verifies `FHE.checkSignatures` against its stored handles, decodes `(P, l1..l5)`, validates range and distinct bidder
   indices, records the five winners, and calls `Portal.launchTaxTokenV2` atomically. On successful launch, Flap creates the
   tax token and V2 pool, burns LP, and calls `initializeDistribution` where the Launcher pulls 500,000 tokens. On failure
   (below reserve / invalid indices / Portal revert with gas remaining), the round fails closed and refunds open.
5. **Claim** — one `claim()` for every bidder: winners get 100,000 tokens + refund; losers get full ticket; after a failed
   settlement everyone gets full ticket. If KMS never settles, `emergencyRefund()` unlocks full refunds after 3 days.

See [docs/MECHANISM.md](docs/MECHANISM.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
[docs/FLAP-INTEGRATION.md](docs/FLAP-INTEGRATION.md).

## What stays private

| Data | During bidding | After settlement |
|---|---|---|
| Bid price per lot | FHE ciphertext handle | **Never revealed** (unless that value is P as a number; not tied to wallet) |
| Top-5 order | Encrypted handles | Only 5th price + 5 winner indices decrypted via KMS proof |
| Ticket | Fixed uniform 1,000 test USD | Public — leaks nothing about bid |
| Addresses, timing, count | Public | Public — **not anonymous** |
| Clearing price P | Does not exist | Public |
| Winners + 100k allocations | — | Public at settle/claim |
| Losing bids, winners' max bids above P | Encrypted | **Never decrypted** |

**Not claimed:** anonymity, mixer, Sybil resistance, private claims/trading, or mainnet readiness. Zama KMS/coprocessor,
input verifier and relayer are trust assumptions. Full table and side channels: [docs/PRIVACY.md](docs/PRIVACY.md),
[docs/TRUST-ASSUMPTIONS.md](docs/TRUST-ASSUMPTIONS.md).

## Why FHE is essential

A public bid book gets copy-bid and sniped; commit–reveal publishes the entire book after close (losers included) and adds
non-reveal slashing/last-revealer games; a trusted auctioneer sees everything. Pentaseal uses FHE so the contract itself
computes the top five on ciphertext and reveals only the minimum needed to settle and launch. No reveal transaction ever
opens the losing bids.

## Flap integration (real, not mocked)

- `PentasealFactory` inherits Flap's `LauncherFactoryBase` (`lf-v1`), implements `launcherDataSchema()` for the 9 fields
  of `LaunchConfig`, and has guardian-only beacon upgrade. Creation is `onlyHub`.
- Launchers inherit `LauncherBase`; `description()` emits v1 JSON with all 10 keys; salt is locked by the Launcher.
- Live launch calls real `Portal.launchTaxTokenV2` with test USD quote, 10% DEFLATION / 15% LP_BPS / 75% DIVIDEND (quote),
  creator extension (`LaunchExtensionHelper.encodeCreator`), and `Distribution(EXPLICIT, Launcher)`.
- The Launcher implements `IStrategy.initializeDistribution` with `onlyHub` + `_launching` + exact amount/double-call guards.
- Tested on live BSC testnet: Launcher created, real Portal launch, token ends `0x7777`, V2 pool seeded, LP burned.
- Mainnet: factory is **not** enabled/audited by Flap; see [docs/MAINNET-READINESS.md](docs/MAINNET-READINESS.md).

## Evidence

| Step | Tx / value |
|---|---|
| Deploy implementation + factory | `0x95d84c?426fc`, `0x1c5c10?b25a4` |
| `Portal.newLauncher` (salt fee 0.005 tBNB) | `0x1a792a44?c59e` |
| 10 sealed FHE bids | 10 txs status 1; see [docs/EVIDENCE.md](docs/EVIDENCE.md) |
| `requestReveal` | `0xd4d59135?d86d` |
| `settle` (KMS proof + launch) | `0x03ed7006?a622` |
| 10 claims | 5 winners / 5 losers; see [docs/EVIDENCE.md](docs/EVIDENCE.md) |

Full transaction hashes, receipts, HCU and gas: [docs/EVIDENCE.md](docs/EVIDENCE.md),
[docs/GAS-MEASUREMENTS.md](docs/GAS-MEASUREMENTS.md), raw snapshots in `deployments/97.json` and
`deployments/evidence-flagship.json`. Tests: [docs/TESTING.md](docs/TESTING.md).

## Repository layout

```
contracts/           Foundry project (Aiken-free; FHEVM 0.14.9, solc 0.8.27, via_ir)
  src/flap/          Flap canonical Pool Launch interfaces/bases copied verbatim (pinned example 29334f6)
  src/PentasealFactory.sol, src/PentasealLauncher.sol
  test/              unit, fuzz, load and mock-portal tests
app/                 Next.js static export (GitHub Pages /pentaseal-flap)
scripts/             salt mining, deploy, create-round, bid, keeper, claim, evidence, sync
docs/                architecture, mechanism, privacy, Flap integration, testing, evidence, limits, readiness, runbook
deployments/         97.json + evidence-flagship.json + run logs
submission-assets/   logo, cover, screenshots, paste kit
```

## Quickstart

```bash
# contracts
cd contracts && forge test

# app
cd ../app && npm ci && npm run typecheck && npm test
NEXT_PUBLIC_BASE_PATH=/pentaseal-flap npm run build

# testnet operator scripts (requires .secrets keys; see docs/DEMO-RUNBOOK.md)
cd ../scripts
node deploy.mjs
LABEL=flagship NAME=Pentaseal SYMBOL=PSEAL META=<CID> CLOSE_IN=1500 node create-round.mjs
LABEL=flagship BIDDERS="w0:900,w1:800,w2:700,w3:650,w4:600,w5:550" node bid.mjs
LABEL=flagship node keeper.mjs      # after close: reveal -> KMS decrypt -> settle (real Flap launch)
LABEL=flagship node claim.mjs
LABEL=flagship node evidence.mjs
node sync-app-config.mjs
```

## Design notes & honest limits

- Five lots × 100,000, 50/50 pool split, fixed ticket and reserve preset are compile-time constants; not configurable per
  round beyond the initial config fields (ticket/reserve/scale/close time).
- Native BNB quote is implemented and unit-tested via mock Portal; live flagship used official test USD because free mint
  removes capital needs and floors are deterministic. Post-launch trading/tax/dividend distribution was not exercised.
- First live round (`failed-gas-test`) verified KMS decoding but Portal launch reverted inside `try/catch` because wallet
  gas estimation simulated the caught revert path; the contract now reverts `LaunchOutOfGas` on low gas in the catch, and
  keeper/UI send explicit 15M gas. That round's tickets were fully refunded live via `claim()`.
- One bid per wallet; equal bids keep earlier; one actor may control multiple winning wallets. Not Sybil-resistant.
- `FHE.setCoprocessor` is called in `initialize` because `ZamaMultiChainConfig`'s constructor writes to implementation
  storage, not the proxy's. Verified live (bids and settle work behind the beacon proxy).
- Zama Phase: testnet only; mainnet needs Zama mainnet host + Flap audit/enablement + independent audit + legal review.

## License

MIT. Flap interfaces/bases are MIT from `flap-sh/FlapPoolLaunchVaultExample`; Zama FHEVM solidity is BSD-3-Clause-Clear;
OpenZeppelin/Solady are MIT. Test USD/USDT is a free testnet faucet token with no value.
