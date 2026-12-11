import "dotenv/config";
import { getAddress, type Address } from "viem";

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

export const config = {
  rpcUrl: requireEnv("RPC_URL"),
  bountyBoardAddress: getAddress(requireEnv("BOUNTY_BOARD_ADDRESS")) as Address,
  startBlock: BigInt(process.env.START_BLOCK ?? "0"),
  confirmationBlocks: BigInt(process.env.CONFIRMATION_BLOCKS ?? "5"),
  maxBlockRange: BigInt(process.env.MAX_BLOCK_RANGE ?? "500"),
  healthPort: Number(process.env.HEALTH_PORT ?? "8080"),
  ipfsGatewayUrl: process.env.IPFS_GATEWAY_URL ?? "https://ipfs.io/ipfs/"
};
