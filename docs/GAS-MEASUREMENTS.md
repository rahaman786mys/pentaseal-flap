# Gas measurements (on-chain, BSC Testnet 97)

**Measured:** 2026-12-22 from mined transaction receipts (`gasUsed`). Source: `deployments/evidence-flagship.json`.
Gas price observed: `0.1 gwei` (100,000,000 wei). Values are exact receipt fields.

| Operation | Contract | gasUsed | Notes |
|---|---|---:|---|
| Deploy Launcher implementation | chain 97 | see tx `0x95d84c…426fc` | `PentasealLauncher` runtime 19,933 B |
| Deploy Factory + Beacon | chain 97 | see tx `0x1c5c10…b25a4` | factory runtime 4,992 B |
| `Portal.newLauncher` (creates proxy, locks salt) | flagship Launcher | **1,011,319** | includes salt lock via Portal + FHE slot init |
| `bid` (sealed, FHE input proof + top-5 insert) | flagship Launcher | **1,323,915 – 1,325,051** | 10 samples; ERC-20 ticket transfer included |
| `requestReveal` (6 handles public) | flagship Launcher | **425,300** | one-time |
| `settle` (KMS proof + real Flap launch + distribution) | flagship Launcher | **5,271,804** | first live attempt with 5.35M limit failed inside caught Portal path; explicit 15M limit used |
| `claim` — winner (100k tokens + 400 test USD) | flagship Launcher | **216,694 – 238,594** | 5 samples |
| `claim` — loser (1,000 test USD refund) | flagship Launcher | **97,115 – 101,493** | 5 samples |

At 0.1 gwei: a sealed bid ≈ 0.00013 tBNB, `settle` ≈ 0.00053 tBNB, claims ≈ 0.00001–0.000024 tBNB. Test USD is free.
The `0.005 tBNB` Portal salt-lock fee dominates per-round cost on testnet.

## FHEVM HCU

- All 10 FHE `bid` transactions and the `settle` transaction succeeded on chain 97, so each stayed within the live
  FHEVM per-transaction HCU limit (20,000,000 as documented for the FHEVM host; max depth 5,000,000).
- The live HCULimit `getBlockMeter()` reader returned block numbers at snapshot time, so this report does **not** claim
  an exact HCU figure for Pentaseal transactions. The Foundry emulator metered top-5 bids and settle within its
  configured per-transaction limits when `resetHCU()` is called per transaction (see `test_load_12Bidders_fullLifecycle`).
- The top-5 insertion performs 5 `FHE.gt` + 25 `FHE.select` (64-bit) per bid plus one `FHE.le` + one `FHE.select` for
  ticket sanitization. Live settlement performed KMS signature verification over 6 handles and no encrypted arithmetic
  beyond ACL checks.

## Comparison to reference (same testnet, same host)

| Operation | ENVEL (reference) | Pentaseal |
|---|---:|---:|
| Sealed bid | 1.58M gas (cUSDC); top-3 | **1.32M gas** (test USD); top-5 + sanitize |
| Settle + launch | 1.35M gas (no Flap launch) | **5.27M gas** including real Portal token + pool + distribution |
| Claim | 0.84M gas (confidential transfers) | **0.10–0.24M gas** (public ERC-20 + quote refund) |

The larger settle gas is the cost of Flap launching the tax token and V2 pool in the same transaction. `settle` should be
sent with **10M–15M gas** (keeper/UI use 15M). `LaunchOutOfGas` protects naive estimation against the caught Portal failure path.
