# Architecture

Pentaseal is a Flap Pool Launch **Launcher** family for sealed-bid allocation launches. One factory deploys one
beacon-proxy Launcher per round. The Launcher implements Flap's Launcher surface, FHEVM encrypted top-five ranking,
settlement, Flap launch, claims and refunds. There is no owner, admin, pause or withdraw in the Launcher.

## Components

| Component | Responsibility |
|---|---|
| **Flap Pool Launch Portal** (`0x00004210…60000`) | Creates Launchers through enabled factories; records Launcher → factory; locks salts; launches the tax token + V2 pool + fee split + distribution; enforces floors and quote pairs. |
| **PentasealFactory** (`LauncherFactoryBase`, spec `lf-v1`) | Only accepts `newLauncher` from its configured Portal. Deploys a deterministic ERC-1967 beacon proxy per round, forwards the salt fee, exposes `launcherDataSchema`, and has a guardian-only beacon upgrade (Flap guardian). |
| **Beacon** (`solady/UpgradeableBeacon`) | Owned by the factory. Implementation pointer can only be changed by the guardian through the factory. |
| **PentasealLauncher implementation** | Immutable logic behind the beacon. Constructor locks initializers. The proxy initializer stores config, sets the FHEVM coprocessor config in proxy storage, locks the token salt via Portal, and initializes encrypted slots. |
| **PentasealLauncher proxy** | One per round. Stores config, encrypted handles, FHE ACL allowances, public state, claims. |
| **Zama FHEVM host** (chain 97) | Coprocessor executes `gt`/`le`/`select` on `euint64`; ACL gates handles; threshold KMS verifies public decryption; input verifier checks proofs for `FHE.fromExternal`. |
| **Official test USD** (`0x190C989D…0157`) | 18-decimal, Portal-enabled quote with `quotePriceUsd = 1e18`. Testnet only, freely mintable, no value. |

## Lifecycle

```
Creator ── Portal.newLauncher(factory, abi.encode(LaunchConfig)) {value: 0.005 tBNB}
             └─ Portal → factory.newLauncher(creator, data)              [onlyHub]
                  ├─ factory deploys proxy(salt)                         [solady ERC1967 beacon proxy]
                  └─ Launcher.initialize{value: fee}(creator, config)    [initializer once]
                       ├─ validate config + Portal quote pair
                       ├─ Portal.lockSalt{value: fee}(salt, 0)           [locker = Launcher]
                       ├─ FHE.setCoprocessor(...) + init encrypted slots
                       └─ Portal reads description() → v1 JSON in event
```

1. **Bid**: `Launcher.bid(externalEuint64 encryptedBid, bytes inputProof)` payable.
   - `quoteToken == 0`: requires `msg.value == ticketAmount`.
   - ERC-20 quote: pulls exact `ticketAmount` from `msg.sender` and requires exact balance delta.
   - One bid per address (`hasBid`); closes at `closeTime`.
   - `FHE.fromExternal` verifies the input proof bound to `(Launcher, msg.sender)`.
   - Sanitizes: `v = bid <= ticketUnits ? bid : 0`.
   - Inserts `(v, index)` into encrypted slots `_b1.._b5` and `_l1.._l5` using branchless FHE `gt` + `select`.
   - ACL: FHE.allowThis on updated slot handles; bidder gets own `bidOf` handle only.
2. **Close + reveal**: after `closeTime`, anyone calls `requestReveal()`:
   - `FHE.makePubliclyDecryptable` on `_b5` and `_l1.._l5` **only**.
   - Stores six handles in `_revealHandles`; emits `RevealRequested`.
