export const chains = {
  baseSepolia: {
    id: 84532,
    name: "Base Sepolia",
    rpcEnv: "RPC_URL",
    addressFile: "shared/addresses/84532.json"
  }
} as const;

export type ChainKey = keyof typeof chains;
