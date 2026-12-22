// Mine a 0x7777 vanity CREATE2 salt for the Flap Pool Launch tax token implementation.
// Usage: node mine-salt.mjs [seed] [--json]
import { keccak256, toBytes, toHex, getContractAddress } from "viem";
import { TOKEN_IMPL, PORTAL } from "./lib.mjs";

const CLONE_PREFIX = "0x3d602d80600a3d3981f3363d3d373d3d3d363d73";
const CLONE_SUFFIX = "5af43d82803e903d91602b57fd5bf3";

export function findVanitySalt(seed = toHex(crypto.getRandomValues(new Uint8Array(32)))) {
  const bytecode = (CLONE_PREFIX + TOKEN_IMPL.slice(2).toLowerCase() + CLONE_SUFFIX);
  const predict = (s) => getContractAddress({ from: PORTAL, salt: toBytes(s), bytecode, opcode: "CREATE2" });
  let salt = keccak256(seed);
  let i = 0;
  while (true) {
    const addr = predict(salt);
    if (addr.toLowerCase().endsWith("7777")) return { salt, token: addr, attempts: i + 1 };
    salt = keccak256(salt);
    i++;
  }
}

if (import.meta.main || process.argv[1]?.endsWith("mine-salt.mjs")) {
  const arg = process.argv[2];
  const seed = arg ? keccak256(toBytes(arg)) : undefined;
  const t0 = Date.now();
  const r = findVanitySalt(seed);
  console.log(JSON.stringify({ ...r, ms: Date.now() - t0 }, null, 2));
}
