import type { BountyStatus } from "@/lib/contract";

type Node = {
  status: BountyStatus;
  x: number;
  y: number;
  caption: string;
  terminal?: boolean;
};

type Edge = {
  id: string;
  d: string;
  label: string;
  labelX: number;
  labelY: number;
  anchor?: "start" | "middle";
  tone?: "warn" | "fail";
  dashed?: boolean;
};

const NODE_W = 152;
const NODE_H = 54;

// Columns are spaced so each edge label clears both adjacent nodes at the
// diagram's smallest rendered width.
const NODES: readonly Node[] = [
  { status: "Open", x: 10, y: 60, caption: "Reward locked" },
  { status: "Claimed", x: 270, y: 60, caption: "Builder assigned" },
  { status: "Submitted", x: 530, y: 60, caption: "Under review" },
  { status: "Paid", x: 810, y: 60, caption: "Escrow released", terminal: true },
  { status: "Disputed", x: 530, y: 190, caption: "Arbitrator called" },
  { status: "Resolved", x: 810, y: 190, caption: "Split decided", terminal: true },
  { status: "Refunded", x: 10, y: 260, caption: "Poster repaid", terminal: true }
];

const EDGES: readonly Edge[] = [
  { id: "claim", d: "M 162 87 L 262 87", label: "claim", labelX: 212, labelY: 77 },
  { id: "submit", d: "M 422 87 L 522 87", label: "submit work", labelX: 472, labelY: 77 },
  { id: "approve", d: "M 682 87 L 802 87", label: "approve", labelX: 742, labelY: 77 },
  {
    id: "revoke",
    d: "M 346 60 C 346 22, 86 22, 86 58",
    label: "stale claim revoked",
    labelX: 216,
    labelY: 16,
    dashed: true
  },
  {
    id: "refund",
    d: "M 86 114 L 86 252",
    label: "cancel or expire",
    labelX: 98,
    labelY: 190,
    anchor: "start",
    tone: "fail"
  },
  {
    id: "dispute",
    d: "M 570 114 L 570 182",
    label: "dispute raised",
    labelX: 582,
    labelY: 152,
    anchor: "start",
    tone: "warn"
  },
  {
    id: "arbitrate",
    d: "M 682 217 L 802 217",
    label: "arbitrator rules",
    labelX: 742,
    labelY: 207,
    tone: "warn"
  },
  {
    id: "timeout",
    d: "M 650 114 C 710 165, 820 165, 886 165 L 886 118",
    label: "review timeout",
    labelX: 770,
    labelY: 182,
    dashed: true
  }
];

/**
 * Static diagram of the escrow state machine. Mirrors the transitions in the
 * BountyBoard contract; dashed edges are the timeout-driven recovery paths
 * that need no cooperation from the counterparty.
 */
export function EscrowStateDiagram() {
  return (
    <figure className="viz-diagram">
      <svg viewBox="0 0 1000 340" role="img" aria-labelledby="escrow-diagram-title">
        <title id="escrow-diagram-title">
          Escrow lifecycle: Open leads to Claimed, then Submitted, then Paid. Submitted can branch
          to Disputed and then Resolved. Open becomes Refunded on cancel or expiry, a stale claim
          returns a task to Open, and a review timeout releases payment to the builder.
        </title>
        <defs>
          <marker
            id="viz-arrow"
            markerWidth="7"
            markerHeight="7"
            refX="5.4"
            refY="3"
            orient="auto"
          >
            <path d="M 0 0 L 6 3 L 0 6 z" fill="currentColor" />
          </marker>
        </defs>

        {EDGES.map((edge) => (
          <g
            key={edge.id}
            className={`viz-edge${edge.tone ? ` is-${edge.tone}` : ""}${edge.dashed ? " is-dashed" : ""}`}
          >
            <path d={edge.d} markerEnd="url(#viz-arrow)" />
            <text x={edge.labelX} y={edge.labelY} textAnchor={edge.anchor ?? "middle"}>
              {edge.label}
            </text>
          </g>
        ))}

        {NODES.map((node) => (
          <g
            key={node.status}
            className={`viz-node is-${node.status.toLowerCase()}${node.terminal ? " is-terminal" : ""}`}
          >
            <rect x={node.x} y={node.y} width={NODE_W} height={NODE_H} rx="10" />
            <circle cx={node.x + 18} cy={node.y + 21} r="4" />
            <text className="viz-node-title" x={node.x + 32} y={node.y + 25}>
              {node.status}
            </text>
            <text className="viz-node-caption" x={node.x + 32} y={node.y + 42}>
              {node.caption}
            </text>
          </g>
        ))}
      </svg>
      <figcaption>
        Solid edges need an action from the poster, builder, or arbitrator. Dashed edges unlock on a
        deadline, so neither side can stall the escrow indefinitely.
      </figcaption>
    </figure>
  );
}
