// Create a Pentaseal Launcher round through the real Flap Pool Launch Portal.
// Usage: LABEL=flagship CLOSE_IN=1200 node create-round.mjs
// Env: LABEL, NAME, SYMBOL, META, CLOSE_IN, TICKET_UNITS, RESERVE_UNITS, UNIT_SCALE, QUOTE, CREATE_KEY, SALT
import {
  accountFromFile, clientsFor, artifact, sendAndWait, loadDeployments, saveDeployments,
  PORTAL, TEST_USD, SALT_FEE, RPCS, jsonReplacer,
} from "./lib.mjs";
import { findVanitySalt } from "./mine-salt.mjs";
import { decodeAbiParameters, keccak256, toBytes, parseEther, formatEther, getAddress } from "viem";

const label = process.env.LABEL || "flagship";
const dep = loadDeployments();
if (!dep.factory) throw new Error("run deploy.mjs first");

const name = process.env.NAME || "Pentaseal Test";
const symbol = process.env.SYMBOL || "PSTL";
const meta = process.env.META || "";
const closeIn = Number(process.env.CLOSE_IN || 1200);
const ticketUnits = BigInt(process.env.TICKET_UNITS || 1000);
const reserveUnits = BigInt(process.env.RESERVE_UNITS || 300);
const unitScale = BigInt(process.env.UNIT_SCALE || 10n ** 18n);
const quoteToken = process.env.QUOTE ? getAddress(process.env.QUOTE) : TEST_USD;
const closeTime = BigInt(Number(process.env.CLOSE_TIME || Math.floor(Date.now() / 1000) + closeIn));

let saltInfo;
if (process.env.SALT) {
  saltInfo = { salt: process.env.SALT };
} else {
  saltInfo = findVanitySalt(undefined);
}
const salt = saltInfo.salt;

const account = accountFromFile(process.env.CREATE_KEY || "deployer.key");
const { publicClient, walletClient } = clientsFor(account);

// Preflight: quote pair must be enabled and creation not disabled.
const portalAbi = [
  { type: "function", name: "newLauncher", inputs: [{ name: "launcherFactory", type: "address" }, { name: "data", type: "bytes" }], outputs: [{ type: "address" }], stateMutability: "payable" },
  { type: "function", name: "SALT_LOCK_FEE", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "launchQuoteConfig", inputs: [{ type: "uint8" }, { type: "address" }], outputs: [{ type: "bool" }, { type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "quoteTokenCreationDisabled", inputs: [{ type: "address" }], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "getLauncher", inputs: [{ type: "address" }], outputs: [{ type: "tuple", components: [{ name: "launcherFactory", type: "address" }] }], stateMutability: "view" },
];
const [quoteEnabled, quotePriceUsd] = await publicClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "launchQuoteConfig", args: [0, quoteToken] });
const quoteDisabled = await publicClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "quoteTokenCreationDisabled", args: [quoteToken] });
const fee = await publicClient.readContract({ address: PORTAL, abi: portalAbi, functionName: "SALT_LOCK_FEE" });
if (!quoteEnabled || quoteDisabled) throw new Error(`quote ${quoteToken} not usable on Portal (enabled=${quoteEnabled}, disabled=${quoteDisabled})`);
if (fee !== SALT_FEE) throw new Error(`unexpected salt fee ${fee}`);
if (closeTime <= BigInt(Math.floor(Date.now() / 1000)) + 30n) throw new Error("closeTime too soon");

const tupleType = {
  type: "tuple",
  components: [
    { name: "name", type: "string" },
    { name: "symbol", type: "string" },
    { name: "meta", type: "string" },
    { name: "quoteToken", type: "address" },
    { name: "salt", type: "bytes32" },
    { name: "ticketUnits", type: "uint256" },
    { name: "reserveUnits", type: "uint256" },
    { name: "unitScale", type: "uint256" },
    { name: "closeTime", type: "uint256" },
  ],
};
const data = (await import("viem")).encodeAbiParameters([tupleType], [{
  name, symbol, meta, quoteToken, salt, ticketUnits, reserveUnits, unitScale, closeTime,
}]);