3. **Settle**: keeper calls `sdk.decryption.decryptPublicValues(handles)` off-chain to obtain KMS signatures, then
   `settle(abiEncodedClearValues, decryptionProof)`:
   - `FHE.checkSignatures(storedHandles, clearValues, proof)`; the handles are contract-stored, never caller-supplied.
   - Decodes `(p, l1, l2, l3, l4, l5)` from the signed clear values.
   - Validates `p in [reserveUnits, ticketUnits]`, non-zero/distinct indices within `bidCount`, existing bidders.
   - Records public winners, `clearingPrice`, `poolQuote = 5 * clearingPrice`, `poolToken = 500,000 ether`.
   - Calls real `Portal.launchTaxTokenV2` atomically:
     - supply 1,000,000; poolToken 500,000; poolQuote = 5P; quote = configured quote; dexId 0;
     - creator extension via `LaunchExtensionHelper.encodeCreator(creator)`;
     - fee slots: 10% DEFLATION, 15% LP_BPS, 75% DIVIDEND in quote, min share 1,000 tokens (0.1%);
     - `Distribution{EXPLICIT, strategy=Launcher, amount=500,000 ether}`.
   - ERC-20 quote: resets any allowance to 0, approves exact `poolQuote`, calls Portal with `value: 0`, requires
     allowance fully consumed. Native quote: sends exact `poolQuote` as `msg.value`.
   - During Portal launch, Portal approves the Launcher for 500,000 tokens and calls
     `initializeDistribution`; the Launcher accepts only `msg.sender == hub` while `_launching == true`, pulls the full
     500,000 tokens, emits `FlapDistributionInitialized`.
   - If the Portal call reverts with enough gas, the failure is caught → `failed = true`, full-ticket refunds open. If
     the failure consumed the forwarded gas (e.g., a low-gas estimation simulation), `LaunchOutOfGas` reverts so
     `eth_estimateGas` retries at a sufficient gas limit instead of misclassifying a successful launch as failed.
   - Gas-floor note: keeper also passes an explicit `gas: 15,000,000` to `settle`.
4. **Claim**: `claim()` is the same call for every bidder.
   - Launched and winner: transfers 100,000 Flap tokens + `ticketAmount − clearingPrice` refund.
   - Launched and loser: full `ticketAmount` refund.
   - Failed: full `ticketAmount` refund.
   - Pull-based; marked before transfers; nonReentrant; SafeTransferLib for ERC-20 and low-level call for native.
5. **Emergency**: if `block.timestamp >= closeTime + 3 days` and not settled, first caller cancels; every bidder pulls
   full ticket. Once cancelled, `requestReveal`/`settle` revert.

## State machine

`phase()`:
- `0` Open (`now < closeTime`, not cancelled)
- `1` Closed, reveal not requested (`now >= closeTime`)
- `2` Reveal requested, settlement pending
- `3` Settled + launched
- `4` Settled + failed
- `5` Cancelled (emergency)

## Storage (proxy)

- Config: `hub`, `creator`, `quoteToken`, `launchSalt`, `tokenName/Symbol/Meta`, `ticketUnits`, `reserveUnits`,
  `tickScale`, `ticketAmount`, `closeTime`.
- Public state: `bidCount`, `hasBid`, `indexOf`, `bidderAt`, `isWinner`, `claimed`, `winners[5]`, `revealRequested`,
  `settled`, `failed`, `launched`, `cancelled`, `distributionInitialized`, `clearingPriceUnits`, `clearingPrice`,
  `poolQuote`, `poolToken`, `token`, `pool`, `_revealHandles[6]`.
- Encrypted: `_b1.._b5`, `_l1.._l5` (`euint64`), `_bidOf` mapping.
- Guards: `_launching`, `_entered`.

## FHEVM behind a beacon proxy

`ZamaMultiChainConfig` sets the coprocessor config in its constructor. On a beacon proxy that constructor runs on the
implementation's storage, not the proxy's. `PentasealLauncher.initialize` therefore calls
`FHE.setCoprocessor(ZamaConfig.getCoprocessorConfig())` on the proxy before any FHE operation. `_initSlots()` then
creates trivial encrypted reserve−1/0 slot handles with `FHE.allowThis`. This is covered by live bids on chain 97.

## Contract size

With `via_ir`, solc 0.8.27, optimizer 800 runs: `PentasealLauncher` runtime 19,933 B (margin 4,643 B); factory runtime
4,992 B. The factory never embeds Launcher creation code; implementation is a constructor argument.

## No privileges

- No owner/admin in factory or Launcher.
- No pause, no upgrade of Launcher logic except the guardian-only beacon path on the factory (Flap guardian can
  retarget implementations of existing proxies, as Flap's examples specify). On testnet the factory is not enabled and
  the guardian has no practical path; still disclose.
- No withdraw of tickets or tokens; refunds/claims are pull-based and fixed by on-chain state.
- No arbitrary external calls except the configured Portal (launch/allowance) and token/quotes.

## Related docs

- [MECHANISM.md](MECHANISM.md) — exact economics, invariants, edge cases.
- [PRIVACY.md](PRIVACY.md) — threat model, data matrix, trust.
- [FLAP-INTEGRATION.md](FLAP-INTEGRATION.md) — Portal surface and integration checklist.
- [TESTING.md](TESTING.md) / [EVIDENCE.md](EVIDENCE.md) — tests and live receipts.
- [MAINNET-READINESS.md](MAINNET-READINESS.md) / [LIMITATIONS.md](LIMITATIONS.md) — honest blockers.
