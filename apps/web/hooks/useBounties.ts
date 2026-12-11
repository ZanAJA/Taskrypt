"use client";

import { useMemo } from "react";
import { useReadContract, useReadContracts } from "wagmi";
import {
  bountyBoardAbi,
  bountyBoardAddress,
  hasContractAddress,
  statusFromNumber,
  type OnChainBounty
} from "@/lib/contract";
import { mockBounties } from "@/lib/mockBounties";
import {
  applyMockState,
  hydrateCreatedBounties,
  type UiMockBounty,
  useMockBountyStore
} from "./useMockBountyStore";

export type UiBounty = (OnChainBounty & {
  id: number;
  statusLabel: ReturnType<typeof statusFromNumber>;
}) & Partial<UiMockBounty>;

/** Matches the contract's `getBountiesPage` practical batch size. */
const PAGE_SIZE = 100;

/** Upper bound on eager loading, so a large board cannot fan out unbounded RPC calls. */
const MAX_LOADED = 500;

export function useBountyCount() {
  return useReadContract({
    address: bountyBoardAddress,
    abi: bountyBoardAbi,
    functionName: "bountyCount",
    query: { enabled: hasContractAddress }
  });
}

export function useBounties() {
  const mockStore = useMockBountyStore();
  const countQuery = useBountyCount();
  const count = countQuery.data === undefined ? 0 : Number(countQuery.data);

  // Read the newest `MAX_LOADED` bounties as a window of contract-sized pages.
  // A single page would silently hide everything older than the last 100.
  const loaded = Math.min(count, MAX_LOADED);
  const windowStart = Math.max(0, count - loaded);

  const contracts = useMemo(() => {
    const entries = [];
    for (let offset = 0; offset < loaded; offset += PAGE_SIZE) {
      entries.push({
        address: bountyBoardAddress,
        abi: bountyBoardAbi,
        functionName: "getBountiesPage",
        args: [BigInt(windowStart + offset), BigInt(Math.min(PAGE_SIZE, loaded - offset))]
      });
    }
    return entries;
  }, [loaded, windowStart]);

  const pagesQuery = useReadContracts({
    contracts,
    allowFailure: true,
    query: { enabled: hasContractAddress && count > 0 }
  });

  const { bounties, failedPages } = useMemo(() => {
    if (!hasContractAddress) {
      return {
        bounties: [...hydrateCreatedBounties(mockStore.store), ...mockBounties]
          .map((bounty) => applyMockState(bounty, mockStore.store))
          .sort((a, b) => b.id - a.id),
        failedPages: 0
      };
    }

    const pages = pagesQuery.data;
    if (!pages?.length) return { bounties: [], failedPages: 0 };

    const rows: UiBounty[] = [];
    let failures = 0;
    pages.forEach((entry, pageIndex) => {
      if (entry?.status !== "success" || !Array.isArray(entry.result)) {
        failures += 1;
        return;
      }
      const pageStart = windowStart + pageIndex * PAGE_SIZE;
      (entry.result as OnChainBounty[]).forEach((onChain, index) => {
        rows.push({
          ...onChain,
          id: pageStart + index,
          statusLabel: statusFromNumber(onChain.status)
        });
      });
    });

    return { bounties: rows.sort((a, b) => b.id - a.id), failedPages: failures };
  }, [pagesQuery.data, mockStore.store, windowStart]);

  const partialError =
    failedPages > 0
      ? new Error(
          `${failedPages} of ${contracts.length} task pages could not be read. Some tasks may be missing.`
        )
      : null;

  return {
    bounties,
    isMocked: !hasContractAddress,
    isLoading: hasContractAddress && (countQuery.isPending || pagesQuery.isPending),
    isFetching: hasContractAddress && (countQuery.isFetching || pagesQuery.isFetching),
    /** True when the board holds more tasks than were eagerly loaded. */
    truncated: hasContractAddress && count > loaded,
    totalCount: hasContractAddress ? count : bounties.length,
    refetch: () => {
      if (!hasContractAddress) {
        mockStore.refreshStore();
        return;
      }
      void countQuery.refetch();
      void pagesQuery.refetch();
    },
    error: hasContractAddress ? countQuery.error ?? pagesQuery.error ?? partialError : null
  };
}

export function useBounty(id: number | undefined) {
  const mockStore = useMockBountyStore();
  const enabled = hasContractAddress && id !== undefined && Number.isFinite(id) && id >= 0;
  const query = useReadContract({
    address: bountyBoardAddress,
    abi: bountyBoardAbi,
    functionName: "getBounty",
    args: enabled ? [BigInt(id as number)] : undefined,
    query: { enabled }
  });

  const bounty = useMemo<UiBounty | undefined>(() => {
    if (!hasContractAddress) {
      const mock = [...hydrateCreatedBounties(mockStore.store),...mockBounties].find((item) => item.id === id);
      return mock ? applyMockState(mock, mockStore.store) : undefined;
    }
    if (!query.data || id === undefined) return undefined;
    const onChain = query.data as unknown as OnChainBounty;
    return { ...onChain, id, statusLabel: statusFromNumber(onChain.status) };
  }, [query.data, id, mockStore.store]);

  return {
    bounty,
    ...query,
    isMocked: !hasContractAddress,
    isPending: hasContractAddress && query.isPending,
    error: hasContractAddress ? query.error : null,
    refetch: hasContractAddress
      ? query.refetch
      : async () => {
          mockStore.refreshStore();
          return undefined;
        }
  };
}
