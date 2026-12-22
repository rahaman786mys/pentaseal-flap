# Testing

**Result:** `forge test` → **14 passed, 0 failed, 0 skipped**. App: `npm run typecheck` + `npm test` + `next build` pass.
Live end-to-end evidence is in [EVIDENCE.md](EVIDENCE.md).

## Foundry suite (`contracts/test/Pentaseal.t.sol`)

Uses `@fhevm/forge` (`TestFhevm`) with the in-memory FHEVM host and a `MockPortal` / `MockQuote` pair implementing the
Flap Portal subset (`newLauncher`, `lockSalt`, `launchQuoteConfig`, `quoteTokenCreationDisabled`,
`launchTaxTokenV2` + `IStrategy.initializeDistribution`). The live chain run uses the real Portal and real FHEVM/KMS.

| Test | Covers |
|---|---|
| `test_create_launcherConfigAndDescription` | Factory → beacon proxy creation via mock Portal; salt locked by Launcher; config stored; `description()` has v1 JSON, name/symbol/targetRaise/poolTokenRatio/title |
| `test_factorySpecAndSchema` | `factorySpecVersion() == "lf-v1"`; hub/guardian; beacon implementation; schema 9 fields, order |
| `test_fullLifecycle_erc20_uniformPriceAndRefunds` | 7 bids → top-5 slots; requestReveal; 6-handle KMS proof; settle; launch; P=600, poolQuote=3000, poolToken=500k; winner mapping; 5 winners claim 100k tokens + 400 refund; 2 losers claim 1000; exact balances zero at Launcher; double claim reverts |
| `test_fail_belowReserve_refundsAll` | All 6 bids below reserve → slots stay 299/index 0 → settle marks failed, no launch, full refunds |
| `test_fail_onlyFourValidBids` | Only 4 bids above reserve → 5th slot floor → failed, no launch |
| `test_fail_portalRevert_caughtAndRefunded` | Mock Portal launch reverts → caught, failed=true, no token, allowance reset to 0, full ticket claim |
| `test_invalidBidAboveTicket_sanitizedToZero` | Bid 1500 > ticket 1000 sanitized to zero in FHE; loses; full refund; valid 600 clears |
| `test_reverts_guards` | Double bid, claim before settle, bid after close, reveal before close, reveal twice, settle before reveal, invalid proof |
| `test_invalidRevealProof_reverts` | Flip bit in clear value → `FHE.checkSignatures` reverts, no state change |
| `test_emergencyRefund` | Before delay reverts; after close+3 days cancel succeeds; full ticket; second claim reverts; no reveal after cancel |
| `test_nativeQuote_fullLifecycle` | Native tBNB quote (ticket 1 tBNB, reserve 0.5 tBNB); 6 bidders; P=0.6 tBNB; 3 tBNB poolQuote; winner refund 0.4 tBNB; loser refund 1 tBNB; token allocation; balances |
| `test_guardianUpgrade_onlyGuardian` | Non-guardian upgrade reverts; guardian retargets beacon; existing proxy unaffected in address |
| `testFuzz_top5_differential(uint64[7])` | 128 runs: random bids/quantities matching plaintext sorted top-5 with reserve floor, invalid > ticket sanitized to 0; settle succeeded/failed according to 5th price |
| `test_load_12Bidders_fullLifecycle` | 12 bidders (12 tickets, 5 winners, 7 losers), P=750; winners get 100k + 250 refund; losers 1000; exact zero balances; `resetHCU()` per bid for per-tx emulator accounting |

### Emulator HCU note

The Foundry FHEVM host meters HCU cumulatively over a test's calls (documented in `@fhevm/forge`). The load test calls
`resetHCU()` before each bid/settle so each external call is metered like a separate transaction; without that, the 12-bid
test hits the host's cumulative limit. On the live chain, each transaction is metered independently; live bid/settle HCU is
measured in [GAS-MEASUREMENTS.md](GAS-MEASUREMENTS.md).

## Live testnet verification

1. **Fork probe** (`FlapPoolLaunchVaultExample/test/launcher/UnopenedFactoryProbe.t.sol`, research clone): unopened
   `MintLauncherFactory` created a Launcher and launched on live chain-97 state while creation paused — confirms testnet
   does not require Flap enablement. Not part of this repo's suite; result documented in [FLAP-INTEGRATION.md](FLAP-INTEGRATION.md).
2. **Live flagship** (real Portal, real FHEVM, real KMS): deploy factory/implementation, `Portal.newLauncher`, 10 encrypted
   bids from 10 wallets, `requestReveal`, KMS decrypt 6 handles, `settle` → real Portal launch, claims for 10 wallets.
   All receipts/status in [EVIDENCE.md](EVIDENCE.md).
3. **First live round (failure path)**: KMS proof verified and decoded correctly; Portal launch reverted inside `try/catch`
   due to low estimated gas and was caught as failed; all 10 tickets claimed back live. Kept under
   `rounds.failed-gas-test` in `deployments/97.json`; fix (`LaunchOutOfGas` when `gasleft() < 400k` after caught failure +
   explicit 15M settle gas) verified in the successful flagship run.

## App checks

- `npm run typecheck` (Next.js 15 / React 18 / TypeScript strict) — pass.
- `npm test` (Vitest format helper tests, decimal precision without floating point) — pass.
- `NEXT_PUBLIC_BASE_PATH=/pentaseal-flap npm run build` — static export to `app/out`, 7 routes
  (`/`, `/bid`, `/launch`, `/proof`, `/_not-found`, favicon).
- Playwright static preview checks: 200 for routes, screenshot captured from built app.
- GitHub Actions CI: Foundry tests + app typecheck/test/build + Pages deploy.

## Reproduce

```bash
cd contracts && forge test -vv
cd ../app && npm ci && npm run typecheck && npm test && NEXT_PUBLIC_BASE_PATH=/pentaseal-flap npm run build
```

## Not tested / not claimed

- Mainnet chain 56, Zama mainnet FHEVM, Flap mainnet factory enablement.
- Real-money demand, trading/tax/dividend distribution post-launch, MEV on post-launch DEX (only launch opening).
- Native BNB live round (only mock-portal unit test). Official test USD live round only.
- Independent audit, formal verification, legal review.
