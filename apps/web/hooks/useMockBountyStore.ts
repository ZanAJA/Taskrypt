"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Address } from "viem";
import { statusFromNumber } from "@/lib/contract";
import type { MockBounty } from "@/lib/mockBounties";

const STORE_KEY = "taskrypt.mockBountyApplications.v1";
const STORE_EVENT = "taskrypt:mock-bounty-store";
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;
const SEVEN_DAYS = 7n * 24n * 60n * 60n;

export type MockApplicationStatus = "Pending" | "Accepted" | "Declined";

export type MockApplication = {
  id: string;
  bountyId: number;
  applicantAddress: Address;
  portfolioUrl: string;
  proposal: string;
  createdAt: number;
  status: MockApplicationStatus;
};

type MockBountyOverride = {
  status?: number;
  hunter?: Address;
  applicationClosedAt?: number;
  acceptedApplicationId?: string;
};

type MockBountyStore = {
  applications: MockApplication[];
  createdBounties: StoredMockBounty[];
  overrides: Record<string, MockBountyOverride>;
};

type StoredMockBounty = Omit<
  MockBounty,
  "amount" | "submissionDeadline" | "reviewDeadline" | "claimedAt" | "disputeRaisedAt"
> & {
  amount: string;
  submissionDeadline: string;
  reviewDeadline: string;
  claimedAt:string;
  disputeRaisedAt:string;
};

export type MockBountyState = {
  applicationDeadline: bigint;
  applicationClosedAt?: number;
  acceptedApplicationId?: string;
  interestCount: number;
  applications: MockApplication[];
};

export type UiMockBounty = MockBounty & MockBountyState;

const seededStore: MockBountyStore = {
  applications: [
    {
      id: "seed-4-a",
      bountyId: 4,
      applicantAddress: "0x1111111111111111111111111111111111111004" as Address,
      portfolioUrl: "https://portfolio.example/wallet-flow",
      proposal:
        "I will audit the connection flow, remove the duplicate modal trigger, and ship a mobile-safe loading state pass.",
      createdAt: unix("2026-05-11T12:00:00Z"),
      status: "Pending"
    },
    {
      id: "seed-4-b",
      bountyId: 4,
      applicantAddress: "0x2222222222222222222222222222222222222004" as Address,
      portfolioUrl: "https://github.com/demo-hunter/wallet-ui",
      proposal:
        "I want to reproduce the double-open bug, patch the modal state machine, and add regression coverage around connect/disconnect.",
      createdAt: unix("2026-05-12T09:30:00Z"),
      status: "Pending"
    },
    {
      id: "seed-0-a",
      bountyId: 0,
      applicantAddress: "0x3333333333333333333333333333333333333000" as Address,
      portfolioUrl: "https://dribbble.com/demo-aurora",
      proposal:
        "I will tune the Cyber Aurora interface for contrast, row spacing, semantic status color, and cleaner repeated actions.",
      createdAt: unix("2026-05-12T15:20:00Z"),
      status: "Pending"
    },
    {
      id: "seed-1-a",
      bountyId: 1,
      applicantAddress: "0x4444444444444444444444444444444444444001" as Address,
      portfolioUrl: "https://github.com/demo-hunter/ipfs-renderer",
      proposal:
        "I will build the metadata resolver, cache empty states, and connect the hydrated fields into the bounty UI.",
      createdAt: unix("2026-05-08T10:00:00Z"),
      status: "Accepted"
    }
  ],
  createdBounties: [],
  overrides: {
    "1": {
      status: 1,
      hunter: "0x4444444444444444444444444444444444444001" as Address,
      applicationClosedAt: unix("2026-05-09T14:00:00Z"),
      acceptedApplicationId: "seed-1-a"
    }
  }
};

const applicationStarts: Record<number, bigint> = {
  4: BigInt(unix("2026-09-01T16:00:00Z")),
  3: BigInt(unix("2026-08-07T18:00:00Z")),
  2: BigInt(unix("2026-08-04T13:00:00Z")),
  1: BigInt(unix("2026-08-08T09:00:00Z")),
  0: BigInt(unix("2026-09-02T21:00:00Z"))
};

