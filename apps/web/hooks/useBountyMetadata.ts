"use client";

import { useQuery } from "@tanstack/react-query";
import { readInlineMetadata, type BountyMetadata } from "@/lib/bounty-metadata";

const DEFAULT_GATEWAY = "https://ipfs.io/ipfs/";

const gatewayBase =
  (process.env.NEXT_PUBLIC_IPFS_GATEWAY ?? DEFAULT_GATEWAY).replace(/\/?$/, "/");

export type { BountyMetadata };

function resolve(uri: string) {
  if (uri.startsWith("ipfs://")) {
    return gatewayBase + uri.slice("ipfs://".length);
  }
  if (uri.startsWith("http://") || uri.startsWith("https://")) {
    return uri;
  }
  if (uri.startsWith("data:")) {
    return uri;
  }
  return null;
}

export function useBountyMetadata(uri: string | undefined) {
  const isInline = Boolean(uri?.startsWith("data:"));
  const inlineMetadata = isInline && uri ? readInlineMetadata(uri) : undefined;

  return useQuery<BountyMetadata | null>({
    queryKey: ["bounty-metadata", uri],
    enabled: Boolean(uri) && !isInline,
    initialData: inlineMetadata,
    staleTime: 60_000,
    queryFn: async () => {
      if (!uri) return null;
      const resolved = resolve(uri);
      if (!resolved) return null;
      const response = await fetch(resolved, { method: "GET" });
      if (!response.ok) {
        throw new Error(`Metadata fetch failed: ${response.status}`);
      }
      const data = await response.json();
      return data as BountyMetadata;
    }
  });
}
