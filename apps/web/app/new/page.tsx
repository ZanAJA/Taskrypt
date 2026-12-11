"use client";
import { AppSelect } from "@/components/ui/app-select";
import { AppDatePicker } from "@/components/ui/date-picker";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { decodeEventLog, isAddress, parseEther, parseUnits, type Address, type Abi, type Hex } from "viem";
import {
  bountyBoardAbi,
  bountyBoardAddress,
  hasContractAddress
} from "@/lib/contract";
import { AuroraBackground } from "@/components/AuroraBackground";
import { SiteFooter } from "@/components/SiteFooter";
import { shortAddress } from "@/lib/format";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

const erc20Abi = [
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" }
    ],
    outputs: [{ name: "", type: "bool" }]
  },
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" }
    ],
    outputs: [{ name: "", type: "uint256" }]
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }]
  }
] as const satisfies Abi;

const inputClass =
  "h-11 w-full rounded bg-black/55 px-3 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-ash focus:ring-mint/70";

const labelClass = "mb-2 block text-sm font-semibold text-ash";

const primaryButtonClass =
  "aurora-button inline-flex h-11 items-center justify-center gap-2 rounded px-4 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed";

const secondaryButtonClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded bg-white/[0.07] px-4 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/[0.12]";

export default function NewBountyPage() {
  const router = useRouter();
  const { address: account, isConnected } = useAccount();

  const [titleInput, setTitleInput] = useState("");
  const [descriptionInput, setDescriptionInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("Development");
  const [tokenInput, setTokenInput] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [deadlineInput, setDeadlineInput] = useState("");
  const [nowSeconds, setNowSeconds] = useState<bigint>(0n);
  const [metadataInput, setMetadataInput] = useState("");
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showMetaHint, setShowMetaHint] = useState(false);
  const [demoCreated, setDemoCreated] = useState(false);
  const [savingPreview, setSavingPreview] = useState(false);

  const isEth = tokenInput.trim().length === 0;
  const tokenAddress = isEth ? ZERO_ADDRESS : (tokenInput.trim() as Address);
  const tokenValid = isEth || isAddress(tokenInput.trim());

  const decimalsQuery = useReadContract({
    address: tokenValid && !isEth ? tokenAddress : undefined,
    abi: erc20Abi,
    functionName: "decimals",
    query: { enabled: tokenValid && !isEth }
  });
  const decimals = isEth ? 18 : (decimalsQuery.data as number | undefined);

  const allowanceQuery = useReadContract({
    address: tokenValid && !isEth ? tokenAddress : undefined,
    abi: erc20Abi,
    functionName: "allowance",
    args: account && hasContractAddress ? [account, bountyBoardAddress] : undefined,
    query: { enabled: tokenValid && !isEth && Boolean(account) && hasContractAddress }
  });

  const parsedAmount = useMemo(() => {
    if (!amountInput.trim()) return null;
    if (!/^\d+(\.\d+)?$/.test(amountInput.trim())) return null;
    if (decimals !== undefined && (amountInput.trim().split(".")[1]?.length || 0) > decimals) return null;
    try {
      if (isEth) return parseEther(amountInput.trim());
      if (decimals === undefined) return null;
      return parseUnits(amountInput.trim(), decimals);
    } catch {
      return null;
    }
  }, [amountInput, decimals, isEth]);

  const deadlineSeconds = useMemo(() => {
    if (!deadlineInput) return 0n;
    const ms = new Date(deadlineInput).getTime();
    return Number.isFinite(ms) ? BigInt(Math.floor(ms / 1000)) : 0n;
  }, [deadlineInput]);

  const deadlineIsPast =
    deadlineInput !== "" &&
    deadlineSeconds > 0n &&
    nowSeconds > 0n &&
    deadlineSeconds <= nowSeconds;

  const approve = useWriteContract();
  const create = useWriteContract();

  const approveReceipt = useWaitForTransactionReceipt({ hash: approve.data });
  const createReceipt = useWaitForTransactionReceipt({ hash: create.data });

  const needsApproval =
    !isEth &&
    parsedAmount !== null &&
    hasContractAddress &&
    (allowanceQuery.data === undefined || (allowanceQuery.data as bigint) < parsedAmount);
  const submitDisabled =
    (hasContractAddress && (!isConnected || needsApproval)) ||
    create.isPending ||
    createReceipt.isLoading ||
    savingPreview ||
    demoCreated;
  const submitLabel = demoCreated
    ? "Task created"
    : create.isPending || createReceipt.isLoading || savingPreview
      ? "Posting…"
      : "Post task";
  const assetSummary = isEth
    ? "ETH"
    : tokenValid
      ? shortAddress(tokenInput.trim())
      : "Invalid token address";
  const rewardSummary = amountInput.trim() ? `${amountInput.trim()} ${isEth ? "ETH" : "tokens"}` : "Not set";

  async function handleApprove() {
    setFormError(null);
    if (!tokenValid || isEth || parsedAmount === null) return;
    try {
      await approve.writeContractAsync({
        address: tokenAddress,
        abi: erc20Abi,
        functionName: "approve",
        args: [bountyBoardAddress, parsedAmount]
      });
      await allowanceQuery.refetch();
    } catch (error) {
      setFormError((error as Error).message);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (savingPreview || demoCreated || create.isPending) return;
    setFormError(null);
    if (!titleInput.trim()) {
      setFormError("Add a clear task title.");
      return;
    }
    if (!descriptionInput.trim()) {
      setFormError("Describe the work and expected outcome.");
      return;
    }
    if (hasContractAddress && (!isConnected || !account)) {
      setFormError("Connect a wallet first.");
      return;
    }
    if (!tokenValid) {
      setFormError("Invalid token address.");
      return;
    }
    if (parsedAmount === null || parsedAmount <= 0n) {
      setFormError("Enter a positive amount.");
      return;
    }
    if (deadlineSeconds === 0n || deadlineSeconds <= currentUnixSeconds()) {
      setFormError("Deadline must be in the future.");
      return;
    }
    if (needsApproval) {
      setFormError("Approve the token allowance first.");
      return;
    }

    const generatedMetadata = metadataUri({
      title: titleInput.trim(),
      description: descriptionInput.trim(),
      category: categoryInput.trim() || "General"
    });

    if (!hasContractAddress) {
      setSavingPreview(true);
      try {
        const response = await fetch("/api/workspace", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({action:"create",title:titleInput,description:descriptionInput,category:categoryInput,reward:amountInput,asset:isEth?"ETH":tokenAddress,deadline:new Date(Number(deadlineSeconds)*1000).toISOString()}) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to create task.");
        setDemoCreated(true);
        router.push(`/workspace/${result.createdId}`);
      } catch(error) { setFormError(error instanceof Error ? error.message : "Unable to create task."); }
      finally { setSavingPreview(false); }
      return;
    }

    try {
      const functionName = requiresApproval ? "createBountyWithClaimApproval" : "createBounty";
      const hash = await create.writeContractAsync({
        address: bountyBoardAddress,
        abi: bountyBoardAbi,
        functionName,
        args: [tokenAddress, parsedAmount, deadlineSeconds, metadataInput.trim() || generatedMetadata],
        value: isEth ? parsedAmount : 0n
      });
      try{localStorage.setItem("taskrypt:pending-create",JSON.stringify({hash,createdAt:Date.now(),title:titleInput.trim()}));}catch{/* Confirmation still follows the connected wallet. */}
    } catch (error) {
      setFormError((error as Error).message);
    }
  }

  useEffect(() => {
    const deadlineId = window.setTimeout(() => setDeadlineInput(defaultDeadline()), 0);
    return () => window.clearTimeout(deadlineId);
  }, []);

  const refetchAllowance = allowanceQuery.refetch;
  useEffect(() => {
    if (approveReceipt.isSuccess) void refetchAllowance();
  }, [approveReceipt.isSuccess, refetchAllowance]);

  useEffect(() => {
    const updateNow = () => setNowSeconds(currentUnixSeconds());
    const nowId = window.setTimeout(updateNow, 0);
    const intervalId = window.setInterval(updateNow, 30_000);

    return () => {
      window.clearTimeout(nowId);
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (!createReceipt.isSuccess||!createReceipt.data) return;
    let createdId:bigint|undefined;
    for(const log of (createReceipt.data as {logs:Array<{data:Hex;topics:[]|[Hex,...Hex[]]}>}).logs){try{const decoded=decodeEventLog({abi:bountyBoardAbi,data:log.data,topics:log.topics});if(decoded.eventName==="BountyCreated"){createdId=(decoded.args as unknown as {id:bigint}).id;break;}}catch{/* Ignore logs emitted by the payment token. */}}
    try{localStorage.removeItem("taskrypt:pending-create");}catch{/* Optional recovery storage. */}
    const redirectId = window.setTimeout(() => router.push(createdId===undefined?"/bounties":`/bounties/${createdId}`), 400);
    return () => window.clearTimeout(redirectId);
  }, [createReceipt.data,createReceipt.isSuccess, router]);

  return (
    <main className="aurora-shell min-h-screen bg-paper pt-[68px] text-ink">
      <AuroraBackground />

      <section className="relative z-10 mx-auto max-w-5xl px-5 pb-16 pt-12 md:pt-16">
        <p className="eyebrow">Create a task</p>
        <h2 className="anim-rise mt-3 text-4xl font-semibold tracking-[-0.035em] text-white md:text-5xl">
          Fund the outcome, <span className="aurora-text">not the promise.</span>
        </h2>

        <div className="create-layout mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <form
          id="create-task-form"
          onSubmit={handleSubmit}
          className="aurora-panel anim-rise-late grid gap-5 rounded-xl p-5 md:p-6"
        >
          <div className="border-b border-white/[0.07] pb-4">
            <p className="font-semibold text-white">Describe the outcome</p>
            <p className="mt-1 text-sm text-ash">Give builders enough context to judge fit before they apply.</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="title">Task title</label>
            <input
              id="title"
              className={inputClass}
              placeholder="e.g. Audit our wallet connection flow"
              value={titleInput}
              onChange={(event) => setTitleInput(event.target.value)}
              maxLength={96}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_13rem]">
            <div>
              <label className={labelClass} htmlFor="description">Scope and deliverable</label>
              <textarea
                id="description"
                className={`${inputClass} min-h-28 resize-y py-3`}
                placeholder="Explain the problem, what success looks like, and what should be delivered."
                value={descriptionInput}
                onChange={(event) => setDescriptionInput(event.target.value)}
                maxLength={700}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="category">Category</label>
              <AppSelect id="category" className={inputClass} value={categoryInput} onValueChange={(value) => setCategoryInput(value)}>
                {["Development", "Design", "Security", "Research", "Data", "Content"].map((category) => <option key={category}>{category}</option>)}
              </AppSelect>
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-5">
            <p className="font-semibold text-white">Set reward and rules</p>
            <p className="mt-1 text-sm text-ash">Choose the payment asset, deadline, and application method.</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="token">
              Payment asset
            </label>
            <input
              id="token"
              className={`${inputClass} font-mono`}
              placeholder="Leave blank for ETH, or paste a token address"
              value={tokenInput}
              onChange={(event) => setTokenInput(event.target.value)}
            />
            {!tokenValid ? (
              <span className="mt-1 block text-xs text-magenta">Not a valid address.</span>
            ) : null}
          </div>

          <div>
            <label className={labelClass} htmlFor="amount">
              Reward amount
            </label>
            <input
              id="amount"
              className={`${inputClass} font-mono`}
              placeholder={isEth ? "0.1" : "1000"}
              value={amountInput}
              onChange={(event) => setAmountInput(event.target.value)}
              inputMode="decimal"
            />
            <span className="mt-1 block text-xs text-ash">
              {isEth
                ? "The ETH reward will be locked when you post."
                : decimals === undefined
                  ? "Resolving token decimals…"
                  : `Uses ${decimals} decimals.`}
            </span>
          </div>

          <div>
            <AppDatePicker
              id="deadline"
              label="Submission deadline"
              value={deadlineInput}
              onValueChange={setDeadlineInput}
              includeTime
              error={deadlineIsPast}
              placeholder="Pick deadline"
            />
            {deadlineIsPast ? (
              <span className="mt-1 block text-xs text-magenta">
                This date is in the past — the contract will reject it.
              </span>
            ) : null}
          </div>

          <div>
            <label className={labelClass} htmlFor="metadata">
              Metadata URI
            </label>
            <input
              id="metadata"
              className={`${inputClass} font-mono`}
              placeholder="ipfs://… (optional)"
              value={metadataInput}
              onChange={(event) => setMetadataInput(event.target.value)}
            />
            <div className="mt-1.5">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs text-ash hover:text-white transition"
                onClick={() => setShowMetaHint((v) => !v)}
                aria-expanded={showMetaHint}
              >
                {showMetaHint ? "Hide JSON format" : "Show expected JSON format"}
              </button>
              {showMetaHint ? (
                <pre className="mt-2 rounded bg-black/40 p-3 text-[11px] leading-5 text-ash ring-1 ring-white/10 overflow-x-auto">
{`{
  "title": "Build a landing page",
  "description": "Full-page design + responsive layout.",
  "category": "Design"
}`}
                </pre>
              ) : null}
            </div>
          </div>

          <label className="flex items-center gap-3 rounded bg-white/[0.04] p-3 text-sm text-white ring-1 ring-white/10">
            <input
              type="checkbox"
              checked={requiresApproval}
              onChange={(event) => setRequiresApproval(event.target.checked)}
              className="h-4 w-4 accent-mint"
            />
            <span>
              Require my approval before a builder can claim (invite-only)
            </span>
          </label>

          {formError ? (
            <p className="rounded bg-magenta/10 px-3 py-2 text-sm text-magenta ring-1 ring-magenta/30">
              {formError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {needsApproval ? (
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={handleApprove}
                disabled={approve.isPending || approveReceipt.isLoading}
              >
                {approve.isPending || approveReceipt.isLoading
                  ? "Approving…"
                  : "Approve token"}
              </button>
            ) : null}
          </div>

          {createReceipt.isSuccess || demoCreated ? (
            <p className="rounded bg-mint/10 px-3 py-2 text-sm text-mint ring-1 ring-mint/30">
              Task created. Opening its detail page…
            </p>
          ) : null}
        </form>
        <aside className="lg:sticky lg:top-[92px]">
          <div className="rounded-xl border border-blue/20 bg-[#091120]/95 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.32)] backdrop-blur-xl">
            <p className="text-sm font-semibold text-white">Task summary</p>
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-ash">{titleInput.trim() || "Untitled task"}</p>
            <dl className="mt-5 divide-y divide-white/[0.07] border-y border-white/[0.07]">
              <SummaryRow label="Reward" value={rewardSummary} mono />
              <SummaryRow label="Asset" value={assetSummary} mono />
              <SummaryRow label="Deadline" value={formatSummaryDeadline(deadlineInput)} mono />
              <SummaryRow label="Access" value={requiresApproval ? "Approval required" : "Open task"} />
              <SummaryRow label="Network" value={hasContractAddress ? "Base Sepolia" : "Local preview"} />
            </dl>
            {!hasContractAddress ? (
              <p className="mt-4 text-sm leading-6 text-ash">This task will be saved to this browser so you can test the full flow.</p>
            ) : null}
            <button
              className={`${primaryButtonClass} mt-5 w-full`}
              disabled={submitDisabled}
              form="create-task-form"
              type="submit"
            >
              {submitLabel}
            </button>
          </div>
        </aside>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

function SummaryRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 text-sm">
      <dt className="text-ash">{label}</dt>
      <dd className={`text-right font-semibold text-white ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}

function formatSummaryDeadline(value: string) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function defaultDeadline() {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  // YYYY-MM-DDTHH:MM
  const iso = d.toISOString().slice(0, 16);
  return iso;
}

function currentUnixSeconds() {
  return BigInt(Math.floor(Date.now() / 1000));
}

function metadataUri(value: { title: string; description: string; category: string }) {
  return `data:application/json,${encodeURIComponent(JSON.stringify(value))}`;
}
