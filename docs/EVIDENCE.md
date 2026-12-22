# Live evidence — BSC Testnet (chain 97)

**Snapshot:** 2026-12-22 (UTC). Raw data: `deployments/97.json`, `deployments/evidence-flagship.json`.
**Scope:** testnet prototype, official test USD only (no real value), not audited. All hashes below were broadcast to
BSC testnet; every listed receipt has status `1` (success). Explorer base: `https://testnet.bscscan.com/tx/`.

## 1. Deployed contracts (flagship factory)

| Contract | Address | Tx |
|---|---|---|
| `PentasealLauncher` implementation | [`0xb309c7bd95c9fe4afea4a1be403d0fa38956d6ed`](https://testnet.bscscan.com/address/0xb309c7bd95c9fe4afea4a1be403d0fa38956d6ed) | [`0x95d84c51…426fc`](https://testnet.bscscan.com/tx/0x95d84c51ff2e9a02a970f4b2d09d4c84f851609c7275b3b3d27b178b67d426fc) |
| `PentasealFactory` (`lf-v1`) | [`0x7cc935c71a54a77ad25352a9d57f2b6b9a869465`](https://testnet.bscscan.com/address/0x7cc935c71a54a77ad25352a9d57f2b6b9a869465) | [`0x1c5c10a9…b25a4`](https://testnet.bscscan.com/tx/0x1c5c10a9509a70dbcea4b24deb5c046171826fca5581e67c385d16fb265b25a4) |
| Beacon (solady `UpgradeableBeacon`, owner = factory) | [`0xe1bF4B6Eef227D7cc30BC651d74d383e98255D04`](https://testnet.bscscan.com/address/0xe1bF4B6Eef227D7cc30BC651d74d383e98255D04) | created inside factory deployment |
| Flap Pool Launch Portal (official) | [`0x000042108465206185A077Edc3F3fd2b49060000`](https://testnet.bscscan.com/address/0x000042108465206185A077Edc3F3fd2b49060000) | pre-existing |
| Official test USD quote | [`0x190C989D5665a0e404B444b53CAE9AbCfb600157`](https://testnet.bscscan.com/address/0x190C989D5665a0e404B444b53CAE9AbCfb600157) | pre-existing |

Factory readback at deployment: `factorySpecVersion = "lf-v1"`, `hub = Portal`, `guardian = 0x00004d58…0000`,
`beaconImplementation = implementation`.

## 2. Flagship round — real Flap creation

| Field | Value |
|---|---|
| Launcher (created by Portal) | [`0x072593DFD5C17F29fc41b2534d94d18f919aad48`](https://testnet.bscscan.com/address/0x072593DFD5C17F29fc41b2534d94d18f919aad48) |
| `Portal.newLauncher` tx | [`0x1a792a44a492fbc612b37d66a8df6eb17bf9564dd90ae634ba1ef8042342c59e`](https://testnet.bscscan.com/tx/0x1a792a44a492fbc612b37d66a8df6eb17bf9564dd90ae634ba1ef8042342c59e) (block 149910809, gas 1,011,319) |
| Creator | `0xFAe501de460a3e4E9fa69af3301f42b279494f14` (deployer; Portal event `FlapNewLauncherCreated` records it) |
| Salt (locked by Launcher) | `0x450062102306696b35ecad486cb20ce62f776fb28d5f20d95f770c20092c9266` |
| Predicted + launched token | `0xA85Ff926c152383C344e5eD0Cf6b961da4437777` (ends `0x7777`) |
| Description JSON in Portal event | `{"v":1,"name":"Pentaseal","symbol":"PSEAL","quoteToken":"0x190c989d5665a0e404b444b53cae9abcfb600157","targetRaise":"1500000000000000000000","poolTokenRatio":"500000000000000000","titleZh":"五封标拍卖发射","titleEn":"Five sealed lots","summaryZh":"五个等额份额，统一暗标竞价。固定保证金；第五高价清算；多数投标永久保密。","summaryEn":"Five equal lots. One fixed ticket. Bids are FHE-sealed and stay secret; the fifth-highest bid sets one clearing price, the pool opens at that price via Flap, and losing bids are never revealed."}` |
| Round config | ticket 1,000 test USD; reserve 300 test USD/lot; supply 1,000,000; `closeTime` 1797921751 (2026-12-22 06:42:31 UTC); quote price $1 |
| Meta CID | `bafkreiee6ulu4re2cpeyknof2jr76by4sfceebu24bwq5pn5ybpjn4xgfq` (uploaded via `https://funcs.flap.sh/api/upload`) |

## 3. Ten encrypted bids (all real Zama FHEVM input proofs)

Each bidder is an independent burner wallet. **Bid values are intentionally NOT in public evidence**; they exist only in
local `.secrets/bids-flagship.json` for demo operation. On chain, only opaque ciphertext handles are stored.

| Bidder | Address | Bid tx (receipt status 1) | Block | Gas |
|---|---|---|---|---:|
| w0 | `0xF6D01cE0Cd8F5F49bF2F362EF1cA9bc9cA87CbFC` | [`0xe4ce35179c3f22295cc5d443b131d694b4a08a8f4369c93f1f4a42d3658d7d45`](https://testnet.bscscan.com/tx/0xe4ce35179c3f22295cc5d443b131d694b4a08a8f4369c93f1f4a42d3658d7d45) | 149910890 | 1,325,051 |
| w1 | `0xb9BB354E7371914F49907b7Aa051E0e961670641` | [`0x2ee3a20cb2c6d255ecb064258b1562f966a496b0f6416144d4cde999965f0a33`](https://testnet.bscscan.com/tx/0x2ee3a20cb2c6d255ecb064258b1562f966a496b0f6416144d4cde999965f0a33) | 149910919 | 1,323,939 |
| w2 | `0xA4e489a028136667B0571f48468EcA9C4E74E476` | [`0xc766e1ac7d40bc1b43ae839da6bd7fa1a39aa64a12f5c04f29cd954f28cfb4f0`](https://testnet.bscscan.com/tx/0xc766e1ac7d40bc1b43ae839da6bd7fa1a39aa64a12f5c04f29cd954f28cfb4f0) | 149910957 | 1,323,971 |
| w3 | `0x8Db24bC6f494301A21b6d5c1e118aB7d63f27286` | [`0x91c8e2adb2bb3a6d81c067f21d41a4166563e05faee0b697b513c1cd935e838c`](https://testnet.bscscan.com/tx/0x91c8e2adb2bb3a6d81c067f21d41a4166563e05faee0b697b513c1cd935e838c) | 149911008 | 1,323,963 |
| w4 | `0x256583f4693e7a110D69BcA6b8Ab72d19946f1E6` | [`0xfb598627320d0d90f56203b0b349b8f4c64fc09a3756e8ea5b3adc8d99d2dbe9`](https://testnet.bscscan.com/tx/0xfb598627320d0d90f56203b0b349b8f4c64fc09a3756e8ea5b3adc8d99d2dbe9) | 149911029 | 1,323,975 |
| w5 | `0xc25E4aACdd6987FF647506f0e3775b11Dc975BfF` | [`0x9f67f71f77bcf404721c0f913fc8107bf2d6a807dc28c54df9be1e2ff27bbed6`](https://testnet.bscscan.com/tx/0x9f67f71f77bcf404721c0f913fc8107bf2d6a807dc28c54df9be1e2ff27bbed6) | 149911051 | 1,323,975 |
| w6 | `0x9043Fa8DB73c8B1120B77BE52242b344E2903CB7` | [`0xa0ecfb5d2d4ded13de1d5296ae5452221a257548bed79831a4f0478a92e893b3`](https://testnet.bscscan.com/tx/0xa0ecfb5d2d4ded13de1d5296ae5452221a257548bed79831a4f0478a92e893b3) | 149911081 | 1,323,951 |
| w7 | `0xC7A06b062ECDAFD29bA3d4Ec8601aca895C83d0f` | [`0xf229971d060fb043267b211e17c72f28fc3ca9d92bf57601941b598aed0cfeaf`](https://testnet.bscscan.com/tx/0xf229971d060fb043267b211e17c72f28fc3ca9d92bf57601941b598aed0cfeaf) | 149911120 | 1,323,915 |
| w8 | `0xe4c14de4842D04667CaaB8AA1aD1ef5394f506c3` | [`0x9047fbca3c86e0e7f2c45a2caabc6957ef8b1359f09910431eecb51b4efaf79d`](https://testnet.bscscan.com/tx/0x9047fbca3c86e0e7f2c45a2caabc6957ef8b1359f09910431eecb51b4efaf79d) | 149911151 | 1,323,963 |
| w9 | `0x006338f28E6cd0165DF635e799ED4d7Ccc58C549` | [`0xfa4490ae8adf47b151cbaa30e1d2e958ea4ef388204e2fdfab00dce4df68a4ee`](https://testnet.bscscan.com/tx/0xfa4490ae8adf47b151cbaa30e1d2e958ea4ef388204e2fdfab00dce4df68a4ee) | 149911182 | 1,323,951 |

Mint + approve transactions for each bidder exist in their wallet histories; approvals were exact `ticketAmount` to the
Launcher. `bidCount() == 10` before close. One bid per wallet enforced on chain.

## 4. Reveal and settlement — KMS proof over six stored handles

| Step | Tx / value |
|---|---|
| `requestReveal()` tx | [`0xd4d5913513d367e1d914280d0a02adab2bf10fbb01012966f9ae872be320d86d`](https://testnet.bscscan.com/tx/0xd4d5913513d367e1d914280d0a02adab2bf10fbb01012966f9ae872be320d86d) (block 149914160, gas 425,300) |
| `revealHandles()` (stored on chain) | `0x61437f40…610500`, `0x837d7954…610500`, `0x2fd7d4b2…610500`, `0xcd08e748…610500`, `0xb3698434…610500`, `0x607d7425…610500` |
| KMS public decryption result | `[600, 1, 2, 3, 4, 5]` = clearing price **600 test USD/lot**, five winning indices |
| `settle(clearValues, proof)` tx | [`0x03ed70066ffb795171024e5beaaa58a79d32880befd5e68bb47e738676c3a622`](https://testnet.bscscan.com/tx/0x03ed70066ffb795171024e5beaaa58a79d32880befd5e68bb47e738676c3a622) (block 149914173, gas **5,271,804**) |
| `PublicDecryptionVerified` | emitted by FHEVM KMS verifier path inside `settle` (verifier contract + six handles + encoded clear values) |
| State after | `phase = 3`, `settled = true`, `failed = false`, `launched = true`, `clearingPriceUnits = 600`, `clearingPrice = 600e18`, `poolQuote = 3,000e18`, `poolToken = 500,000e18` |

Full handles: `0x61437f40934191b3a4217cdcb6282c198233b47bf9ff00000000000000610500`,
`0x837d795431740db0bb5076e43c970bb8b20672cbe4ff00000000000000610500`,
`0x2fd7d4b2ff30943047482c42d58474c9c68ff42c96ff00000000000000610500`,
`0xcd08e748e58dafc8850bb5c06251b10e1fa2ad410dff00000000000000610500`,
`0xb3698434e741ecb874216aef59a06e01b1cd32b863ff00000000000000610500`,
`0x607d7425f73a808d01eee1cc2549a0b9a1a61a7fa7ff00000000000000610500`.

## 5. Real Flap Pool Launch result

| Item | Value |
|---|---|
| Token | [`0xA85Ff926c152383C344e5eD0Cf6b961da4437777`](https://testnet.bscscan.com/address/0xA85Ff926c152383C344e5eD0Cf6b961da4437777) — `Pentaseal` / `PSEAL`, 18 decimals, totalSupply `1,000,000e18`, address ends `0x7777` |
| Pool (PancakeSwap V2 pair, factory `0x6725F303…7a17`) | [`0x5a1e6C19484Ca059e561400558897Fa69cddA1e4`](https://testnet.bscscan.com/address/0x5a1e6C19484Ca059e561400558897Fa69cddA1e4) |
| `token0` | Official test USD `0x190C989D5665a0e404B444b53CAE9AbCfb600157` |
| `token1` | PSEAL `0xA85Ff926c152383C344e5eD0Cf6b961da4437777` |
| Reserves | **3,000 test USD** (reserve0) / **500,000 PSEAL** (reserve1) |
| LP total supply | `38,729,833,462,074,168,851,792` |
| LP at `0x…dEaD` | `38,729,833,462,074,168,850,792` |
| LP at `0x0` (minimum liquidity) | `1,000` |
| LP burned | **true** (`dead + zero == totalSupply`, 100% of LP) |
| Portal event | `FlapDirectLaunched` with token, kind 0, creator `0xFAe5…4f14` (creator extension), salt `0x4500…9266` |
| Launcher balances after claims | quote `0`, token `0` (fully distributed) |

Opening ratio = `3,000 / 500,000 = 0.006 test USD per PSEAL` = `600 / 100,000` = clearing price per lot. Before
trading taxes/fees (fee slots: 10% deflation, 15% LP, 75% dividends; 3%/5% buy/sell tax; 30d; anti-farmer 1d).
No post-launch trading, tax collection, or dividend distribution was executed in this test.

## 6. Claims — winners and refunds (all 10 wallets claimed)

One `claim()` for everyone. Winners: 100,000 PSEAL + 400 test USD refund (`1,000 − 600`). Losers: full 1,000 test USD.

| Bidder | Address | Winner? | Final PSEAL | Final test USD after claim | Claim tx | Block | Gas |
|---|---|---|---:|---:|---|---:|---:|
| w0 | `0xF6D01…CbFC` | yes | 100,000 | 400 | [`0x15a12ed4…f975c`](https://testnet.bscscan.com/tx/0x15a12ed4cb47a3e9cc76b882b6b21b288790adced5d674783cfbb3f9311f975c) | 149914195 | 238,594 |
| w1 | `0xb9BB35…0641` | yes | 100,000 | 400 | [`0xc05c7aa4…6e08`](https://testnet.bscscan.com/tx/0xc05c7aa42cb631ee459dde72d5c91b3617c55594512103a6b0f887d49b4c6e08) | 149914206 | 221,494 |
| w2 | `0xA4e489…E476` | yes | 100,000 | 400 | [`0x42249851…2596`](https://testnet.bscscan.com/tx/0x42249851bf9e7669f2e45206e4b94e1a795c1b252e604e2f879a6b0b96f02596) | 149914217 | 221,494 |
| w3 | `0x8Db24b…7286` | yes | 100,000 | 400 | [`0x0660f508…3e3f`](https://testnet.bscscan.com/tx/0x0660f508aab3a02e3e059393bf0cd3c9068e23668e6dfebc0e64ac0f08eb3e3f) | 149914229 | 221,494 |
| w4 | `0x256583…6f1E6` | yes | 100,000 | 400 | [`0x56d5276d…b556`](https://testnet.bscscan.com/tx/0x56d5276d04f7d20adcbbf011664ec3ca2f8d15134575f399568a0f976d18b556) | 149914239 | 216,694 |
| w5 | `0xc25E4a…5BfF` | no | 0 | 1,000 | [`0x51bde857…5a12`](https://testnet.bscscan.com/tx/0x51bde85751943a9db27d2a8eefdc60e2a5d4e100519240f75958028c30205a12) | 149914250 | 101,493 |
| w6 | `0x9043Fa…3CB7` | no | 0 | 1,000 | [`0xe8ba0a17…b153`](https://testnet.bscscan.com/tx/0xe8ba0a17b1d5cbda08ebcc8c143ef59690595718072c070b2079fea925dfb153) | 149914252 | 101,493 |
| w7 | `0xC7A06b…3d0f` | no | 0 | 1,000 | [`0xadc0bb62…dcab`](https://testnet.bscscan.com/tx/0xadc0bb62ff1d49a175c6ea40b2103808c5823c8f115063821c97dbbe84f8dcab) | 149914255 | 101,493 |
| w8 | `0xe4c14d…06c3` | no | 0 | 1,000 | [`0xb6530921…f64f`](https://testnet.bscscan.com/tx/0xb653092107b4e162b1a6de867ada074b4862565e6e9e343840d8dbd91bb7f64f) | 149914266 | 101,493 |
| w9 | `0x006338…C549` | no | 0 | 1,000 | [`0x5368190f…45c0`](https://testnet.bscscan.com/tx/0x5368190f0bdacfc595feccf64b1f96e7d6c333f04cdd07c24224d365b35445c0) | 149914277 | 97,115 |

Quote conservation: 10 tickets × 1,000 = 10,000 test USD in. Portal received 3,000; 5 winners refunded 5 × 400 = 2,000;
5 losers refunded 5 × 1,000 = 5,000. Total 10,000. Launcher quote balance 0; token balance 0.

## 7. Live failure-path evidence (first round, `failed-gas-test`)

Before the gas-floor fix, a first live round reached the same KMS-verified public values `[600,1,2,3,4,5]` but the
Portal call ran out of gas inside `try/catch` because the wallet's gas estimation simulated the caught revert path
(tx gas limit 5.35M). `settle` therefore marked the round failed; **all 10 tickets were refunded live via `claim()`**.

- Launcher (superseded factory v1): `0xBbf400819174E856b5fFD944f3E21d329D10B9B6`
- requestReveal: `0x936c3fba9f13286f4a8604d44ee4920a8e0c2636138517ccc963f98e22d950e0`
- failed settle: `0xf3e42a8854c8744bc7a1c87a8627e382f5e6c719e92a480b16c05200f3b8fc23` (status 1; `Settled(600,true,…)`)
- claims: 10 txs recorded in `deployments/97.json` → `rounds.failed-gas-test.claims`; every bidder received 1,000 test USD back.
- Root cause & fix: `LaunchOutOfGas()` revert in the Portal catch when `gasleft() < 400,000` forces `eth_estimateGas`
  to raise the limit; keeper/UI pass explicit 15M gas. Re-run succeeded in the flagship round above.

This round is kept as evidence of fail-closed refund behaviour, not as the flagship.

## 8. Source verification

Sourcify verification results for the flagship factory/implementation/launcher are recorded in
`docs/SOURCIFY.md` (and in the submission asset directory if downloads were made). A Sourcify match is source-code
verification only — it is not an audit and not a KMS proof.

## 9. Reproduce/read raw

```bash
cast receipt 0x03ed70066ffb795171024e5beaaa58a79d32880befd5e68bb47e738676c3a622 --rpc-url https://bsc-testnet-rpc.publicnode.com
cast receipt 0x1a792a44a492fbc612b37d66a8df6eb17bf9564dd90ae634ba1ef8042342c59e --rpc-url https://bsc-testnet-rpc.publicnode.com
# raw JSON
deployments/97.json
deployments/evidence-flagship.json
```
