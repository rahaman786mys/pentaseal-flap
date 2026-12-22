// Deploy PentasealLauncher implementation + PentasealFactory on BSC testnet (chain 97).
// Usage: node deploy.mjs [--force]
import { accountFromFile, clientsFor, artifact, sendAndWait, loadDeployments, saveDeployments, PORTAL, GUARDIAN } from "./lib.mjs";

const force = process.argv.includes("--force");
const account = accountFromFile("deployer.key");
const { publicClient, walletClient } = clientsFor(account);
const dep = loadDeployments();
dep.chainId = 97;
dep.network = "BSC Testnet";
dep.portal = PORTAL;
dep.guardian = GUARDIAN;
dep.deployer = account.address;
dep.txs ||= {};

if (dep.implementation && dep.factory && !force) {
  console.log("already deployed", { implementation: dep.implementation, factory: dep.factory });
  console.log("pass --force to redeploy");
  process.exit(0);
}

const launcherArt = artifact("PentasealLauncher.sol/PentasealLauncher.json");
const factoryArt = artifact("PentasealFactory.sol/PentasealFactory.json");

console.log("deployer", account.address, "balance", await publicClient.getBalance({ address: account.address }));
const implReceipt = await sendAndWait(publicClient, "deploy implementation", () =>
  walletClient.deployContract({ abi: launcherArt.abi, bytecode: launcherArt.bytecode.object, args: [] })
);
dep.implementation = implReceipt.contractAddress;
dep.txs.deployImplementation = implReceipt.transactionHash;
saveDeployments(dep);

const facReceipt = await sendAndWait(publicClient, "deploy factory", () =>
  walletClient.deployContract({
    abi: factoryArt.abi,
    bytecode: factoryArt.bytecode.object,
    args: [dep.implementation, PORTAL, GUARDIAN],
  })
);
dep.factory = facReceipt.contractAddress;
dep.txs.deployFactory = facReceipt.transactionHash;

const beacon = await publicClient.readContract({ address: dep.factory, abi: factoryArt.abi, functionName: "beacon" });
dep.beacon = beacon;
dep.implementationOnFactory = await publicClient.readContract({
  address: dep.factory,
  abi: factoryArt.abi,
  functionName: "beaconImplementation",
});
dep.factorySpecVersion = await publicClient.readContract({
  address: dep.factory,
  abi: factoryArt.abi,
  functionName: "factorySpecVersion",
});
dep.hubOnFactory = await publicClient.readContract({ address: dep.factory, abi: factoryArt.abi, functionName: "hub" });
dep.guardianOnFactory = await publicClient.readContract({ address: dep.factory, abi: factoryArt.abi, functionName: "guardian" });
dep.deployedAt = new Date().toISOString();
saveDeployments(dep);
console.log(JSON.stringify({
  implementation: dep.implementation,
  factory: dep.factory,
  beacon: dep.beacon,
  spec: dep.factorySpecVersion,
  txs: dep.txs,
}, null, 2));
console.log("deployer balance after", await publicClient.getBalance({ address: account.address }));
