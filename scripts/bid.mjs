// Seal encrypted bids from scripted burner wallets.
// Usage: LABEL=flagship BIDDERS="w0:900,w1:800,w2:700,w3:650,w4:600,w5:550,w6:500,w7:450" node bid.mjs
import fs from "node:fs";
import path from "node:path";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import {
  accountFromFile, clientsFor, artifact, sendAndWait, loadDeployments, saveDeployments,
  SECRETS, TEST_USD, RPCS, jsonReplacer,
} from "./lib.mjs";

const label = process.env.LABEL || "flagship";
const dep = loadDeployments();
const round = dep.rounds?.[label];
if (!round) throw new Error(`no round ${label}; run create-round.mjs`);
const launcher = round.launcher;
const launcherArt = artifact("PentasealLauncher.sol/PentasealLauncher.json");
const quoteAbi = [
  { type: "function", name: "balanceOf", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "allowance", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "mint", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "approve", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }], stateMutability: "nonpayable" },
];
const bidSpec = (process.env.BIDDERS || "w0:900,w1:800,w2:700,w3:650,w4:600,w5:550,w6:500,w7:450")
  .split(",").map((s) => s.trim()).filter(Boolean).map((s) => { const [k, v] = s.split(":"); return { key: k, price: BigInt(v) }; });

round.bids ||= [];
const internalPath = path.join(SECRETS, `bids-${label}.json`);
let internal = fs.existsSync(internalPath) ? JSON.parse(fs.readFileSync(internalPath, "utf8")) : {};

for (const { key, price } of bidSpec) {
  const account = accountFromFile(`${key}.key`);
  const { publicClient, walletClient } = clientsFor(account);
  const hasBid = await publicClient.readContract({ address: launcher, abi: launcherArt.abi, functionName: "hasBid", args: [account.address] });
  if (hasBid) {
    console.log(`${key} ${account.address} already bid, skipping`);
    if (!round.bids.find((b) => b.key === key)) round.bids.push({ key, address: account.address, txHash: internal[key]?.txHash || null });
    continue;
  }
  const now = Number(await publicClient.getBlock({ blockTag: "latest" }).then((b) => b.timestamp));
  if (now >= Number(round.closeTime)) throw new Error(`round closed at ${round.closeTime}, now ${now}`);

  const ticket = BigInt(round.ticketAmount);
  const isNative = round.quoteToken === "0x0000000000000000000000000000000000000000";
  if (!isNative) {
    const bal = await publicClient.readContract({ address: round.quoteToken, abi: quoteAbi, functionName: "balanceOf", args: [account.address] });
    if (bal < ticket) {
      if (round.quoteToken.toLowerCase() !== TEST_USD.toLowerCase()) throw new Error(`${key} lacks quote (${bal} < ${ticket}); only official test USD is auto-mintable`);
      const receipt = await sendAndWait(publicClient, `${key} mint testUSD`, () =>
        walletClient.writeContract({ address: round.quoteToken, abi: quoteAbi, functionName: "mint", args: [account.address, ticket - bal] })
      );
      internal[key] ||= {};
      internal[key].mintTx = receipt.transactionHash;
    }
    const allowance = await publicClient.readContract({ address: round.quoteToken, abi: quoteAbi, functionName: "allowance", args: [account.address, launcher] });
    if (allowance < ticket) {
      const receipt = await sendAndWait(publicClient, `${key} approve`, () =>
        walletClient.writeContract({ address: round.quoteToken, abi: quoteAbi, functionName: "approve", args: [launcher, ticket] })
      );
      internal[key] ||= {};
      internal[key].approveTx = receipt.transactionHash;
    }
  }

  // Encrypt the bid bound to (launcher, bidder), then call bid.
  const chain = { ...bscTestnet, network: RPCS[0] };
  const zamaConfig = createConfig({
    chains: [chain],
    publicClient,
    walletClient,
    relayers: { [chain.id]: node() },
  });
  const sdk = new ZamaSDK(zamaConfig);
  const enc = await sdk.encrypt({
    values: [{ type: "euint64", value: price }],
    contractAddress: launcher,
    userAddress: account.address,
  });
  const receipt = await sendAndWait(publicClient, `${key} bid`, () =>
    walletClient.writeContract({
      address: launcher,
      abi: launcherArt.abi,
      functionName: "bid",
      args: [enc.encryptedValues[0], enc.inputProof],
      value: isNative ? ticket : 0n,
    })
  );
  sdk.terminate?.();
  internal[key] ||= {};
  internal[key].address = account.address;
  internal[key].price = price.toString();
  internal[key].bidTx = receipt.transactionHash;
  internal[key].block = Number(receipt.blockNumber);
  internal[key].encryptedHandle = enc.encryptedValues[0];
  fs.writeFileSync(internalPath, JSON.stringify(internal, jsonReplacer, 2) + "\n");
  console.log(`${key} sealed bid ok`, account.address, "tx", receipt.transactionHash, "block", Number(receipt.blockNumber));

  const existing = round.bids.find((b) => b.key === key);
  const pub = { key, address: account.address, txHash: receipt.transactionHash, block: Number(receipt.blockNumber) };
  if (existing) Object.assign(existing, pub); else round.bids.push(pub);
  round.bidCount = (round.bidCount || 0) + 1;
  saveDeployments(dep);
}

console.log("bids recorded", round.bids.length, "on launcher", await (async () => {
  const { publicClient } = clientsFor(accountFromFile("deployer.key"));
  return (await publicClient.readContract({ address: launcher, abi: launcherArt.abi, functionName: "bidCount" })).toString();
})());
process.exit(0);
