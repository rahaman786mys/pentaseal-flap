// After close: requestReveal -> public-decrypt 6 handles -> settle (on success the launcher calls real Flap Portal).
// Usage: LABEL=flagship node keeper.mjs
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import {
  accountFromFile, clientsFor, artifact, sendAndWait, loadDeployments, saveDeployments, RPCS, jsonReplacer,
} from "./lib.mjs";

const label = process.env.LABEL || "flagship";
const dep = loadDeployments();
const round = dep.rounds?.[label];
if (!round) throw new Error(`no round ${label}`);
const launcher = round.launcher;
const launcherAbi = artifact("PentasealLauncher.sol/PentasealLauncher.json").abi;

const account = accountFromFile(process.env.KEEPER_KEY || "deployer.key");
const { publicClient, walletClient } = clientsFor(account);
const chain = { ...bscTestnet, network: RPCS[0] };
const config = createConfig({ chains: [chain], publicClient, walletClient, relayers: { [chain.id]: node() } });
const sdk = new ZamaSDK(config);

const read = (fn, args = []) => publicClient.readContract({ address: launcher, abi: launcherAbi, functionName: fn, args });

let phase = Number(await read("phase"));
console.log("round", label, launcher, "phase", phase, "(0 open, 1 closed, 2 revealed-pending, 3 launched, 4 failed, 5 cancelled)");

const now = Math.floor(Date.now() / 1000);
if (phase === 0) {
  if (now < Number(round.closeTime)) {
    console.log("still open; closes at", new Date(Number(round.closeTime) * 1000).toISOString());
    sdk.terminate?.();
    process.exit(0);
  }
  phase = 1; // local clock past close; contract phase will be 1 once mined
}

if (phase === 1) {
  const receipt = await sendAndWait(publicClient, "requestReveal", () =>
    walletClient.writeContract({ address: launcher, abi: launcherAbi, functionName: "requestReveal", args: [] })
  );
  round.requestRevealTx = receipt.transactionHash;
  saveDeployments(dep);
  phase = Number(await read("phase"));
  console.log("after requestReveal phase", phase);
}

if (phase === 2) {
  const handles = await read("revealHandles");
  console.log("handles", handles);
  const res = await sdk.decryption.decryptPublicValues(handles);
  const clearValues = handles.map((h) => res.clearValues[h]);
  console.log("clear values", handles.map((h, i) => `${h}=${clearValues[i]}`).join(" "));
  const receipt = await sendAndWait(publicClient, "settle", () =>
    walletClient.writeContract({
      address: launcher,
      abi: launcherAbi,
      functionName: "settle",
      args: [res.abiEncodedClearValues, res.decryptionProof],
      gas: 15_000_000n,
    })
  );
  round.settleTx = receipt.transactionHash;
  round.settleBlock = Number(receipt.blockNumber);
  round.handles = [...handles];
  round.publicClearValues = clearValues.map((v) => v.toString());
  round.settledAt = new Date().toISOString();
  saveDeployments(dep);
  console.log("settle tx", receipt.transactionHash);
}

// Read settled facts.
const [
  phaseAfter, settled, failed, launched, clearingPriceUnits, clearingPrice, poolQuote, poolToken, token, pool,
  revealHandlesAfter, description,
] = await Promise.all([
  read("phase"), read("settled"), read("failed"), read("launched"), read("clearingPriceUnits"), read("clearingPrice"),
  read("poolQuote"), read("poolToken"), read("token"), read("pool"), read("revealHandles"), read("description"),
]);
console.log(JSON.stringify({
  phase: Number(phaseAfter), settled, failed, launched,
  clearingPriceUnits: clearingPriceUnits.toString(),
  clearingPrice: clearingPrice.toString(),
  poolQuote: poolQuote.toString(),
  poolToken: poolToken.toString(),
  token, pool,
  revealHandles: revealHandlesAfter,
}, jsonReplacer, 2));

if (Number(phaseAfter) === 3) {
  round.settled = true;
  round.failed = false;
  round.launched = true;
  round.phase = 3;
  round.clearingPriceUnits = clearingPriceUnits.toString();
  round.clearingPrice = clearingPrice.toString();
  round.poolQuote = poolQuote.toString();
  round.poolToken = poolToken.toString();
  round.token = token;
  round.pool = pool;
  round.description = description;
  saveDeployments(dep);
} else if (Number(phaseAfter) === 4) {
  round.settled = true;
  round.failed = true;
  round.launched = false;
  round.phase = 4;
  round.clearingPriceUnits = clearingPriceUnits.toString();
  round.clearingPrice = clearingPrice.toString();
  saveDeployments(dep);
} else if (Number(phaseAfter) === 5) {
  round.cancelled = true; round.phase = 5; saveDeployments(dep);
}
sdk.terminate?.();
process.exit(0);
