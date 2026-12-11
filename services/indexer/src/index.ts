import { createServer } from "node:http";
import { createPublicClient, http } from "viem";
import { baseSepolia } from "viem/chains";
import { bountyBoardAbi } from "./contractAbi.js";
import { config } from "./config.js";
import {
  getCheckpoint,
  prisma,
  processBountyBoardLogs,
  type BountyBoardEvent
} from "./store.js";

const client = createPublicClient({
  chain: baseSepolia,
  transport: http(config.rpcUrl)
});

const RPC_TIMEOUT_MS = 30_000;
const MAX_RETRY_ATTEMPTS = 5;
type IndexedBounty={id:bigint;poster:string;hunter:string|null;token:string;amount:string;metadataURI:string;requiresApproval:boolean;submissionHash:string|null;status:string;submissionDeadline:bigint;reviewDeadline:bigint|null;createdAtBlock:bigint;updatedAt:Date;createdAt:Date};
type IndexedApplication={id:string;bountyId:bigint;hunter:string;status:string;createdAt:Date;updatedAt:Date};

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_RETRY_ATTEMPTS; attempt++) {
    try {
      return await Promise.race([
        fn(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("RPC call timed out")), RPC_TIMEOUT_MS)
        )
      ]);
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRY_ATTEMPTS - 1) {
        const delay = 1000 * 2 ** attempt;
        console.warn(`RPC attempt ${attempt + 1} failed, retrying in ${delay}ms:`, err);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

let lastIndexedBlock: bigint | null = null;
let lastError: string | null = null;
let ready = false;
let stopping = false;
let unwatch: (() => void) | undefined;
let processing = Promise.resolve();

const healthServer = createServer(async (request, response) => {
  response.setHeader("content-type", "application/json");
  const url = new URL(request.url || "/", "http://localhost");
  if (request.method !== "GET") { response.writeHead(405); response.end(JSON.stringify({error:"Read-only API"})); return; }
  if(url.pathname==="/applications"){
    try{const bounty=url.searchParams.get("bounty");if(!bounty||!/^\d{1,20}$/.test(bounty))throw new Error("Invalid bounty");const applications=await prisma.application.findMany({where:{bountyId:BigInt(bounty)},orderBy:{createdAt:"asc"}});response.end(JSON.stringify({applications},(_key,value)=>typeof value==="bigint"?value.toString():value));}catch{response.writeHead(400);response.end(JSON.stringify({error:"Unable to read applications."}));}return;
  }
  if (url.pathname === "/tasks") {
    try {
      const status = url.searchParams.get("status") || undefined;
      if(status && !["Open","Claimed","Submitted","Paid","Disputed","Resolved","Refunded"].includes(status)) throw new Error("Invalid status");
      const cursor = url.searchParams.get("before");
      if(cursor && !/^\d{1,20}$/.test(cursor))throw new Error("Invalid cursor");
      const limit = Math.max(1,Math.min(50,Number(url.searchParams.get("limit"))||20));
      const search=(url.searchParams.get("search")||"").trim().slice(0,200);
      const scanLimit=search?200:limit+1;
      const candidates=await prisma.bounty.findMany({where:{...(status?{status}:{}),...(cursor?{id:{lt:BigInt(cursor)}}:{})},orderBy:{id:"desc"},take:scanLimit}) as IndexedBounty[];
      const uris=candidates.map(item=>item.metadataURI);
      const [cached,applications]=await Promise.all([
        prisma.ipfsCache.findMany({where:{uri:{in:uris},status:"Ready"},select:{uri:true,content:true}}),
        prisma.application.findMany({where:{bountyId:{in:candidates.map(item=>item.id)}},orderBy:{createdAt:"asc"}})
      ]) as [{uri:string;content:unknown}[],IndexedApplication[]];
      const metadataByUri=new Map(cached.map(item=>[item.uri,item.content]));
      const hydrated=candidates.map(item=>{let metadata:unknown=metadataByUri.get(item.metadataURI);if(!metadata&&item.metadataURI.startsWith("data:application/json,")){try{metadata=JSON.parse(decodeURIComponent(item.metadataURI.slice(item.metadataURI.indexOf(",")+1)));}catch{/* Keep malformed metadata empty. */}}return {...item,metadata:metadata||null,applications:applications.filter(application=>application.bountyId===item.id)};});
      const needle=search.toLowerCase();
      const matched=search?hydrated.filter(item=>`${item.poster} ${item.hunter||""} ${item.metadataURI} ${JSON.stringify(item.metadata||{})}`.toLowerCase().includes(needle)):hydrated;
      const tasks=matched.slice(0,limit);const hasMore=matched.length>limit||candidates.length===scanLimit;
      const next=hasMore?(search?candidates.at(-1)?.id:tasks.at(-1)?.id)?.toString()||null:null;
      response.end(JSON.stringify({tasks,next,lastIndexedBlock:lastIndexedBlock?.toString(),ready},(_key,value)=>typeof value==="bigint"?value.toString():value));
    } catch {response.writeHead(400);response.end(JSON.stringify({error:"Unable to read indexed tasks. Check the query or indexer database."}));}
    return;
  }
  if(!["/","/healthz"].includes(url.pathname)){response.writeHead(404);response.end(JSON.stringify({error:"Not found"}));return;}
  response.end(
    JSON.stringify({
      ok: ready && !lastError,
      ready,
      contract: config.bountyBoardAddress,
      lastIndexedBlock: lastIndexedBlock?.toString() ?? null,
      lastError
    })
  );
});

healthServer.listen(config.healthPort, () => {
  console.log(`Health check listening on :${config.healthPort}/healthz`);
});

console.log(`Indexing BountyBoard at ${config.bountyBoardAddress}`);

async function main() {
  const head = await withRetry(() => client.getBlockNumber());
  await processSafeHead(head);
  ready = true;

  unwatch = client.watchBlockNumber({
    emitOnBegin: true,
    onBlockNumber: (blockNumber) => {
      processing = processing.then(() => processSafeHead(blockNumber)).catch((error: unknown) => {
        lastError = error instanceof Error ? error.message : String(error);
        console.error(error);
      });
    },
    onError: (error) => {
      lastError = error instanceof Error ? error.message : String(error);
      console.error(error);
    }
  });
}

async function processSafeHead(head: bigint) {
  if (stopping) return;
  const targetBlock = safeHead(head);
  const checkpoint = await getCheckpoint(config.bountyBoardAddress);
  const fromBlock = checkpoint === null ? config.startBlock : checkpoint + 1n;

  if (fromBlock > targetBlock) {
    return;
  }

  await backfillRange(fromBlock, targetBlock);
}

async function backfillRange(fromBlock: bigint, toBlock: bigint) {
  let start = fromBlock;

  while (start <= toBlock && !stopping) {
    const end = minBigInt(start + config.maxBlockRange - 1n, toBlock);
    const logs = await withRetry(() =>
      client.getContractEvents({
        address: config.bountyBoardAddress,
        abi: bountyBoardAbi,
        fromBlock: start,
        toBlock: end,
        strict: true
      })
    );

    await processBountyBoardLogs(logs as BountyBoardEvent[], config.bountyBoardAddress, end);
    lastIndexedBlock = end;
    lastError = null;

    console.log(`Indexed blocks ${start.toString()}-${end.toString()} (${logs.length} logs)`);
    start = end + 1n;
  }
}

function safeHead(head: bigint) {
  return head > config.confirmationBlocks ? head - config.confirmationBlocks : 0n;
}

function minBigInt(a: bigint, b: bigint) {
  return a < b ? a : b;
}

async function shutdown(signal: NodeJS.Signals) {
  if (stopping) return;
  stopping = true;
  console.log(`Received ${signal}, shutting down indexer`);

  unwatch?.();
  healthServer.close();
  await processing;
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

main().catch(async (error: unknown) => {
  lastError = error instanceof Error ? error.message : String(error);
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
