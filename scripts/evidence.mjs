// Read-only evidence collector for a Pentaseal round. No prices, no secrets.
// Usage: LABEL=flagship node evidence.mjs
import fs from "node:fs";
import path from "node:path";
import {
  accountFromFile, clientsFor, artifact, loadDeployments, saveDeployments, ROOT, PORTAL, TEST_USD,
  fmtEther, fmtUsd, jsonReplacer,
} from "./lib.mjs";

const label = process.env.LABEL || "flagship";
const dep = loadDeployments();
const round = dep.rounds?.[label];
if (!round) throw new Error(`no round ${label}`);
const launcher = round.launcher;
const launcherAbi = artifact("PentasealLauncher.sol/PentasealLauncher.json").abi;
const erc20Abi = [
  { type: "function", name: "name", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
  { type: "function", name: "symbol", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
  { type: "function", name: "decimals", inputs: [], outputs: [{ type: "uint8" }], stateMutability: "view" },
  { type: "function", name: "totalSupply", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "balanceOf", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
];
const poolAbi = [
  { type: "function", name: "token0", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "token1", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "getReserves", inputs: [], outputs: [{ type: "uint112" }, { type: "uint112" }, { type: "uint32" }], stateMutability: "view" },
  { type: "function", name: "totalSupply", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "balanceOf", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "factory", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
];
const HCU = "0x7bDfa66E82659de3e47C6bc69E97B82f7142441E";
const hcuAbi = [{ type: "function", name: "getBlockMeter", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" }];
const DEAD = "0x000000000000000000000000000000000000dEaD";

const keeper = accountFromFile("deployer.key");
const { publicClient } = clientsFor(keeper);
const read = (fn, args = []) => publicClient.readContract({ address: launcher, abi: launcherAbi, functionName: fn, args });

const state = {};
const views = [
  "phase", "settled", "failed", "launched", "cancelled", "revealRequested", "clearingPriceUnits", "clearingPrice",
  "poolQuote", "poolToken", "token", "pool", "bidCount", "ticketUnits", "reserveUnits", "tickScale", "ticketAmount",
  "closeTime", "quoteToken", "creator", "distributionInitialized",
];
for (const fn of views) state[fn] = await read(fn);
state.winners = [];
for (let i = 0; i < 5; i++) state.winners.push(await read("winners", [BigInt(i)]));
state.revealHandles = await read("revealHandles");
state.description = await read("description");

// Gas + HCU for all recorded lifecycle txs.
const txs = [];
async function measure(label_, hash, blockHint) {
  if (!hash) return;
  const receipt = await publicClient.getTransactionReceipt({ hash });
  const block = Number(receipt.blockNumber);
  // Per-tx HCU is bounded by the live chain's HCULimit enforcement (all FHEVM transactions succeeded).
  // The deployed HCULimit getBlockMeter() reader returned block numbers at snapshot time, so no HCU figure is claimed here.
  txs.push({ label: label_, hash, block, status: receipt.status, gasUsed: receipt.gasUsed.toString(), effectiveGasPrice: receipt.effectiveGasPrice?.toString?.() || null });
}
await measure("newLauncher", round.createdTx);
for (const b of round.bids || []) {
  // only bid tx here; mint/approve are recorded internally in .secrets (not public evidence)
  await measure(`bid:${b.key}`, b.txHash);
}
await measure("requestReveal", round.requestRevealTx);
await measure("settle", round.settleTx);
for (const c of round.claims || []) await measure(`claim:${c.key}`, c.txHash);

const q = round.quoteToken;
const isNative = q === "0x0000000000000000000000000000000000000000";
const quoteBal = async (a) => isNative ? publicClient.getBalance({ address: a }) : publicClient.readContract({ address: q, abi: erc20Abi, functionName: "balanceOf", args: [a] });

const out = {
  generatedAt: new Date().toISOString(),
  chainId: 97,
  network: "BSC Testnet",
  label,
  launcher,
  factory: round.factory,
  state: Object.fromEntries(Object.entries(state).map(([k, v]) => [k, typeof v === "bigint" ? v.toString() : v])),
  txs,
  bidders: (round.bids || []).map((b) => ({ key: b.key, address: b.address, bidTx: b.txHash })),
  claims: (round.claims || []).map((c) => ({ key: c.key, address: c.address, txHash: c.txHash, block: c.block })),
};

const token = state.token;
const pool = state.pool;
if (token && token !== "0x0000000000000000000000000000000000000000") {
  const [name, symbol, decimals, totalSupply, launcherBal, deadBal] = await Promise.all([
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "name" }),
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }),
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "decimals" }),
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "totalSupply" }),
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [launcher] }),
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [DEAD] }),
  ]);
  const winnerBalances = [];
  for (const w of state.winners) {
    winnerBalances.push({ address: w, tokens: (await publicClient.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [w] })).toString() });
  }
  out.token = { address: token, name, symbol, decimals: Number(decimals), totalSupply: totalSupply.toString(), launcherBalance: launcherBal.toString(), deadBalance: deadBal.toString(), winnerBalances };
}
if (pool && pool !== "0x0000000000000000000000000000000000000000") {
  const [token0, token1, reserves, lpTotal, lpDead, lpZero, factory] = await Promise.all([
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "token0" }),
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "token1" }),
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "getReserves" }),
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "totalSupply" }),
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "balanceOf", args: [DEAD] }),
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "balanceOf", args: ["0x0000000000000000000000000000000000000000"] }),
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "factory" }),
  ]);
  out.pool = {
    address: pool, factory, token0, token1,
    reserve0: reserves[0].toString(), reserve1: reserves[1].toString(),
    lpTotalSupply: lpTotal.toString(), lpDeadBalance: lpDead.toString(), lpZeroBalance: lpZero.toString(),
    lpBurned: lpDead + lpZero === lpTotal,
  };
}
out.balances = {
  launcherQuote: (await quoteBal(launcher)).toString(),
  launcherToken: token ? (await publicClient.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [launcher] })).toString() : null,
};
out.claimResults = [];
for (const b of round.bids || []) {
  const acct = accountFromFile(`${b.key}.key`);
  out.claimResults.push({
    key: b.key, address: acct.address,
    isWinner: await read("isWinner", [acct.address]),
    claimed: await read("claimed", [acct.address]),
    tokens: token ? (await publicClient.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [acct.address] })).toString() : "0",
    quoteBalance: (await quoteBal(acct.address)).toString(),
  });
}

const outPath = path.join(ROOT, "deployments", `evidence-${label}.json`);
fs.writeFileSync(outPath, JSON.stringify(out, jsonReplacer, 2) + "\n");
console.log("wrote", outPath);
console.log(JSON.stringify({
  phase: state.phase, settled: state.settled, failed: state.failed, launched: state.launched,
  clearingPriceUnits: state.clearingPriceUnits.toString(), poolQuote: state.poolQuote.toString(), poolToken: state.poolToken.toString(),
  token, pool,
  tokenInfo: out.token ? { name: out.token.name, symbol: out.token.symbol, totalSupply: out.token.totalSupply, winner0: out.token.winnerBalances[0]?.tokens } : null,
  poolInfo: out.pool ? { token0: out.pool.token0, token1: out.pool.token1, reserve0: out.pool.reserve0, reserve1: out.pool.reserve1, lpBurned: out.pool.lpBurned, lpTotal: out.pool.lpTotalSupply, lpDead: out.pool.lpDeadBalance } : null,
  txs: txs.map((t) => ({ label: t.label, gasUsed: t.gasUsed, hcu: t.hcu })),
  claimResults: out.claimResults,
}, jsonReplacer, 2));
process.exit(0);
