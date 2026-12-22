# Mainnet readiness

**Verdict: testnet prototype only. Not mainnet-ready, not audited, no real funds.**

Pentaseal demonstrates a complete mechanism and real Flap Pool Launch integration on BNB Smart Chain Testnet
(chain 97). The path to BNB Chain mainnet is blocked by several external and internal items that cannot be honestly
claimed away in a hackathon build.

## Hard blockers

| Blocker | Why it blocks | Status / path |
|---|---|---|
| **Zama FHEVM is not live on BNB Chain mainnet** | Every bid is an FHE ciphertext; the contract depends on FHEVM coprocessor, ACL, input verifier, KMS and relayer. BSC testnet support launched Dec 2026; Zama's BNB mainnet target is 2027. | Wait for Zama mainnet; verify official chain-56 host addresses in `ZamaConfig`, load-test, and only then deploy. Do not fork test-only addresses to mainnet. |
| **Flap mainnet Pool Launch factory audit + enablement** | On mainnet `Portal.newLauncher` reverts with `LauncherFactoryNotEnabled` until Flap audits and enables the factory; the floor multiplier is agreed then. | Submit `PentasealFactory` + `PentasealLauncher` to Flap for audit; fix findings; get enabled. During audit, keep testnet-only warnings. |
| **Independent smart-contract audit** | The Launcher holds user quote tickets, enters a real Portal launch, and pays refunds/allocation claims. No external audit exists. | Engage an auditor (FHEVM + Solidity + Flap integration scope), publish report, resolve findings. |
| **Quote token / floor economics** | Live run uses official free test USD; mainnet needs an enabled quote (native BNB or an enabled ERC-20) and must respect changing quote USD price/floor. | Decide quote per chain; validate floor at creation and settlement; consider pause/refund policy if floor rises between creation and settlement. |
| **Legal / regulatory / tax** | Token launches, auctions, refunds and marketing may be regulated; test USD has no value. | Obtain counsel; jurisdiction-specific restrictions; no US/restricted persons etc. as advised; clear disclaimers. |
| **Keeper liveness + monitoring** | Settlement needs KMS public decryption and a keeper tx; users need gas/tBNB; RPCs can fail. | Multi-RPC, retries, alerting, redundant keeper, public `emergencyRefund` after 3 days, operational runbook; consider gas sponsorship. |

## What is ready now

- **Mechanism & invariants**: exact escrow/token conservation; top-5 differential fuzz; failure-path tests; no owner / no withdraw / no pause.
- **Real Portal integration**: factory `lf-v1`, Portal `newLauncher` + salt lock + description JSON, real `launchTaxTokenV2`, `Distribution(EXPLICIT)` / `IStrategy` callback, vanity `0x7777` token address, LP burned, fee slots mirroring Flap reference. See [EVIDENCE.md](EVIDENCE.md).
- **FHEVM on chain 97**: 10 real encrypted bids from 10 wallets, real KMS proof over 6 stored handles, range/index validation, launch in the same `settle` tx. HCU and gas measured ([GAS-MEASUREMENTS.md](GAS-MEASUREMENTS.md)).
- **Fail-closed paths**: below-reserve, <5 valid bids, invalid proof, Portal revert caught with gas-floor guard, full-ticket refunds, emergency timeout, live claims verified.
- **App**: static Next.js export with console for loading rounds, minting/approving test USD, browser Zama encryption, bidding, reveal request, public-decrypt/settle, claims; source-mapped to live chain state.
- **Docs & reproducibility**: Foundry tests + scripts + deployment/evidence JSON + privacy/trust docs.

## Required before any mainnet launch

1. **Zama mainnet**: official BNB Chain mainnet FHEVM addresses/relayer, HCU limits, KMS signer set, finality behavior.
2. **Flap audit + enablement**: factory and launcher code review; floor multiplier; UI registration if desired.
3. **Independent audit**: at least FHEVM usage, handle ACL, KMS proof flow, Portal callback, ERC-20 allowance and reentrancy review; invariant/fuzz + Echidna/Medusa; live canary launch with capped size.
4. **Ops**: dedicated keeper with redundancy, multi-RPC, gas wallet monitoring, alerting for open rounds past close, KMS downtime playbook, emergency refund communication, incident response.
5. **Economic review**: ticket sizing vs. credible demand; reserve/floor headroom; no reliance on test USD behavior (fee-on-transfer, blacklists, pausing, non-standard approve).
6. **Legal/compliance sign-off** and clear terms/disclaimers; no promises of value or listing.
7. **Code hardening**: replace hardcoded constants (5 lots, 100k, 50/50) only if mechanism design remains exact; consider configurable ticket/reserve validation at creation against current floor; keep `LaunchOutOfGas` guard / explicit gas docs; test with real mainnet-fork bytecode.

## Explicit non-readiness statements

- No real-funds audit, no mainnet deployment, no mainnet Flap enablement, no Zama mainnet FHEVM, no legal sign-off.
- No claim that test USD outcomes imply market demand.
- No anonymity/Sybil-resistance claims.
