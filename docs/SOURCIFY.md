# Sourcify verification (chain 97)

Verified 2026-12-22 via `forge verify-contract --verifier sourcify --verifier-url https://sourcify.dev/server` and checked
with `GET https://sourcify.dev/server/v2/contract/97/{address}`.

| Contract | Address | Sourcify |
|---|---|---|
| `PentasealLauncher` implementation | `0xb309c7bd95c9fe4afea4a1be403d0fa38956d6ed` | [`match`](https://sourcify.dev/#/lookup/0xb309c7bd95c9fe4afea4a1be403d0fa38956d6ed) — creationMatch `match`, runtimeMatch `match`, verifiedAt 2026-12-22T06:48:09Z |
| `PentasealFactory` | `0x7cc935c71a54a77ad25352a9d57f2b6b9a869465` | [`match`](https://sourcify.dev/#/lookup/0x7cc935c71a54a77ad25352a9d57f2b6b9a869465) — creationMatch `match`, runtimeMatch `match`, verifiedAt 2026-12-22T06:48:40Z |

- The flagship Launcher `0x072593DFD5C17F29fc41b2534d94d18f919aad48` is a solady beacon proxy deployed by the factory,
  not a standalone verified source unit; its implementation is the verified `PentasealLauncher` above. The beacon
  `0xe1bF4B6Eef227D7cc30BC651d74d383e98255D04` is solady `UpgradeableBeacon`.
- The first (failed-gas-test) deployment's contracts were superseded and not submitted to Sourcify; its evidence is kept
  in `deployments/97.json` under `history.v1` / `rounds.failed-gas-test`.

**Scope note:** Sourcify match verifies that the deployed bytecode matches the published source and compiler settings.
It is not an audit, not a KMS proof, and not a security guarantee.
