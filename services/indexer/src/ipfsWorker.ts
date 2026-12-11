import { prisma } from "./store.js";
import { config } from "./config.js";

const batchSize = Number(process.env.IPFS_BATCH_SIZE ?? "25");

async function main() {
  const bounties = await prisma.bounty.findMany({
    where: {
      metadataURI: { startsWith: "ipfs://" },
      NOT: {
        metadataURI: {
          in: await cachedUris()
        }
      }
    },
    take: batchSize,
    orderBy: { createdAt: "asc" }
  });

  for (const bounty of bounties) {
    await hydrate(bounty.metadataURI);
  }

  console.log(`Hydrated ${bounties.length} IPFS metadata record(s)`);
}

async function cachedUris() {
  const retryAfter=new Date(Date.now()-15*60*1000);
  const cached = await prisma.ipfsCache.findMany({ where:{OR:[{status:"Ready"},{status:"Failed",fetchedAt:{gt:retryAfter}}]},select: { uri: true } });
  return cached.map((item: { uri: string }) => item.uri);
}

async function hydrate(uri: string) {
  try {
    const response = await fetch(toGatewayUrl(uri));
    if (!response.ok) {
      throw new Error(`Gateway returned ${response.status}`);
    }

    const content = (await response.json()) as object;
    await prisma.ipfsCache.upsert({
      where: { uri },
      update: {
        status: "Ready",
        content,
        error: null,
        fetchedAt: new Date()
      },
      create: {
        uri,
        status: "Ready",
        content,
        fetchedAt: new Date()
      }
    });
  } catch (error) {
    await prisma.ipfsCache.upsert({
      where: { uri },
      update: {
        status: "Failed",
        error: error instanceof Error ? error.message : String(error),
        fetchedAt: new Date()
      },
      create: {
        uri,
        status: "Failed",
        error: error instanceof Error ? error.message : String(error),
        fetchedAt: new Date()
      }
    });
  }
}

function toGatewayUrl(uri: string) {
  const gateway = config.ipfsGatewayUrl.endsWith("/")
    ? config.ipfsGatewayUrl
    : `${config.ipfsGatewayUrl}/`;
  return `${gateway}${uri.replace("ipfs://", "")}`;
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
