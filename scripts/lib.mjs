// Shared constants / helpers for Pentaseal BSC testnet operator scripts.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, fallback, http, formatEther, formatUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "..");
export const SECRETS = path.join(ROOT, ".secrets");
export const DEPLOYMENTS_PATH = path.join(ROOT, "deployments", "97.json");

export const RPCS = (process.env.RPC ||
  "https://bsc-testnet-rpc.publicnode.com,https://data-seed-prebsc-1-s1.bnbchain.org:8545,https://data-seed-prebsc-2-s1.bnbchain.org:8545,https://bsc-testnet.drpc.org")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const CHAIN = {
  id: 97,
  name: "BNB Smart Chain Testnet",
  nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
  rpcUrls: { default: { http: RPCS } },
  blockExplorers: { default: { name: "BscScan Testnet", url: "https://testnet.bscscan.com" } },
  testnet: true,
};

export const PORTAL = "0x000042108465206185A077Edc3F3fd2b49060000";
export const TEST_USD = "0x190C989D5665a0e404B444b53CAE9AbCfb600157";
export const TOKEN_IMPL = "0x7777c57ff7dc441c1715b2e36fa581c48B782222";
export const GUARDIAN = "0x00004d58290854c5E9880F4b5B1993c6Ad8b0000";
export const SALT_FEE = 5_000_000_000_000_000n; // 0.005 tBNB
export const ONE18 = 10n ** 18n;

export function loadDeployments() {
  if (!fs.existsSync(DEPLOYMENTS_PATH)) return {};
  return JSON.parse(fs.readFileSync(DEPLOYMENTS_PATH, "utf8"));
}

export function saveDeployments(d) {
  fs.mkdirSync(path.dirname(DEPLOYMENTS_PATH), { recursive: true });
  fs.writeFileSync(DEPLOYMENTS_PATH, JSON.stringify(d, jsonReplacer, 2) + "\n");
}

export function jsonReplacer(_k, v) {
  return typeof v === "bigint" ? v.toString() : v;
}

export function artifact(rel) {
  const p = path.join(ROOT, "contracts", "out", rel);
  if (!fs.existsSync(p)) throw new Error(`missing artifact ${rel}; run forge build`);
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

export function keyFromFile(name) {
  const p = path.isAbsolute(name) ? name : path.join(SECRETS, name);
  const pk = fs.readFileSync(p, "utf8").trim();
  return pk.startsWith("0x") ? pk : "0x" + pk;
}

export function accountFromFile(name) {
  return privateKeyToAccount(keyFromFile(name));
}

export function clientsFor(account) {
  const publicClient = createPublicClient({ chain: CHAIN, transport: fallback(RPCS.map((u) => http(u, { timeout: 120_000, retryCount: 3 }))) });
  const walletClient = createWalletClient({ chain: CHAIN, transport: fallback(RPCS.map((u) => http(u, { timeout: 120_000, retryCount: 3 }))), account });
  return { publicClient, walletClient };
}

export async function sendAndWait(publicClient, label, sendFn, { retries = 3, timeout = 180_000 } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const hash = await sendFn();
      console.log(`${label} tx`, hash);
      const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout });
      if (receipt.status !== "success") throw new Error(`${label} reverted (tx ${hash})`);
      return receipt;
    } catch (e) {
      lastErr = e;
      console.log(`${label} attempt ${attempt} failed: ${e.shortMessage || e.message}`);
      if (attempt < retries) await new Promise((r) => setTimeout(r, 4000 * attempt));
    }
  }
  throw lastErr;
}

export async function rpc(method, params) {
  for (const url of RPCS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      if (!res.ok) continue;
      const j = await res.json();
      if (j.error) throw new Error(`${method}: ${j.error.message}`);
      return j.result;
    } catch (e) {
      // try next RPC
    }
  }
  throw new Error(`all RPCs failed for ${method}`);
}

export function fmtEther(v) {
  return `${formatEther(BigInt(v))} tBNB`;
}

export function fmtUsd(v) {
  return `${formatUnits(BigInt(v), 18)} test USD`;
}

export { formatEther, formatUnits };
