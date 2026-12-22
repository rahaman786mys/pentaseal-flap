# Privacy & threat model

**Claim:** during bidding, no one can learn any bid value; after settlement, only the clearing price (a value, not a
wallet-linked bid) and the five winning wallet addresses become public. Losing bids and winners' maximum bids above the
clearing price are never decrypted.

**Non-claims:** this is not anonymity, not a mixer, not Sybil resistance, not private post-launch trading or balances,
and not an independent audit of Zama or Flap. Wallet addresses, timing, ticket transfers, bid count and claims are public.

## What each party can see

| Party | Sees | Does not see |
|---|---|---|
| Public observer / indexer | ticket amount, addresses, bid count and timing, win/lose claims, clearing price P, winner addresses and 100k allocations, token/pool state, contract bytecode | bid prices, top-1..4 slot values, winner max bids above P, losing bids |
| Other bidder | same public data + own bid via `bidOf` ACL | every other bid value, their own final placement until settle |
| Creator | same public data | bid values (no special ACL) |
| Validator / sequencer | transactions, ciphertext handles, calldata proofs | plaintext bids (FHE ciphertext; ordering affects only the disclosed tie rule) |
| Zama FHEVM coprocessor | ciphertexts and homomorphic operation traces | plaintexts (threshold FHE model; see trust) |
| Zama KMS | the six plaintexts requested for public decryption: `_b5, _l1.._l5` | all other bid handles; never decrypts losing bids |
| Flap Portal / public | launch params, quote, pool state, distribution callback; winning addresses & allocations; P | bid values (Portal never reads Launcher internals) |
| Launcher contract (FHEVM) | handles and ACL rights | plaintext; it computes `gt/le/select` only on ciphertext handles |

## Data matrix

| Data | During bidding | After settlement | Decryptable by |
|---|---|---|---|
| Bid price per lot | FHE ciphertext handle; `bidOf` own-handle ACL | Never decrypted, unless the value equals P as a single public number | No one (FHE computation only) |
| Encrypted top-5 slots (`b1..b5`, `l1..l5`) | Handles; ACL this-contract only | Only `_b5` and `_l1.._l5` are made publicly decryptable and verified by KMS proof in `settle` | KMS → on-chain proof → everyone |
| Ticket | Fixed 1,000 test USD, identical for all wallets | Public | Everyone |
| Bidder addresses, timing, tx count | Public chain data | Public | Everyone |
| Clearing price P | Does not exist yet | Public in `settle`/`Settling` event | Everyone |
| Winning indices/addresses | Encrypted (`_l1.._l5`) | Public: five addresses, one lot each | Everyone |
| Winner allocations | — | 100,000 Flap tokens each; public ERC-20 balances | Everyone |
| Losing bids | Encrypted | Never decrypted | No one |
| Winner bids above P | Encrypted | Never decrypted | No one |
| Token/pool/trades/claims/refunds | — | Public ERC-20, DEX, tx data | Everyone |
| KMS proof | — | `settle` calldata + `PublicDecryptionVerified` event | Everyone (verifies authenticity) |

## FHE flow and ACLs

1. Browser encrypts the bid as `euint64` (`sdk.encrypt`) bound to `(Launcher, bidder)`; returns handle + input proof.
2. `FHE.fromExternal` validates the proof. Ciphertext is computed under FHEVM ACL by the chain's FHEVM host.
3. `v = select(le(bid, ticketUnits), bid, 0)`; then top-5 insertion with branchless `gt` and `select`; updated slot
   handles are `FHE.allowThis` for the Launcher.
4. `_bidOf[msg.sender] = v` with `FHE.allow(v, msg.sender)` so a bidder can decrypt only their own bid using the Zama SDK.
5. At close, `requestReveal` calls `FHE.makePubliclyDecryptable` on exactly six handles and stores them in
   `_revealHandles`; it cannot be called twice.
6. `settle` builds the handle list from storage (not caller input), calls `FHE.checkSignatures` (KMS threshold signatures
   verified by `KMSVerifier` on chain 97), decodes six `uint64` values, and validates them before launching.

## Side channels and limits

- **Not anonymous:** addresses and timing link bids to wallets; ticket transfers and claims are public; a fresh wallet
  can improve unlinkability but L1-level graph analysis remains possible. No mixnet, no stealth addresses, no relayer.
- **Ticket is uniform but visible:** all bidders pay the same 1,000 test USD, so ticket amounts say nothing about the
  intended bid. Each bidder must separately mint/approve test USD on testnet (public, free, no value).
- **Tie rule:** earlier submitted bid keeps the higher slot for equal prices. This is public and can influence timing,
  but not value privacy.
- **Small bid domain:** integers 1..1000. Hash-based commit-reveal is brute-forceable over this domain; FHE is not — an
  observer holding the ciphertext cannot enumerate. The KMS does not decrypt individual losing bid handles.
- **Winner list public at settlement:** needed to settle ERC-20 claims trustlessly. Public sees who won and what they
  claimed; they do not learn what winning bidders were willing to pay above P.
- **Zama threshold trust:** the FHEVM coprocessor computes on ciphertext under the threshold model; no single party should
  see plaintext. KMS signers verify public decryption; if the threshold is compromised, confidentiality could fail. This
  is infra trust, not a code-audit claim.
- **Relayer metadata:** the Zama relayer/web SDK is used for encryption proofs and public decryption; request metadata
  (IP/UA) is outside the contract privacy boundary. We do not claim network anonymity.
- **No privacy after launch:** Flap token is a standard public ERC-20 on a public DEX, with public balances/trades; no
  vault/stealth claims were added.
- **Testnet only:** official test USD is free-mintable and has no value. Token and FHE host are testnet; no real funds.

## Why FHE is load-bearing (not decorative)

If bid values were public, copy-bidders and snipers could react in real time; if they were sealed with
commit–reveal, the reveal phase would publish the complete order book, including losing bids, and introduce non-reveal
slashing/last-revealer games. A trusted operator could see all bids. FHE is the only way here for the contract itself to
rank demand and enforce the reserve while keeping every non-clearing bid sealed forever, with only the minimum
settlement disclosure protected by an on-chain KMS proof.

## Possible future privacy extensions (not implemented)

- Stealth-address claims or an ERC-5564/ERC-7984 private claim token for winners.
- Private post-launch reward vault attached as Flap VAULT fee slot, with nullifier claims.
- ERC-7984 confidential payment/refund token (requires a Flap-enabled quote pair and on-chain unwrap path).
- Private creator identity or ElGamal/stealth ticket deposits.
