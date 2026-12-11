"use client";

import type { BountyStatus } from "@/lib/contract";

const STEPS: ReadonlyArray<{ label: string; status: BountyStatus }> = [
  { label: "Open", status: "Open" },
  { label: "Claimed", status: "Claimed" },
  { label: "Submitted", status: "Submitted" },
  { label: "Paid", status: "Paid" }
];

const TERMINAL_SUCCESS: BountyStatus[] = ["Paid", "Resolved"];
const TERMINAL_FAIL: BountyStatus[] = ["Refunded", "Disputed"];

function indexFor(status: BountyStatus) {
  if (status === "Open") return 0;
  if (status === "Claimed") return 1;
  if (status === "Submitted") return 2;
  if (status === "Disputed") return 2;
  if (status === "Paid") return 3;
  if (status === "Resolved") return 3;
  if (status === "Refunded") return 3;
  return 0;
}

export function StatusFlow({ status }: { status: BountyStatus }) {
  const activeIdx = indexFor(status);
  const terminalSuccess = TERMINAL_SUCCESS.includes(status);
  const terminalFail = TERMINAL_FAIL.includes(status);

  return (
    <div className="status-flow" role="list" aria-label="Task lifecycle">
      {STEPS.map((step, idx) => {
        const isActive = idx === activeIdx;
        const isPast = idx < activeIdx;
        const isFuture = idx > activeIdx;
        let toneClass = "is-pending";
        if (isActive) toneClass = terminalFail ? "is-active-fail" : "is-active";
        else if (isPast) toneClass = terminalSuccess ? "is-done-success" : "is-done";

        const stepLabel =
          idx === activeIdx && status === "Disputed"
            ? "Disputed"
            : idx === activeIdx && status === "Refunded"
              ? "Refunded"
              : idx === activeIdx && status === "Resolved"
                ? "Resolved"
                : step.label;

        return (
          <div key={step.label} role="listitem" className={`status-step ${toneClass}`}>
            <div className="status-step-dot" aria-hidden="true">
              <span className="status-step-ring" />
              <span className="status-step-core" />
            </div>
            <p className="status-step-label">{stepLabel}</p>
            {idx < STEPS.length - 1 ? (
              <span
                aria-hidden="true"
                className={`status-step-line ${isPast || isActive ? "is-filled" : ""}`}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
