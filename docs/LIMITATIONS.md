# Limitations & honest disclosures

1. **Testnet prototype only.** BSC testnet chain 97, official free-mintable test USD quote; tokens have no value. No mainnet deployment or Flap enablement.
2. **No independent audit.** Internal tests only; see [MAINNET-READINESS.md](MAINNET-READINESS.md).
3. **Not anonymous / not a mixer.** Bidder addresses, timing, ticket transfers, claims, clearing price, and the five winner addresses/allocations are public. A bid's value stays sealed; the bidder does not.
4. **Not Sybil-resistant.** One actor can operate several winning wallets (top five distinct bidders); every wallet needs a full ticket.
5. **Fixed five lots, 100% uniform ticket, fixed 50/50 pool split.** A round cannot change lot count, lot size, supply, or fee preset. One wallet can win at most one lot.
6. **Ticket and reserve are configured per Launcher.** The creation UI uses 1,000 test USD ticket / 300 test USD reserve, but the contract accepts arbitrary in-range values subject to Portal quote availability; a badly configured round can fail at launch (refunds then apply). `settle` checks Portal floor outcomes only through Portal's response.
7. **Test USD quote only live.** Native BNB quote is unit-tested via the mock Portal; not executed live because test tBNB was not needed/funded for a full raise. The contract supports native BNB (`quoteToken=address(0)`) and any Portal-enabled 18-decimal ERC-20 quote.
8. **Trading taxes/fees apply after launch.** Opening pool ratio = clearing price before taxes/fees; effective swap execution differs. Post-launch trading/tax collection/dividend distribution were not exercised in the flagship evidence beyond launch state.
9. **FHE trust.** Zama FHEVM coprocessor threshold, KMS threshold, input verifier, ACL, relayer availability and public-decryption latency are trusted/assumed. On chain 97 the live KMS proof worked; a stalled KMS can be bypassed only by the 3-day emergency refund.
10. **Gas estimation gotcha (documented live).** `settle` catches Portal launch reverts to fail closed. Because a low-gas simulation can also be caught, the catch reverts with `LaunchOutOfGas` when remaining gas < 400k, and keeper/console pass explicit gas (15M). The first live round failed because of this before the fix; all tickets were refunded live. See [EVIDENCE.md](EVIDENCE.md).
11. **One bid per address; no bid replacement/cancel.** An invalid bid (> ticket) is sanitized to zero and still refunded as a loser on success/failure; it cannot win.
12. **Tie handling.** Equal bids keep the earlier-submitted bid ahead (strict `>`). This is public and deterministic.
13. **No private claims.** Winners and allocations are public at settlement and claimed as standard ERC-20 transfers. No stealth addresses, ERC-7984 claim token, or private rewards vault.
14. **Factory beacon upgrade.** Factory `upgradeVaultImplementation` is callable only by the guardian configured at deployment (Flap testnet guardian in live deployment). No upgrade was performed. The factory has no owner/admin otherwise.
15. **Pin the testnet state.** Chain 97 FHEVM host/Portal state can change; evidence is tied to recorded blocks/tx hashes in [EVIDENCE.md](EVIDENCE.md).
