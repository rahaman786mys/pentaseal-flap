# X thread draft (post from team account; new thread only)

**1/**
Five sealed lots. One fair price.

Pentaseal is a sealed-bid allocation Launcher for Flap Pool Launch on @BNBCHAIN testnet — built with Zama FHEVM.

Bids stay encrypted. Losing bids stay secret forever. Only the clearing price and five winners come out.

🧵👇

**2/**
The problem with launch auctions:
• public bids → copy-bidding, sniping, demand leakage
• commit–reveal → publishes the whole book, losers included, plus griefing games
• trusted auctioneer → one party sees everything

Flap makes launches programmable. Pentaseal makes the allocation genuinely sealed.

**3/**
How it works:
• 1,000,000 supply → 50% Flap pool, 50% = 5 lots × 100,000 tokens
• every wallet posts the same 1,000 test USD ticket
• one FHE-encrypted price per lot; top 5 computed inside ciphertext
• at settle only 6 values decrypt: 5th-highest bid (clearing price P) + 5 winner indices
• the five winners' payments become `poolQuote = 5P`, so the pool opens at P. LP burned by Flap.

**4/**
Privacy boundary:
🔒 Bid values: encrypted during bidding; never revealed unless a value is P itself
🔒 Losing bids / winners' max bids: never decrypted
👁 Public: addresses, timing, fixed ticket, P, five winners after settle, claims
Not anonymity. Not Sybil resistance. Not a mixer.

**5/**
Live on BSC testnet through the real Flap Portal:
• 10 wallets sealed FHE bids
• KMS proof verified inside `settle`
• `launchTaxTokenV2` executed in the same tx
• vanity 0x7777 token, V2 pool 3,000 test USD / 500,000 PSEAL, LP burned
• 5 winners claimed 100,000 PSEAL + 400 test USD each; 5 losers refunded in full

[link live app] [link proof page] [link settle tx]

**6/**
Real Flap integration, not a mock:
• `PentasealFactory` implements `lf-v1` / `LauncherFactoryBase`
• Launcher locks its own salt; Portal records it and reads its canonical description JSON
• real `Portal.launchTaxTokenV2` + `Distribution(EXPLICIT)` + `IStrategy` callback
• no owner, no pause, no withdraw

[link Flap integration docs]

**7/**
Why FHE is load-bearing: the contract must rank encrypted bids and enforce the reserve without a reveal phase or a trusted
auctioneer. Zama FHEVM does the top-5 on `euint64` in ciphertext; KMS public-decryption proof is checked on chain.

**8/**
Honest limits:
• testnet prototype, official test USD, no real value, not audited
• not anonymous / not Sybil-resistant
• native BNB quote fork-tested, not live
• mainnet blocked by Zama mainnet + Flap audit/enablement
• trading taxes apply after launch; post-launch trading wasn't exercised in flagship

**9/**
Code + docs + evidence:
GitHub [link]
App [link]
Proof [link]
Video [link]

Five sealed lots. One fair price. Built for the Flap track of the BNB Privacy Hackathon.

#BNBPrivacyHackathon #ZamaDeveloperProgram @zama @BNBCHAIN @flap…
