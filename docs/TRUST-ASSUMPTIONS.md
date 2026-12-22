# Trust assumptions

| Component | Trusted for | Not trusted for / failure mode |
|---|---|---|
| **Zama FHEVM coprocessor (chain 97)** | Executing `fromExternal`, `le`, `gt`, `select`, `asEuint64` correctly on ciphertext; computing encrypted handles and ACL updates; not exposing plaintext | Threshold/implementation compromise could break bid confidentiality; availability. Testnet only. |
| **Zama KMS** | Correct threshold public decryption of the six handles marked public by `requestReveal`; signatures checked on chain by `checkSignatures` | If KMS stalls, settlement cannot proceed (emergency refunds after 3 days); if threshold compromised, more than the six handles could leak. KMS does not receive losing bid handles. |
| **Zama input verifier** | Input proofs bind ciphertext to `(Launcher, bidder)` and types | A verifier bug could allow forged ciphertext; no independent audit performed. |
| **Zama relayer / SDK** | Delivering ciphertexts/proofs and public decryption results; request metadata is outside on-chain privacy | Relayer downtime; metadata/IP not hidden. Fallback: scripts/keeper use direct node relayer or can be adapted. |
| **Flap Pool Launch Portal** | Creating tax token, seeds pool, burns LP, applies floors/fees, calls `initializeDistribution` exactly once with exact amount; enforces quote pair and salt lock | Portal/Flap governance upgrades (Portal is upgradeable by its admin); testnet quote config changes; Portal bugs not independently audited here. |
| **Flap guardian** | Can upgrade Launcher implementations via factory beacon only | Guardian could retarget implementation for existing/future proxies; on testnet factory is not enabled and guardian is Flap's canonical testnet guardian; no upgrade performed. |
| **Official test USD** | Standard 18-decimal ERC-20 with open `mint` for testnet; exact transfer/approve semantics | Test-only, no value; paused/blacklist behavior is trivial/irrelevant on testnet. Mainnet quote must be re-evaluated. |
| **RPC providers** | Returning consistent chain-97 reads; writes broadcast | Multiple public RPCs used with fallback; stale nodes/rate limits handled by retries. |
| **Keeper / script wallets** | Holding testnet keys locally in `.secrets`; sending typed txs; no bid-price leak in public deployment file | Local machine compromise; testnet-only keys, no value. |
| **Creator** | Choosing name/symbol/meta and fixed round timing; cannot access tickets or bid values | Could create misleading token metadata; no special privileges in the Launcher. |

## Invariants verified by code/tests

- No admin/owner/withdraw in Launcher; no function can move tickets/tokens except `settle` launch, `claim`, `emergencyRefund`.
- Only Portal can invoke `initializeDistribution`, only during `_launching`, only once, only exact 500,000 tokens.
- `_revealHandles` are set only in `requestReveal` and checked as the exact handle list in `settle`.
- Top-5 slots are only written by `bid` and initialized to reserve−1 / 0.
- Settlement failure (invalid values, below reserve, Portal revert) always makes full ticket refunds available; no launch then.
- Success settlement moves exactly `5 × clearingPrice` quote and 500,000 tokens; the rest stays for refunds/claims.
