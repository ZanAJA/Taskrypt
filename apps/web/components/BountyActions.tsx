"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { isAddress, keccak256, stringToBytes, type Address, type Hex } from "viem";
import { bountyBoardAbi, bountyBoardAddress, hasContractAddress } from "@/lib/contract";
import { shortAddress } from "@/lib/format";
import type { UiBounty } from "@/hooks/useBounties";
import { useMockBountyStore } from "@/hooks/useMockBountyStore";
import { applicationWindowState } from "@/lib/applicationWindow";
import { useToast } from "@/components/Toast";
import { rememberSubmissionReference } from "@/lib/chain-activity";
import { useQuery } from "@tanstack/react-query";

const primary =
  "aurora-button inline-flex h-10 items-center justify-center gap-2 rounded px-3 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed";

const secondary =
  "inline-flex h-10 items-center justify-center gap-2 rounded bg-white/[0.07] px-3 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/[0.12] disabled:opacity-50 disabled:cursor-not-allowed";

const danger =
  "inline-flex h-10 items-center justify-center gap-2 rounded bg-magenta/10 px-3 text-sm font-semibold text-magenta ring-1 ring-magenta/40 transition hover:bg-magenta/20 disabled:opacity-50 disabled:cursor-not-allowed";

const inputClass =
  "h-10 w-full rounded bg-black/55 px-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-ash focus:ring-mint/70";

const textareaClass =
  "min-h-28 w-full resize-y rounded bg-black/55 px-3 py-2 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-ash focus:ring-mint/70";

const labelClass = "mb-1 block text-xs font-semibold uppercase tracking-normal text-ash";

type Props = {
  bounty: UiBounty;
  onMutated: () => void;
};

