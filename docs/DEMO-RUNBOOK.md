# Demo runbook

Everything here is **BSC testnet (chain 97)** only. No real funds. Never commit `.secrets/`.

## 0. What you need

- Node 24 (or 22+) and Foundry (`forge`, `cast`).
- A deployer wallet with tBNB for gas + `0.005 tBNB` Portal salt fee per round.
- Bidder wallets with a little tBNB for gas. Official test USD is freely mintable (`0x190C989D…0157`).
- `.secrets/deployer.key` and `.secrets/w0.key` … `w9.key` (or change the keys passed to scripts).
- Zama SDK relayer access for browser/node FHE encryption and public decryption.

## 1. Contracts

```bash
cd contracts
forge build
forge test
```

## 2. Deploy factory

```bash
cd ../scripts
node deploy.mjs            # writes deployments/97.json
```

## 3. Token metadata (optional)

Upload an image + metadata to Flap's upload API:

```bash
node upload-meta.mjs --image ../submission-assets/logo.png
# prints metadata CID; pass it as META
```

## 4. Create a round via real Flap Portal

```bash
LABEL=flagship NAME=Pentaseal SYMBOL=PSEAL \
META=bafkrei… CLOSE_IN=1500 node create-round.mjs
```

This calls `Portal.newLauncher(factory, data)` with `0.005 tBNB`, mines a `0x7777` token salt, and stores the
Launcher in `deployments/97.json`. `closeTime` is unix seconds; bid before it.

## 5. Seal encrypted bids

```bash
LABEL=flagship BIDDERS="w0:900,w1:800,w2:700,w3:650,w4:600,w5:550,w6:500,w7:450,w8:400,w9:350" node bid.mjs
```

Each bidder mints test USD if needed, approves the Launcher for the ticket, encrypts `euint64` with Zama SDK, and calls
`bid(handle, proof)`. Script logs are in `deployments/bid-run*.log`; **bid prices stay in `.secrets/bids-<label>.json`**
and are not copied to the public deployments file.

## 6. Close → reveal → settle

Wait until `block.timestamp >= closeTime`, then:

```bash
LABEL=flagship node keeper.mjs
```

Keeper flow:
1. `requestReveal()` (anyone) — marks exactly 6 handles publicly decryptable.
2. `sdk.decryption.decryptPublicValues(handles)` — KMS returns clear values + proof.
3. `settle(abiEncodedClearValues, proof)` with explicit `gas: 15,000,000` — verifies KMS proof, validates indices,
   records winners, calls real `Portal.launchTaxTokenV2`.

Expected flagship clear values `[600, 1, 2, 3, 4, 5]` for bids 900..350. Clearing price 600 test USD/lot;
poolQuote 3,000 test USD; poolToken 500,000 PSEAL.

> Gas note: always give `settle` at least ~10M gas (keeper passes 15M). `LaunchOutOfGas` protects wallets that
> estimate against a caught low-gas Portal revert, but explicit gas is still recommended.

## 7. Claims

```bash
LABEL=flagship node claim.mjs
```

Winners get 100,000 PSEAL + 400 test USD refund each; losers get 1,000 test USD refund. Calls are permissionless for
each bidder (msg.sender must be the bidder).

## 8. Evidence & app config

```bash
LABEL=flagship node evidence.mjs      # read-only snapshot incl. gas, HCU, pool reserves, LP burned, claims
node sync-app-config.mjs             # copies public facts into app/src/config/97.json (no prices)
cd ../app && NEXT_PUBLIC_BASE_PATH=/pentaseal-flap npm run build
```

## 9. Failure paths (if a round fails)

- `P < reserve` or invalid indices → `settle` marks failed; `claim()` returns full ticket.
- Portal launch reverts with enough gas → caught; same failed state and refunds.
- KMS/relayer stalled past `closeTime + 3 days` → anyone calls `emergencyRefund()` (sets cancelled), bidders pull full ticket.
- First live round (`rounds.failed-gas-test` in `deployments/97.json`) hit the gas-estimation catch; refunds were claimed
  live. Use it to inspect failure behaviour.

## 10. App local preview

```bash
cd app
npm run dev         # set NEXT_PUBLIC_BASE_PATH="" for localhost root
# or
NEXT_PUBLIC_BASE_PATH=/pentaseal-flap npm run build && npx serve out
```

Routes: `/` live dashboard, `/bid/?launcher=0x…`, `/launch/`, `/proof/`.
