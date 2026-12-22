# Flap Pool Launch integration

This document maps every Flap surface Pentaseal touches, what was checked on chain, and what remains mainnet-gated.

## Pinned references

- Flap docs: Build on the Pool Launch Protocol, Basic Mechanism, Launch Tokens, Deployed Contract Addresses (read 22 Dec 2026).
- Flap example repo: `flap-sh/FlapPoolLaunchVaultExample` @ `29334f6` (`src/flap/` copied verbatim into `contracts/src/flap/`).
- Portal (BNB Chain + Testnet): `0x000042108465206185A077Edc3F3fd2b49060000`; version `v1.3.0` on testnet at snapshot.
- Tax token implementation for vanity prediction: `0x7777c57ff7dc441c1715b2e36fa581c48B782222`, suffix `0x7777`.
- Salt lock fee: `0.005 tBNB` on chain 97.

## Surfaces implemented

| Flap surface | Pentaseal implementation |
|---|---|
| `LauncherFactoryBase` (`lf-v1`) | `PentasealFactory` inherits the base. `newLauncher` is `onlyHub` (factory constructor takes hub/guardian to match the reference test pattern). `factorySpecVersion()` returns `"lf-v1"` from the base. `launcherDataSchema()` describes the 9 fields of `LaunchConfig` in exact ABI order. `upgradeVaultImplementation` is guardian-only and retargets a solady `UpgradeableBeacon`. |
| `newLauncher` flow | Anyone calls `Portal.newLauncher(factory, data)` with `0.005 tBNB`. Portal calls `factory.newLauncher(creator, data)`. Factory deploys a deterministic ERC-1967 beacon proxy using the launch salt and calls `PentasealLauncher.initialize{value: msg.value}`. |
| Salt lock | `PentasealLauncher.initialize` checks `msg.value == IPortal(hub).SALT_LOCK_FEE()` and calls `Portal.lockSalt{value: fee}(salt, 0)` from the Launcher itself, so the Portal records `locker == Launcher`. Proxy creation and initialization happen atomically in the Portal call. |
| Vanity suffix | Salt is mined off-chain against `ClonesUpgradeable.predictDeterministicAddress(tokenImpl, salt, portal)` until the predicted token address ends in `0x7777`. Scripts `mine-salt.mjs` and browser `LaunchConsole` use the equivalent EIP-1167 CREATE2 init code. |
| Launcher description | `PentasealLauncher` inherits `LauncherBase` and implements `_description()` returning `LauncherDescription`; `description()` emits the v1 JSON via `LauncherHelper.toJson` with all 10 keys (`v,name,symbol,quoteToken,targetRaise,poolTokenRatio,titleZh,titleEn,summaryZh,summaryEn`). The Portal copies it into `FlapNewLauncherCreated`; our live creation log verified the full JSON. Target raise is `5 × reserve × tickScale` (1,500 test USD), ratio `5e17`. |
| `LaunchExtensionHelper` creator | `p.extensionID, p.extensionData = LaunchExtensionHelper.encodeCreator(creator)`; real Portal launch event records the human creator (deployer) instead of the Launcher contract. |
| `launchTaxTokenV2` | Called from the Launcher in `settle()` after KMS proof validation. Parameters: `totalSupply=1,000,000e18`, `poolToken=500,000e18`, `poolQuote=5 × clearingPrice`, `dexId=0`, `quoteToken` = configured quote (official test USD live), `creatorBuyQuote=0`, `commissionReceiver=0`, `antiSniperMode=0`, `exemptWindow=0`, `exemptAddrs=[]`. |
| Fee slots | 10% DEFLATION (`1000`), 15% LP_BPS (`1500`), 75% DIVIDEND (`7500`); dividend token `address(0)` = quote token; `minimumShareBalance = TOTAL_SUPPLY / 1000 = 1,000e18` (0.1% cap). Same shape as Flap's `MintLauncher` reference. |
| `Distribution(EXPLICIT)` / `IStrategy` | `target = EXPLICIT`, `strategy = Launcher`, `amount = 500,000e18`, `configData = ""`. Portal approves the Launcher for `amount` and calls `initializeDistribution`; Launcher accepts only `msg.sender == hub` while `_launching`, only once, only the exact amount, and pulls via `safeTransferFrom`; emits `FlapDistributionInitialized`. |
| Quote tokens | Portal `launchQuoteConfig(0, quote)` checked at creation and `quoteTokenCreationDisabled` checked. Live quote: official test USD `0x190C989D5665a0e404B444b53CAE9AbCfb600157` (18 dec, price $1, enabled). Native BNB supported via `quoteToken = address(0)` (fork-tested, not used live). ERC-20 path resets allowance to 0, approves the exact `poolQuote`, verifies allowance is fully consumed after launch, and resets after a caught revert. |
| Floors | With 50% pool (`totalSupply/poolToken = 2`): creation floor $1,500, graduation floor $3,000 at multiplier 1x. Live flagship: 5 × 600 test USD = 3,000 poolQuote → creation passed and token marked graduated. |
| Portal creation gate (testnet vs mainnet) | On mainnet the Portal requires the factory to be enabled by Flap after audit. On testnet the Portal allows Launcher creation/launch through an unopened factory; verified by the fork probe and by the live flagship creation/launch. We do not claim mainnet enablement. |

## On-chain tests performed

- **Live Portal creation**: `Portal.newLauncher(factory, data)` returned the Launcher event with the canonical JSON description and locked the salt to the Launcher.
- **Live Portal launch**: `settle` called `launchTaxTokenV2` and succeeded (receipt in [EVIDENCE.md](EVIDENCE.md)); token address ends `0x7777`, V2 pool seeded, LP burned, Pool Launch fee slots applied.
- **Probe (fork of live testnet state)**: an unopened `MintLauncherFactory` created a Launcher and completed a launch on the real Portal bytecode even while creation was paused. Script: `FlapPoolLaunchVaultExample/test/launcher/UnopenedFactoryProbe.t.sol` (research clone), establishing that testnet factory enablement is not required for this prototype.
- **First live round**: KMS proof verified and decoded exactly; Portal launch failed inside `try/catch` because wallet gas estimation simulated the caught revert path and supplied too little gas. Fix: `LaunchOutOfGas` guard when `gasleft() < 400_000` after a caught Portal failure, so `eth_estimateGas` raises the limit; keepers/UI also pass explicit 15M gas. The failed round was fully refunded live through the same `claim()` path. This is retained in `deployments/97.json` under `rounds.failed-gas-test` and documented as evidence of fail-closed refunds.

## What Flap did not enable/testnet-only

- Flap mainnet factory audit/enablement: required before mainnet. Not requested/performed in this hackathon build.
- Custom UI binding on Flap website: not registered; our own app is the creation/bid surface. The default form can read `launcherDataSchema()`.
- Flap TokenDock/vault allocation: not used; the Launcher is the `EXPLICIT` strategy.
- Any hidden fees or token launch outside Portal: none.

## Mainnet checklist for Flap

1. Confirm mainnet quote pair to use (native BNB or enabled ERC-20) and its current USD price/floor.
2. Ask Flap to audit `PentasealFactory` + `PentasealLauncher` (and agree floor multiplier); address any findings.
3. Have Flap enable the factory on the Portal; optionally register UI artifact (our creation page / launcher page).
4. Wait for Zama FHEVM on BNB Chain mainnet and verify coprocessor/KMS addresses in `ZamaConfig` for chain 56.
5. Re-run fork + live canary launch; only then open public rounds. See [MAINNET-READINESS.md](MAINNET-READINESS.md).
