"use client";

import { createPublicClient, createWalletClient, custom, fallback, http, type Address } from "viem";
import { BSC_TESTNET, RPC_URLS } from "./config";

export type ZamaBrowser = {
  encryptBid: (bid: bigint, launcher: Address) => Promise<{ handle: `0x${string}`; proof: `0x${string}` }>;
  revealAndSettle: (handles: `0x${string}`[]) => Promise<{ abiEncodedClearValues: `0x${string}`; decryptionProof: `0x${string}` }>;
  terminate: () => void;
};

let cached: { key: string; sdk: ZamaBrowser } | null = null;

export async function getZamaSdk(params: { account: Address; ethereum: any }): Promise<ZamaBrowser> {
  const key = params.account.toLowerCase();
  if (cached && cached.key === key) return cached.sdk;
  const [{ ZamaSDK }, { web }, { createConfig }, { bscTestnet }] = await Promise.all([
    import("@zama-fhe/sdk"),
    import("@zama-fhe/sdk/web"),
    import("@zama-fhe/sdk/viem"),
    import("@zama-fhe/sdk/chains"),
  ]);
  const publicClient = createPublicClient({
    chain: BSC_TESTNET,
    transport: fallback(RPC_URLS.map((u) => http(u, { timeout: 120_000 }))),
  }) as any;
  const walletClient = createWalletClient({
    chain: BSC_TESTNET,
    transport: custom((params.ethereum as any) ?? (globalThis as any).ethereum),
    account: params.account,
  } as any) as any;
  const chain: any = { ...bscTestnet, network: RPC_URLS[0] };
  const config: any = createConfig({
    chains: [chain],
    publicClient,
    walletClient,
    relayers: { [chain.id]: web() },
  } as any);
  const sdk: any = new ZamaSDK(config);
  const handle: ZamaBrowser = {
    async encryptBid(bid, launcher) {
      const enc: any = await sdk.encrypt({
        values: [{ type: "euint64", value: bid }],
        contractAddress: launcher,
        userAddress: params.account,
      });
      return { handle: enc.encryptedValues[0] as `0x${string}`, proof: enc.inputProof as `0x${string}` };
    },
    async revealAndSettle(handles) {
      const res: any = await sdk.decryption.decryptPublicValues(handles);
      return {
        abiEncodedClearValues: res.abiEncodedClearValues as `0x${string}`,
        decryptionProof: res.decryptionProof as `0x${string}`,
      };
    },
    terminate() {
      sdk.terminate?.();
      cached = null;
    },
  };
  cached = { key, sdk: handle };
  return handle;
}
