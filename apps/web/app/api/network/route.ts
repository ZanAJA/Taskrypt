import { createPublicClient, http, isAddress, formatEther, formatUnits, erc20Abi } from "viem";
import { baseSepolia } from "viem/chains";
import { bountyBoardAbi, bountyBoardAddress, hasContractAddress } from "@/lib/contract";
import { clientRateKey } from "@/lib/server/workspace-session";
import { limitWorkspaceActions } from "@/lib/server/workspace-limits";

export const dynamic = "force-dynamic";

const client = createPublicClient({
  chain: baseSepolia,
  transport: http(process.env.NEXT_PUBLIC_RPC_URL, { timeout: 12000, retryCount: 1 }),
});

export async function GET(request: Request) {
  try {
    try {
      limitWorkspaceActions(clientRateKey(request), "network", 40);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Too many requests.";
      return Response.json({ error: message }, { status: 429 });
    }

    const params = new URL(request.url).searchParams;
    const hash = params.get("hash");
    const address = params.get("address");
    if (hash) {
      if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error("Enter a valid transaction hash.");
      const head = await client.getBlockNumber();
      try {
        const receipt = await client.getTransactionReceipt({ hash: hash as `0x${string}` });
        return Response.json({
          hash,
          status: receipt.status,
          confirmations: (head - receipt.blockNumber + 1n).toString(),
          fee: formatEther(receipt.gasUsed * receipt.effectiveGasPrice),
          block: receipt.blockNumber.toString(),
        });
      } catch (error) {
        if (error instanceof Error && error.name === "TransactionReceiptNotFoundError") {
          return Response.json({ hash, status: "Pending or not found on Base Sepolia", confirmations: "0" });
        }
        throw error;
      }
    }
    if (address) {
      if (!isAddress(address)) throw new Error("Enter a valid wallet address.");
      const token = params.get("token");
      if (token) {
        if (!isAddress(token)) throw new Error("Enter a valid token contract.");
        const [balance, decimals, symbol] = await Promise.all([
          client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [address] }),
          client.readContract({ address: token, abi: erc20Abi, functionName: "decimals" }),
          client.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }),
        ]);
        return Response.json({ address, token, balance: formatUnits(balance, decimals), decimals, symbol });
      }
      return Response.json({
        address,
        balance: formatEther(await client.getBalance({ address })),
        symbol: "ETH",
        decimals: 18,
      });
    }
    if (!hasContractAddress) return Response.json({ configured: false, events: [], next: null });
    const head = await client.getBlockNumber();
    const cursor = params.get("before");
    if (cursor && !/^\d{1,16}$/.test(cursor)) throw new Error("Invalid block cursor.");
    const to = cursor ? BigInt(cursor) : head - 3n;
    if (to < 0n || to > head) throw new Error("Block unavailable.");
    const from = to > 499n ? to - 499n : 0n;
    const logs = await client.getContractEvents({
      address: bountyBoardAddress,
      abi: bountyBoardAbi,
      fromBlock: from,
      toBlock: to,
    });
    return Response.json({
      configured: true,
      head: head.toString(),
      from: from.toString(),
      to: to.toString(),
      next: from > 0n ? (from - 1n).toString() : null,
      events: logs.reverse().map((log) => ({
        name: log.eventName,
        hash: log.transactionHash,
        block: log.blockNumber?.toString(),
        index: log.logIndex,
        confirmations: log.blockNumber ? (head - log.blockNumber + 1n).toString() : "0",
      })),
    });
  } catch {
    return Response.json(
      { error: "Unable to load network data. Check your input or try again shortly." },
      { status: 502 },
    );
  }
}
