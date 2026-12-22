# Mechanism

## Fixed parameters

| Parameter | Value |
|---|---|
| Total supply | 1,000,000 tokens (18 decimals) |
| Pool token | 500,000 (50%) |
| Auction supply | 500,000 = 5 lots × 100,000 |
| Lot winners | 5 distinct wallets, one bid per wallet |
| Quote | configured Portal-enabled 18-decimal quote (live: official test USD) |
| Ticket units / unitScale | 1000 units / 1e18 (live = 1,000 test USD per wallet) |
| Reserve units | 300 units (live = 300 test USD per lot) |
| Bid | encrypted integer in `[1, ticketUnits]`; invalid (`> ticketUnits`) treated as 0 |
| Clearing price P | 5th-highest valid bid; ties keep the earlier bid (strict `>`) |
| Payout | each winner pays P for one 100,000-token lot |
| Launch | `poolQuote = 5P`, `poolToken = 500,000`, remainder `500,000` returned to Launcher |
| Floor check | real Portal rules: creation floor $1,500, graduation floor $3,000 at 50% pool, quote $1 test USD |

## Price alignment

```
poolQuote / poolToken = (5P) / (5 × 100,000) = P / 100,000
```

The auction price per token is `P / 100,000`. The seeded Pancake V2 pool therefore opens at the same reserve ratio
**before trading taxes/fees**. No first-block gap between clearing price and pool price is created by the Launcher.

Example (live flagship): P = 600 test USD/lot → poolQuote = 3,000 test USD, poolToken = 500,000 PSEAL,
opening 0.006 test USD per PSEAL, pool value $3,000 ≥ graduation floor $3,000 → `FlapTokenGraduated`.

## Why 50/50 and five lots?

- Exact alignment needs `poolToken == tokens sold to winners`. Five lots × 100,000 = 500,000 = half of 1,000,000.
- Top-5 FHE insertion (5 comparisons + 25 selects of price and index) is ~2.4× the proven ENVEL top-3 circuit but stays
  comfortably under the 20M per-transaction HCU cap (measured in [GAS-MEASUREMENTS.md](GAS-MEASUREMENTS.md)).
- More lots would lower per-wallet concentration but increase FHE cost and public winner count; five was the delivery
  sweet spot. The lot count is a compile-time constant.

## Fee / tax configuration

Copied from Flap's reference `MintLauncher` live example:
- 10% DEFLATION (burn), 15% LP_BPS (auto-liquidity), 75% DIVIDEND in the quote token.
- Dividend minimum share balance = `totalSupply / 1000` = 1,000 tokens = 0.1% (the allowed cap).
- buyTax 300 bps, sellTax 500 bps, taxDuration 30 days, antiFarmerDuration 1 day.
- No VAULT, no MARKETING, no creator buy (`creatorBuyQuote = 0`), no commission receiver.
- Taxes/fees affect actual swap executions after launch; the opening reserve ratio is what matches P.

## Clearing rule

- Slots are initialized with price `reserveUnits − 1` and index `0`. A valid bid must be strictly above the current
  slot price to enter; equal bids keep the earlier bid ahead (FIFO ties).
- After close, `_b5` is the 5th-highest valid bid, or `reserveUnits − 1` if fewer than five bids reached the reserve.
- Settlement succeeds iff `p ≥ reserveUnits` and all five decrypted indices are non-zero, distinct, within
  `[1, bidCount]`, and point to recorded bidders. Otherwise the round fails closed and every ticket is refundable.
- `requestReveal` makes **only** `_b5` and `_l1.._l5` publicly decryptable. Bids in slots 1–4 stay ciphertext; losing bids
  stay ciphertext.

## Escrow conservation

Let N = bids, T = ticketAmount, k = 5, Pw = clearingPrice (wei per lot). All values are exact integers (no division).

- Collected: `N·T`.
- Portal launch:
  - ERC-20 quote: allowance for exactly `k·Pw = poolQuote`; Portal pulls it. Launcher must retain zero allowance.
  - Native quote: sends exactly `poolQuote`.
- Left for claims: `N·T − k·Pw`.
- Winner claim: `100,000 tokens + (T − Pw)` quote, each of k winners.
- Loser claim: `T` quote, each of N−k losers.
- Total quote refunds: `k·(T − Pw) + (N−k)·T = N·T − k·Pw`. Exact.
- Token side: Portal seeds 500,000 into the pool, calls `initializeDistribution` and the Launcher pulls exactly 500,000;
  five winners claim 100,000 each; Launcher token balance ends at zero.
- If failed: no Portal call, token = 0, every bidder claims T; Launcher quote balance ends at zero after all claims.

## Edge cases

| Case | Behaviour |
|---|---|
| Bid below/equal to reserve floor | Stored in `_bidOf` only; not inserted above reserve−1; still refunded as loser. |
| Bid above ticket units | Sanitised to 0 in FHE; cannot win; ticket refunded as loser. |
| Equal bids at the margin | Strict `gt` keeps earlier bidder in the higher slot; disclosed. |
| Fewer than 5 qualifying bids | `_b5 < reserve`; `settle` marks failed; full refunds. |
| Duplicate/corrupt decrypted indices | `_validIndices` fails closed → full refunds. |
| Invalid KMS proof / wrong clear values | `FHE.checkSignatures` reverts; no state change. |
| Portal launch reverts (floor, pause, quote disabled, etc.) | Caught when enough gas remains → `failed`, full refunds; `LaunchOutOfGas` if low gas so estimation retries. |
| KMS never settles | After `closeTime + 3 days`, anyone can cancel; every bidder pulls full ticket. |
| Bid after close / second bid | Reverts. |
| Second claim | Reverts. |
| Second settle | Reverts. |
| `emergencyRefund` before timeout | Reverts. |
| Direct tBNB sent to Launcher | `receive()` reverts (no stuck donations path). |

## Threat notes (mechanism level)

- **Sniping / last-second outbidding**: impossible via public mempool because bids are ciphertext and one bid per wallet;
  block timing only affects tie order for identical bids. No late reveal phase and no non-reveal penalty game.
- **Whale signalling**: ticket is identical for every wallet; lot size is fixed; allocations are 100,000 tokens each.
- **Order dependence**: settlement depends only on bid values and indices; transaction ordering during bidding cannot
  change the top five except through the disclosed tie rule.
- **Sybil**: one actor can control multiple wallets and win multiple lots; there is no proof-of-personhood. Each bid
  still pays the full ticket and same uniform price.
- **Not included**: private trading after launch, stealth claims, confidential tax vaults, pro-rata divisible allocation,
  arbitrary lot counts, or creator revenue share.