console.log("creating round", { label, creator: account.address, name, symbol, quoteToken, closeTime: Number(closeTime), ticketUnits: String(ticketUnits), reserveUnits: String(reserveUnits), salt });

let launcher;
if (dep.rounds?.[label]?.launcher && dep.rounds[label].salt === salt) {
  console.log("round already recorded", dep.rounds[label].launcher);
  launcher = dep.rounds[label].launcher;
} else {
  const receipt = await sendAndWait(publicClient, "Portal.newLauncher", () =>
    walletClient.writeContract({ address: PORTAL, abi: portalAbi, functionName: "newLauncher", args: [dep.factory, data], value: fee })
  );
  const topic0 = keccak256(toBytes("FlapNewLauncherCreated(address,address,address,string)"));
  const log = receipt.logs.find((l) => l.address.toLowerCase() === PORTAL.toLowerCase() && l.topics[0]?.toLowerCase() === topic0.toLowerCase());
  if (log) {
    const [emitted, launcherFactory, creator, description] = decodeAbiParameters(
      [{ type: "address" }, { type: "address" }, { type: "address" }, { type: "string" }],
      log.data
    );
    launcher = emitted;
    if (launcherFactory.toLowerCase() !== dep.factory.toLowerCase()) throw new Error("factory mismatch in event");
    if (creator.toLowerCase() !== account.address.toLowerCase()) throw new Error("creator mismatch in event");
    console.log("description from Portal log:", description);
  } else {
    // Fallback: find launcher via factory event logs in receipt if Portal event topic differs
    const facTopic = keccak256(toBytes("PentasealLauncherCreated(address,address,address,bytes32)"));
    const flog = receipt.logs.find((l) => l.address.toLowerCase() === dep.factory.toLowerCase() && l.topics[0]?.toLowerCase() === facTopic.toLowerCase());
    if (!flog) throw new Error("could not find launcher creation event");
    launcher = "0x" + flog.topics[2].slice(26);
  }

  dep.rounds ||= {};
  dep.rounds[label] = {
    label,
    launcher,
    factory: dep.factory,
    creator: account.address,
    name, symbol, meta,
    quoteToken,
    salt,
    predictedToken: saltInfo.token || null,
    ticketUnits: ticketUnits.toString(),
    reserveUnits: reserveUnits.toString(),
    unitScale: unitScale.toString(),
    closeTime: closeTime.toString(),
    createdTx: receipt.transactionHash,
    createdBlock: Number(receipt.blockNumber),
    quotePriceUsd: quotePriceUsd.toString(),
    createdAt: new Date().toISOString(),
  };
  saveDeployments(dep);
}

// Read back from the Launcher.
const launcherAbi = artifact("PentasealLauncher.sol/PentasealLauncher.json").abi;
const [description, phase, creatorOnChain, ticketAmount, hub] = await Promise.all([
  publicClient.readContract({ address: launcher, abi: launcherAbi, functionName: "description" }),
  publicClient.readContract({ address: launcher, abi: launcherAbi, functionName: "phase" }),
  publicClient.readContract({ address: launcher, abi: launcherAbi, functionName: "creator" }),
  publicClient.readContract({ address: launcher, abi: launcherAbi, functionName: "ticketAmount" }),
  publicClient.readContract({ address: launcher, abi: launcherAbi, functionName: "hub" }),
]);
dep.rounds[label].ticketAmount = ticketAmount.toString();
dep.rounds[label].description = description;
dep.rounds[label].launcherPhase = Number(phase);
saveDeployments(dep);
console.log(JSON.stringify({
  launcher,
  hub,
  creator: creatorOnChain,
  ticketAmount: formatEther(ticketAmount),
  phase: Number(phase),
  closeTime: Number(closeTime),
  closeAt: new Date(Number(closeTime) * 1000).toISOString(),
  description,
}, jsonReplacer, 2));
if (hub.toLowerCase() !== PORTAL.toLowerCase()) throw new Error("hub mismatch");
