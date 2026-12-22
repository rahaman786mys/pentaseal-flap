import deployment from "@/config/97.json";

export const CHAIN_ID = 97 as const;
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const RPC_URLS = (
  process.env.NEXT_PUBLIC_RPC_URLS ||
  "https://bsc-testnet-rpc.publicnode.com,https://data-seed-prebsc-1-s1.bnbchain.org:8545,https://data-seed-prebsc-2-s1.bnbchain.org:8545,https://bsc-testnet.drpc.org"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const BSC_TESTNET = {
  id: CHAIN_ID,
  name: "BNB Smart Chain Testnet",
  nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
  rpcUrls: { default: { http: RPC_URLS } },
  blockExplorers: { default: { name: "BscScan Testnet", url: "https://testnet.bscscan.com" } },
  testnet: true,
} as const;

export const FLAGSHIP = deployment.flagship;
export const PORTAL = deployment.portal as `0x${string}`;
export const FACTORY = deployment.factory as `0x${string}`;
export const TEST_USD = deployment.testUsd as `0x${string}`;
export const TOKEN_IMPL = deployment.tokenImpl as `0x${string}`;
export const SALT_FEE = 5_000_000_000_000_000n;
export const LAUNCHER = (FLAGSHIP.launcher || "0x0000000000000000000000000000000000000000") as `0x${string}`;
export const ZERO = "0x0000000000000000000000000000000000000000" as const;

export const explorerTx = (h: string) => `https://testnet.bscscan.com/tx/${h}`;
export const explorerAddr = (a: string) => `https://testnet.bscscan.com/address/${a}`;

export type Phase = 0 | 1 | 2 | 3 | 4 | 5;
export const PHASE_LABEL: Record<number, string> = {
  0: "Bidding open",
  1: "Closed — reveal pending",
  2: "Revealed — settlement pending",
  3: "Launched on Flap",
  4: "Failed — full refunds",
  5: "Cancelled — full refunds",
};

export const launcherAbi = [
  { type: "function", name: "hub", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "creator", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "quoteToken", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "launchSalt", inputs: [], outputs: [{ type: "bytes32" }], stateMutability: "view" },
  { type: "function", name: "tokenName", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
  { type: "function", name: "tokenSymbol", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
  { type: "function", name: "tokenMeta", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
  { type: "function", name: "ticketUnits", inputs: [], outputs: [{ type: "uint64" }], stateMutability: "view" },
  { type: "function", name: "reserveUnits", inputs: [], outputs: [{ type: "uint64" }], stateMutability: "view" },
  { type: "function", name: "tickScale", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "ticketAmount", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "closeTime", inputs: [], outputs: [{ type: "uint64" }], stateMutability: "view" },
  { type: "function", name: "bidCount", inputs: [], outputs: [{ type: "uint64" }], stateMutability: "view" },
  { type: "function", name: "hasBid", inputs: [{ type: "address" }], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "indexOf", inputs: [{ type: "address" }], outputs: [{ type: "uint64" }], stateMutability: "view" },
  { type: "function", name: "bidderAt", inputs: [{ type: "uint64" }], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "isWinner", inputs: [{ type: "address" }], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "claimed", inputs: [{ type: "address" }], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "winners", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "revealRequested", inputs: [], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "settled", inputs: [], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "failed", inputs: [], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "launched", inputs: [], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "cancelled", inputs: [], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "distributionInitialized", inputs: [], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "clearingPriceUnits", inputs: [], outputs: [{ type: "uint64" }], stateMutability: "view" },
  { type: "function", name: "clearingPrice", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "poolQuote", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "poolToken", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "token", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "pool", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "description", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
  { type: "function", name: "revealHandles", inputs: [], outputs: [{ type: "bytes32[]" }], stateMutability: "view" },
  { type: "function", name: "phase", inputs: [], outputs: [{ type: "uint8" }], stateMutability: "view" },
  { type: "function", name: "bid", inputs: [{ name: "encryptedBid", type: "bytes32" }, { name: "inputProof", type: "bytes" }], outputs: [], stateMutability: "payable" },
  { type: "function", name: "requestReveal", inputs: [], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "settle", inputs: [{ name: "abiEncodedClearValues", type: "bytes" }, { name: "decryptionProof", type: "bytes" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "claim", inputs: [], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "emergencyRefund", inputs: [], outputs: [], stateMutability: "nonpayable" },
] as const;

export const portalAbi = [
  { type: "function", name: "newLauncher", inputs: [{ name: "launcherFactory", type: "address" }, { name: "data", type: "bytes" }], outputs: [{ type: "address" }], stateMutability: "payable" },
  { type: "function", name: "SALT_LOCK_FEE", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "launchQuoteConfig", inputs: [{ type: "uint8" }, { type: "address" }], outputs: [{ type: "bool" }, { type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "quoteTokenCreationDisabled", inputs: [{ type: "address" }], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "getLauncher", inputs: [{ type: "address" }], outputs: [{ type: "tuple", components: [{ name: "launcherFactory", type: "address" }] }], stateMutability: "view" },
] as const;

export const erc20Abi = [
  { type: "function", name: "name", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
  { type: "function", name: "symbol", inputs: [], outputs: [{ type: "string" }], stateMutability: "view" },
  { type: "function", name: "decimals", inputs: [], outputs: [{ type: "uint8" }], stateMutability: "view" },
  { type: "function", name: "totalSupply", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "balanceOf", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "allowance", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "approve", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }], stateMutability: "nonpayable" },
  { type: "function", name: "mint", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [], stateMutability: "nonpayable" },
] as const;

export const factoryAbi = [
  { type: "function", name: "factorySpecVersion", inputs: [], outputs: [{ type: "string" }], stateMutability: "pure" },
  { type: "function", name: "hub", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "beacon", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "launcherDataSchema", inputs: [], outputs: [{ type: "tuple", components: [{ type: "string" }, { type: "tuple[]", components: [{ type: "string" }, { type: "string" }, { type: "string" }, { type: "uint8" }] }, { type: "bool" }] }], stateMutability: "pure" },
] as const;

export type LaunchConfigTuple = {
  name: string;
  symbol: string;
  meta: string;
  quoteToken: `0x${string}`;
  salt: `0x${string}`;
  ticketUnits: bigint;
  reserveUnits: bigint;
  unitScale: bigint;
  closeTime: bigint;
};

export const launchConfigComponents = [
  { name: "name", type: "string" },
  { name: "symbol", type: "string" },
  { name: "meta", type: "string" },
  { name: "quoteToken", type: "address" },
  { name: "salt", type: "bytes32" },
  { name: "ticketUnits", type: "uint256" },
  { name: "reserveUnits", type: "uint256" },
  { name: "unitScale", type: "uint256" },
  { name: "closeTime", type: "uint256" },
] as const;