export function useMockBountyStore() {
  const [store, setStore] = useState<MockBountyStore>(seededStore);

  useEffect(() => {
    const handleChange = () => setStore(readStore());
    const syncTimer = window.setTimeout(handleChange, 0);

    window.addEventListener(STORE_EVENT, handleChange);
    window.addEventListener("storage", handleChange);

    return () => {
      window.clearTimeout(syncTimer);
      window.removeEventListener(STORE_EVENT, handleChange);
      window.removeEventListener("storage", handleChange);
    };
  }, []);

  const updateStore = useCallback((updater: (current: MockBountyStore) => MockBountyStore) => {
    const next = updater(readStore());
    setStore(next);
    writeStore(next);
  }, []);

  const refreshStore = useCallback(() => {
    setStore(readStore());
  }, []);

  const addApplication = useCallback(
    (bountyId: number, portfolioUrl: string, proposal: string) => {
      const id = `local-${bountyId}-${Date.now()}`;
      const application: MockApplication = {
        id,
        bountyId,
        applicantAddress: localApplicantAddress(bountyId, Date.now()),
        portfolioUrl,
        proposal,
        createdAt: Math.floor(Date.now() / 1000),
        status: "Pending"
      };

      updateStore((current) => ({
        ...current,
        applications: [...current.applications, application]
      }));

      return application;
    },
    [updateStore]
  );

  const acceptApplication = useCallback(
    (bountyId: number, applicationId: string) => {
      let accepted: MockApplication | undefined;

      updateStore((current) => {
        const applications = current.applications.map((application) => {
          if (application.bountyId !== bountyId) return application;
          if (application.id === applicationId) {
            accepted = { ...application, status: "Accepted" };
            return accepted;
          }
          return application.status === "Pending"
            ? { ...application, status: "Declined" as const }
            : application;
        });

        return {
          ...current,
          applications,
          overrides: {
            ...current.overrides,
            [String(bountyId)]: {
              status: 1,
              hunter: accepted?.applicantAddress ?? ZERO_ADDRESS,
              applicationClosedAt: Math.floor(Date.now() / 1000),
              acceptedApplicationId: applicationId
            }
          }
        };
      });
    },
    [updateStore]
  );

  const addBounty = useCallback(
    ({ amount, metadataURI, requiresApproval, submissionDeadline, token, poster }: {
      amount: bigint;
      metadataURI: string;
      requiresApproval: boolean;
      submissionDeadline: bigint;
      token: Address;
      poster?: Address;
    }) => {
      let createdId = 0;

      updateStore((current) => {
        const largestCreatedId = current.createdBounties.reduce(
          (largest, bounty) => Math.max(largest, bounty.id),
          4
        );
        createdId = largestCreatedId + 1;
        const created: StoredMockBounty = {
          id: createdId,
          poster: poster ?? ("0x7A5b0a5e0C3B3d4f3E5a6B7C8D9E0F1a2B3C4D5E" as Address),
          hunter: ZERO_ADDRESS,
          token,
          amount: amount.toString(),
          submissionDeadline: submissionDeadline.toString(),
          reviewDeadline: "0",
          claimedAt:"0",
          disputeRaisedAt:"0",
          disputeRaisedBy:ZERO_ADDRESS,
          submissionHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
          status: 0,
          statusLabel: "Open",
          metadataURI,
          requiresApproval
        };

        return { ...current, createdBounties: [...current.createdBounties, created] };
      });

      return createdId;
    },
    [updateStore]
  );

  return useMemo(
    () => ({
      store,
      addApplication,
      addBounty,
      acceptApplication,
      refreshStore
    }),
    [acceptApplication, addApplication, addBounty, refreshStore, store]
  );
}

export function hydrateCreatedBounties(store: MockBountyStore): MockBounty[] {
  return store.createdBounties.map((bounty) => ({
    ...bounty,
    amount: BigInt(bounty.amount),
    submissionDeadline: BigInt(bounty.submissionDeadline),
    reviewDeadline: BigInt(bounty.reviewDeadline)
    ,claimedAt:BigInt(bounty.claimedAt||"0"),
    disputeRaisedAt:BigInt(bounty.disputeRaisedAt||"0"),
    disputeRaisedBy:bounty.disputeRaisedBy||ZERO_ADDRESS
  }));
}

export function applyMockState(bounty: MockBounty, store: MockBountyStore): UiMockBounty {
  const applications = store.applications.filter((application) => application.bountyId === bounty.id);
  const override = store.overrides[String(bounty.id)];
  const status = override?.status ?? bounty.status;

  return {
    ...bounty,
    status,
    hunter: override?.hunter ?? bounty.hunter,
    statusLabel: statusFromNumber(status),
    applicationDeadline: applicationDeadlineFor(bounty.id),
    applicationClosedAt: override?.applicationClosedAt,
    acceptedApplicationId: override?.acceptedApplicationId,
    interestCount: applications.length,
    applications
  };
}

export function applicationDeadlineFor(bountyId: number) {
  const startedAt = applicationStarts[bountyId] ?? BigInt(Math.floor(Date.now() / 1000));
  return startedAt + SEVEN_DAYS;
}

function readStore(): MockBountyStore {
  if (typeof window === "undefined") return seededStore;
  const raw = window.localStorage.getItem(STORE_KEY);
  if (!raw) return seededStore;

  try {
    const parsed = JSON.parse(raw) as MockBountyStore;
    return {
      applications: Array.isArray(parsed.applications)
        ? mergeSeededApplications(parsed.applications)
        : seededStore.applications,
      createdBounties: Array.isArray(parsed.createdBounties) ? parsed.createdBounties : [],
      overrides: parsed.overrides && typeof parsed.overrides === "object"
        ? { ...seededStore.overrides, ...parsed.overrides }
        : seededStore.overrides
    };
  } catch {
    return seededStore;
  }
}

function writeStore(store: MockBountyStore) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
  window.dispatchEvent(new Event(STORE_EVENT));
}

function mergeSeededApplications(applications: MockApplication[]) {
  const ids = new Set(applications.map((application) => application.id));
  return [
    ...seededStore.applications.filter((application) => !ids.has(application.id)),
    ...applications
  ];
}

function localApplicantAddress(bountyId: number, value: number) {
  const suffix = `${bountyId}${value}`.slice(-40).padStart(40, "5");
  return `0x${suffix}` as Address;
}

function unix(value: string) {
  return Math.floor(new Date(value).getTime() / 1000);
}
