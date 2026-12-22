// Claim winner allocations/refunds or loser refunds after settlement.
// Usage: LABEL=flagship node claim.mjs [--keys w0,w1,...]
import {
  accountFromFile, clientsFor, artifact, sendAndWait, loadDeployments, saveDeployments, fmtUsd, fmtEther, jsonReplacer,
} from "./lib.mjs";

const label = process.env.LABEL || "flagship";
const dep = loadDeployments();
const round = dep.rounds?.[label];
if (!round) throw new Error(`no round ${label}`);
const launcher = round.launcher;
const launcherAbi = artifact("PentasealLauncher.sol/PentasealLauncher.json").abi;
const erc20Abi = [
  { type: "function", name: "balanceOf", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "symbol", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
];

const keysArg = process.argv.find((a) => a.startsWith("--keys="))?.split("=")[1];
const keys = keysArg ? keysArg.split(",") : (round.bids || []).map((b) => b.key);
if (!keys.length) throw new Error("no bidder keys");

round.claims ||= [];
const { publicClient: pc0 } = clientsFor(accountFromFile("deployer.key"));
const token = round.token || (await pc0.readContract({ address: launcher, abi: launcherAbi, functionName: "token" }));
const quoteToken = round.quoteToken;
const isNative = quoteToken === "0x0000000000000000000000000000000000000000";

for (const key of keys) {
  const account = accountFromFile(`${key}.key`);
  const { publicClient, walletClient } = clientsFor(account);
  const claimed = await publicClient.readContract({ address: launcher, abi: launcherAbi, functionName: "claimed", args: [account.address] });
  if (claimed) {
    console.log(key, account.address, "already claimed");
    continue;
  }
  const receipt = await sendAndWait(publicClient, `${key} claim`, () =>
    walletClient.writeContract({ address: launcher, abi: launcherAbi, functionName: "claim", args: [] })
  );
  const entry = { key, address: account.address, txHash: receipt.transactionHash, block: Number(receipt.blockNumber) };
  const existing = round.claims.find((c) => c.key === key);
  if (existing) Object.assign(existing, entry); else round.claims.push(entry);
  saveDeployments(dep);
  console.log(`${key} claimed`, entry.txHash);
}

// Final public balances and conservation snapshots.
const results = [];
for (const key of keys) {
  const account = accountFromFile(`${key}.key`);
  const { publicClient } = clientsFor(account);
  const tBal = token && token !== "0x0000000000000000000000000000000000000000"
    ? await publicClient.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [account.address] })
    : 0n;
  const qBal = isNative ? await publicClient.getBalance({ address: account.address })
    : await publicClient.readContract({ address: quoteToken, abi: erc20Abi, functionName: "balanceOf", args: [account.address] });
  results.push({ key, address: account.address, tokens: tBal.toString(), quoteBalance: qBal.toString() });
}
round.claimResults = results;
saveDeployments(dep);
console.log(JSON.stringify(results.map((r) => ({ key: r.key, tokens: r.tokens, quote: isNative ? fmtEther(r.quoteBalance) : fmtUsd(r.quoteBalance) })), jsonReplacer, 2));