export function BountyActions({ bounty, onMutated }: Props) {
  const { address: account, isConnected } = useAccount();

  const arbitratorQuery = useReadContract({
    address: bountyBoardAddress,
    abi: bountyBoardAbi,
    functionName: "arbitrator",
    query: { enabled: hasContractAddress }
  });
  const arbitrator = arbitratorQuery.data as Address | undefined;
  const claimGraceQuery=useReadContract({address:bountyBoardAddress,abi:bountyBoardAbi,functionName:"claimGracePeriod",query:{enabled:hasContractAddress}});
  const disputeTimeoutQuery=useReadContract({address:bountyBoardAddress,abi:bountyBoardAbi,functionName:"disputeTimeout",query:{enabled:hasContractAddress}});

  const hasAppliedQuery = useReadContract({
    address: bountyBoardAddress,
    abi: bountyBoardAbi,
    functionName: "hasApplied",
    args: account ? [BigInt(bounty.id), account] : undefined,
    query: { enabled: hasContractAddress && Boolean(account) && bounty.requiresApproval }
  });
  const alreadyApplied = Boolean(hasAppliedQuery.data);
  const applicationsQuery=useQuery<{configured:boolean;applications:{hunter:Address;status:string}[]}>({queryKey:["indexed-applications",bounty.id],enabled:hasContractAddress&&bounty.requiresApproval,queryFn:async()=>{const response=await fetch(`/api/indexed-applications?bounty=${bounty.id}`,{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Applicant list unavailable");return data;},refetchInterval:15000});

  const write = useWriteContract();
  const writeHash = write.data;
  const resetWrite = write.reset;
  const receipt = useWaitForTransactionReceipt({
    hash: writeHash,
    query: { enabled: Boolean(writeHash) }
  });

  const { addToast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [submissionInput, setSubmissionInput] = useState("");
  const [hunterInput, setHunterInput] = useState("");
  const [metadataInput,setMetadataInput]=useState(bounty.metadataURI||"");
  const [now, setNow] = useState<bigint>(0n);

  useEffect(() => {
    const updateNow = () => setNow(BigInt(Math.floor(Date.now() / 1000)));
    updateNow();
    const intervalId = window.setInterval(updateNow, 30_000);

    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!receipt.isSuccess || !receipt.data || !writeHash) {
      return;
    }

    addToast("Transaction confirmed.", "success");
    const refreshId = window.setTimeout(() => {
      onMutated();
      resetWrite();
    }, 100);

    return () => window.clearTimeout(refreshId);
  }, [addToast, onMutated, receipt.data, receipt.isSuccess, resetWrite, writeHash]);

  const isPoster =
    account !== undefined && account.toLowerCase() === bounty.poster.toLowerCase();
  const isHunter =
    account !== undefined &&
    bounty.hunter !== "0x0000000000000000000000000000000000000000" &&
    account.toLowerCase() === bounty.hunter.toLowerCase();
  const isArbitrator =
    account !== undefined && arbitrator !== undefined &&
    account.toLowerCase() === arbitrator.toLowerCase();

  const submissionPassed = now > bounty.submissionDeadline;
  const reviewPassed =
    bounty.reviewDeadline !== 0n && now > bounty.reviewDeadline;
  const staleClaimPassed=bounty.claimedAt!==0n&&now>bounty.claimedAt+((claimGraceQuery.data as bigint|undefined)??0n);
  const disputeTimeoutPassed=bounty.disputeRaisedAt!==0n&&now>bounty.disputeRaisedAt+((disputeTimeoutQuery.data as bigint|undefined)??0n);

  async function call(
    functionName: string,
    args: readonly unknown[] = [],
    value: bigint = 0n
  ) {
    setError(null);
    try {
      return await write.writeContractAsync({
        address: bountyBoardAddress,
        abi: bountyBoardAbi,
        functionName,
        args,
        value
      });
    } catch (err) {
      const msg = (err as Error).message ?? "Transaction failed.";
      setError(msg);
      addToast(msg.length > 120 ? msg.slice(0, 117) + "…" : msg, "error");
      return undefined;
    }
  }

  if (!hasContractAddress) {
    return <MockBountyActions bounty={bounty} now={now} onMutated={onMutated} />;
  }
  if (!isConnected) {
    return <Hint>Connect a wallet to act on this task.</Hint>;
  }

  const buttons: React.ReactNode[] = [];

  // ----- Open -----
  if (bounty.statusLabel === "Open" && !submissionPassed) {
    if (!isPoster && !bounty.requiresApproval) {
      buttons.push(
        <button
          key="claim"
          className={primary}
          disabled={write.isPending || receipt.isLoading}
          onClick={() => call("claimBounty", [BigInt(bounty.id)])}
        >
          Claim this task
        </button>
      );
    }
    if (!isPoster && bounty.requiresApproval && !alreadyApplied) {
      buttons.push(
        <button
          key="apply"
          className={primary}
          disabled={write.isPending || receipt.isLoading}
          onClick={() => call("applyToBounty", [BigInt(bounty.id)])}
        >
          Apply for this task
        </button>
      );
    }
    if (!isPoster && bounty.requiresApproval && alreadyApplied) {
      buttons.push(
        <Hint key="applied">You have applied. Waiting on the poster to accept.</Hint>
      );
    }
    if (isPoster) {
      buttons.push(
        <button
          key="cancel"
          className={danger}
          disabled={write.isPending || receipt.isLoading}
          onClick={() => call("cancelOpen", [BigInt(bounty.id)])}
        >
          Cancel & refund
        </button>
      );
    }
    if(isPoster){buttons.push(<div key="metadata" className="w-full"><label className={labelClass}>Update task metadata</label><div className="flex gap-2"><input className={inputClass} value={metadataInput} onChange={event=>setMetadataInput(event.target.value)} placeholder="ipfs://… or data URI"/><button className={secondary} disabled={!metadataInput.trim()||metadataInput.trim()===bounty.metadataURI||write.isPending||receipt.isLoading} onClick={()=>call("updateMetadata",[BigInt(bounty.id),metadataInput.trim()])}>Update</button></div></div>)}
    if (isPoster && bounty.requiresApproval) {
      const applicants=applicationsQuery.data?.applications.filter(item=>item.status==="Pending")||[];
      buttons.push(
        <div key="accept" className="w-full">
          {applicants.length?<div className="mb-3 grid gap-2"><span className={labelClass}>Indexed applicants</span>{applicants.map(application=><div className="flex items-center justify-between gap-3 rounded bg-white/[0.04] p-3 ring-1 ring-white/10" key={application.hunter}><code className="text-xs">{shortAddress(application.hunter)}</code><button className={secondary} disabled={write.isPending||receipt.isLoading} onClick={()=>call("acceptHunter",[BigInt(bounty.id),application.hunter])}>Accept</button></div>)}</div>:applicationsQuery.isError?<Hint>Applicant list is unavailable. Paste a verified address below.</Hint>:null}
          <label className={labelClass}>Accept builder by address</label>
          <div className="flex gap-2">
            <input
              className={inputClass}
              placeholder="0x…"
              value={hunterInput}
              onChange={(e) => setHunterInput(e.target.value)}
            />
            <button
              className={secondary}
              disabled={
                !isAddress(hunterInput.trim()) || write.isPending || receipt.isLoading
              }
              onClick={() => call("acceptHunter", [BigInt(bounty.id), hunterInput.trim()])}
            >
              Accept
            </button>
          </div>
        </div>
      );
    }
  }

  // Reclaim after submission deadline (Open or Claimed but no submission)
  if (
    isPoster &&
    submissionPassed &&
    (bounty.statusLabel === "Open" || bounty.statusLabel === "Claimed")
  ) {
    buttons.push(
      <button
        key="reclaim"
        className={danger}
        disabled={write.isPending || receipt.isLoading}
        onClick={() => call("reclaimExpired", [BigInt(bounty.id)])}
      >
        Reclaim escrow (deadline passed)
      </button>
    );
  }

  // ----- Claimed -----
  if (bounty.statusLabel === "Claimed" && isHunter && !submissionPassed) {
    buttons.push(
      <div key="submit" className="w-full">
        <label className={labelClass}>Submission CID or 0x… hash</label>
        <div className="flex gap-2">
          <input
            className={inputClass}
            placeholder="ipfs://… or 0x<32-byte hash>"
            value={submissionInput}
            onChange={(e) => setSubmissionInput(e.target.value)}
          />
          <button
            className={primary}
            disabled={
              submissionInput.trim().length === 0 ||
              write.isPending ||
              receipt.isLoading
            }
            onClick={async()=>{const reference=submissionInput.trim();const proofHash=toBytes32(reference);const transaction=await call("submitWork",[BigInt(bounty.id),proofHash]);if(transaction)rememberSubmissionReference(bounty.id,proofHash,reference,transaction as Hex);}}
          >
            Submit work
          </button>
        </div>
      </div>
    );
  }
  if(bounty.statusLabel==="Claimed"&&isPoster&&staleClaimPassed&&!submissionPassed){buttons.push(<button key="reopen-stale" className={secondary} disabled={write.isPending||receipt.isLoading} onClick={()=>call("revokeStaleClaim",[BigInt(bounty.id)])}>Reopen stale claim</button>)}

  // ----- Submitted -----
  if (bounty.statusLabel === "Submitted") {
    if (isPoster) {
      buttons.push(
        <button
          key="approve"
          className={primary}
          disabled={write.isPending || receipt.isLoading}
          onClick={() => call("approveSubmission", [BigInt(bounty.id)])}
        >
          Approve & pay
        </button>
      );
    }
    if ((isPoster || isHunter) && !reviewPassed) {
      buttons.push(
        <button
          key="dispute"
          className={danger}
          disabled={write.isPending || receipt.isLoading}
          onClick={() => call("raiseDispute", [BigInt(bounty.id)])}
        >
          Raise dispute
        </button>
      );
    }
    if (isHunter && reviewPassed) {
      buttons.push(
        <button
          key="force"
          className={primary}
          disabled={write.isPending || receipt.isLoading}
          onClick={() => call("forceClaim", [BigInt(bounty.id)])}
        >
          Force claim (review timed out)
        </button>
      );
    }
  }

  // ----- Disputed -----
  if (bounty.statusLabel === "Disputed" && isArbitrator) {
    buttons.push(
      <button
        key="resolve-poster"
        className={secondary}
        disabled={write.isPending || receipt.isLoading}
        onClick={() => call("resolveDispute", [BigInt(bounty.id), bounty.poster])}
      >
        Resolve → poster ({shortAddress(bounty.poster)})
      </button>
    );
    if (bounty.hunter !== "0x0000000000000000000000000000000000000000") {
      buttons.push(
        <button
          key="resolve-hunter"
          className={primary}
          disabled={write.isPending || receipt.isLoading}
          onClick={() => call("resolveDispute", [BigInt(bounty.id), bounty.hunter])}
        >
        Resolve → builder ({shortAddress(bounty.hunter)})
        </button>
      );
    }
  }

  if (
    bounty.statusLabel === "Disputed" &&
    !isArbitrator &&
    arbitrator
  ) {
    buttons.push(
      <Hint key="awaiting">
        Awaiting arbitrator ({shortAddress(arbitrator)}) to resolve the dispute.
      </Hint>
    );
  }
  if(bounty.statusLabel==="Disputed"&&(isPoster||isHunter)&&disputeTimeoutPassed){buttons.push(<button key="resolve-timeout" className={primary} disabled={write.isPending||receipt.isLoading} onClick={()=>call("resolveDisputeTimeout",[BigInt(bounty.id)])}>Resolve timed-out dispute</button>)}

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-3">{buttons}</div>
      {write.isPending || receipt.isLoading ? (
        <p className="text-xs text-ash">
          {write.isPending ? "Waiting for wallet signature…" : "Waiting for confirmation…"}
        </p>
      ) : null}
      {receipt.isSuccess ? (
        <p className="rounded bg-mint/10 px-3 py-2 text-xs text-mint ring-1 ring-mint/30">
          Transaction confirmed.
        </p>
      ) : null}
      {error ? (
        <p className="rounded bg-magenta/10 px-3 py-2 text-xs text-magenta ring-1 ring-magenta/30">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function MockBountyActions({
  bounty,
  now,
  onMutated
}: {
  bounty: UiBounty;
  now: bigint;
  onMutated: () => void;
}) {
  const { addApplication, acceptApplication } = useMockBountyStore();
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [proposal, setProposal] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applications = bounty.applications ?? [];
  const acceptedApplication = applications.find(
    (application) => application.id === bounty.acceptedApplicationId
  ) ?? applications.find((application) => application.status === "Accepted");
  const pendingApplications = applications.filter((application) => application.status === "Pending");
  const timer = applicationWindowState({
    deadline: bounty.applicationDeadline,
    closedAt: bounty.applicationClosedAt,
    status: bounty.statusLabel,
    now
  });
  const canApply = bounty.statusLabel === "Open" && timer.isOpen;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!portfolioUrl.trim()) {
      setError("Add a portfolio link before submitting interest.");
      return;
    }
    if (!proposal.trim()) {
      setError("Describe what you want to make before submitting interest.");
      return;
    }

    addApplication(bounty.id, portfolioUrl.trim(), proposal.trim());
    setPortfolioUrl("");
    setProposal("");
    setMessage("Interest submitted. The poster can now review your portfolio and proposal.");
    onMutated();
  }

  function handleAccept(applicationId: string) {
    acceptApplication(bounty.id, applicationId);
    setMessage("Application accepted. The task is now claimed and the 7-day timer has ended.");
    onMutated();
  }

  return (
    <div className="grid gap-5">
      <div className="grid gap-3 rounded bg-white/[0.04] p-4 ring-1 ring-white/10 md:grid-cols-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-normal text-ash">
            Interested builders
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white">{bounty.interestCount ?? 0}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-normal text-ash">
            7-day timer
          </p>
          <p className={`mt-1 font-mono text-sm font-semibold ${timer.isOpen ? "text-mint" : "text-ash"}`}>
            {timer.label}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-normal text-ash">
            Selection
          </p>
          <p className="mt-1 text-sm font-semibold text-white">
            {acceptedApplication ? (
              <>Accepted <span className="font-mono">{shortAddress(acceptedApplication.applicantAddress)}</span></>
            ) : "No builder accepted yet"}
          </p>
        </div>
      </div>

      {canApply ? (
        <form className="grid gap-3" onSubmit={handleSubmit}>
          <div>
            <label className={labelClass} htmlFor="portfolio-url">
              Portfolio link
            </label>
            <input
              id="portfolio-url"
              className={inputClass}
              placeholder="https://your-portfolio.com or GitHub profile"
              value={portfolioUrl}
              onChange={(event) => setPortfolioUrl(event.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="proposal">
              What do you want to make?
            </label>
            <textarea
              id="proposal"
              className={textareaClass}
              placeholder="Describe your approach, what you will build, and why you are a good fit."
              value={proposal}
              onChange={(event) => setProposal(event.target.value)}
            />
          </div>
          <button className={primary} type="submit">
            Submit interest
          </button>
        </form>
      ) : (
        <Hint>
          Interest submissions are closed. Once a poster accepts one application, the task becomes
          claimed and the timer ends immediately.
        </Hint>
      )}

      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold text-white">Poster review queue</h4>
          <span className="text-xs text-ash"><span className="font-mono">{pendingApplications.length}</span> pending</span>
        </div>
        {applications.length === 0 ? (
          <Hint>No builders have submitted interest yet.</Hint>
        ) : (
          applications.map((application) => (
            <div
              className="rounded bg-black/35 p-4 ring-1 ring-white/10"
              key={application.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-semibold text-white">
                    {shortAddress(application.applicantAddress)}
                  </p>
                  <a
                    className="mt-1 block break-all text-xs font-semibold text-mint hover:text-white"
                    href={application.portfolioUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {application.portfolioUrl}
                  </a>
                </div>
                <span className="rounded bg-white/[0.06] px-2 py-1 text-xs font-semibold text-ash ring-1 ring-white/10">
                  {application.status}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-ash">{application.proposal}</p>
              {bounty.statusLabel === "Open" && timer.isOpen && application.status === "Pending" ? (
                <button
                  className={`${secondary} mt-3`}
                  type="button"
                  onClick={() => handleAccept(application.id)}
                >
                  Accept this builder
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>

      {message ? (
        <p className="rounded bg-mint/10 px-3 py-2 text-xs text-mint ring-1 ring-mint/30">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded bg-magenta/10 px-3 py-2 text-xs text-magenta ring-1 ring-magenta/30">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function toBytes32(input: string): Hex {
  if (input.startsWith("0x") && input.length === 66) return input as Hex;
  return keccak256(stringToBytes(input));
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded bg-white/[0.04] px-3 py-2 text-xs text-ash ring-1 ring-white/10">
      {children}
    </p>
  );
}
