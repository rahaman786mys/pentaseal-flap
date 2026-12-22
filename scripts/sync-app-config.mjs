// Copy public flagship facts from deployments/97.json into the app config (no bid prices, no secrets).
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadDeployments, PORTAL, TEST_USD, TOKEN_IMPL } from "./lib.mjs";

const dep = loadDeployments();
const r = dep.rounds?.flagship || {};
const out = {
  chainId: 97,
  network: "BSC Testnet",
  portal: PORTAL,
  testUsd: TEST_USD,
  tokenImpl: TOKEN_IMPL,
  guardian: dep.guardian,
  deployer: dep.deployer,
  factory: dep.factory,
  implementation: dep.implementation,
  beacon: dep.beacon,
  tokenMeta: dep.tokenMeta || null,
  factoryTxs: {
    deployImplementation: dep.txs?.deployImplementation || null,
    deployFactory: dep.txs?.deployFactory || null,
  },
  flagship: {
    label: "flagship",
    launcher: r.launcher || null,
    name: r.name || "Pentaseal",
    symbol: r.symbol || "PSEAL",
    quoteToken: r.quoteToken || TEST_USD,
    ticketUnits: r.ticketUnits || "1000",
    reserveUnits: r.reserveUnits || "300",
    unitScale: r.unitScale || "1000000000000000000",
    ticketAmount: r.ticketAmount || "1000000000000000000000",
    closeTime: r.closeTime || null,
    createdTx: r.createdTx || null,
    createdBlock: r.createdBlock || null,
    description: r.description || null,
    bidCount: r.bidCount || 0,
    bids: (r.bids || []).map((b) => ({ key: b.key, address: b.address, txHash: b.txHash, block: b.block })),
    requestRevealTx: r.requestRevealTx || null,
    settleTx: r.settleTx || null,
    settleBlock: r.settleBlock || null,
    handles: r.handles || null,
    publicClearValues: r.publicClearValues || null,
    phase: r.phase ?? (r.launched ? 3 : r.failed ? 4 : r.settled ? 4 : 0),
    settled: !!r.settled,
    failed: !!r.failed,
    launched: !!r.launched,
    clearingPriceUnits: r.clearingPriceUnits || null,
    clearingPrice: r.clearingPrice || null,
    poolQuote: r.poolQuote || null,
    poolToken: r.poolToken || null,
    token: r.token || null,
    pool: r.pool || null,
    claims: (r.claims || []).map((c) => ({ key: c.key, address: c.address, txHash: c.txHash, block: c.block })),
  },
  generatedAt: new Date().toISOString(),
};
const outPath = path.join(ROOT, "app", "src", "config", "97.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
console.log("wrote", outPath, "flagship launcher", out.flagship.launcher, "settled", out.flagship.settled, "launched", out.flagship.launched);
