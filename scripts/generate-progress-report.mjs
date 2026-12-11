import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "reports");
const PDF_PATH = path.join(OUT_DIR, "BountyBoard_Progress_Report_5_EN.pdf");
const MD_PATH = path.join(OUT_DIR, "BountyBoard_Progress_Report_5_EN.md");

const W = 596;
const H = 842;
const M = 54;

const colors = {
  black: [0, 0, 0],
  midnight: [0.04, 0.04, 0.07],
  card: [0.07, 0.07, 0.1],
  white: [1, 1, 1],
  ash: [0.7, 0.7, 0.75],
  muted: [0.48, 0.48, 0.54],
  mint: [0.08, 0.95, 0.58],
  violet: [0.6, 0.27, 1],
  magenta: [1, 0.08, 0.58],
  amber: [1, 0.68, 0.2],
  blue: [0.2, 0.55, 1]
};

const pages = [];

function esc(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function c(rgb, op = "rg") {
  return `${rgb.map((v) => Number(v).toFixed(3)).join(" ")} ${op}`;
}

function rect(x, y, w, h, fill) {
  return `q ${c(fill)} ${x} ${H - y - h} ${w} ${h} re f Q\n`;
}

function strokeRect(x, y, w, h, stroke, width = 1) {
  return `q ${width} w ${c(stroke, "RG")} ${x} ${H - y - h} ${w} ${h} re S Q\n`;
}

function line(x1, y1, x2, y2, stroke, width = 1) {
  return `q ${width} w ${c(stroke, "RG")} ${x1} ${H - y1} m ${x2} ${H - y2} l S Q\n`;
}

function poly(points, fill) {
  const [first, ...rest] = points;
  return `q ${c(fill)} ${first[0]} ${H - first[1]} m ${rest
    .map(([x, y]) => `${x} ${H - y} l`)
    .join(" ")} h f Q\n`;
}

function text(value, x, y, size = 11, font = "F1", fill = colors.white) {
  return `BT /${font} ${size} Tf ${c(fill)} ${x} ${H - y} Td (${esc(value)}) Tj ET\n`;
}

function widthOf(value, size) {
  return String(value).length * size * 0.49;
}

function wrap(value, maxWidth, size) {
  const words = String(value).split(/\s+/);
  const lines = [];
  let lineText = "";
  for (const word of words) {
    const next = lineText ? `${lineText} ${word}` : word;
    if (widthOf(next, size) <= maxWidth || !lineText) {
      lineText = next;
    } else {
      lines.push(lineText);
      lineText = word;
    }
  }
  if (lineText) lines.push(lineText);
  return lines;
}

function paragraph(value, x, y, maxWidth, size = 10.5, fill = colors.ash, leading = 16) {
  let out = "";
  let cy = y;
  for (const ln of wrap(value, maxWidth, size)) {
    out += text(ln, x, cy, size, "F1", fill);
    cy += leading;
  }
  return { out, y: cy };
}

function bulletList(items, x, y, maxWidth, options = {}) {
  const size = options.size ?? 10.5;
  const fill = options.fill ?? colors.ash;
  const accent = options.accent ?? colors.mint;
  let out = "";
  let cy = y;
  for (const item of items) {
    out += text("-", x, cy, size + 2, "F2", accent);
    const para = paragraph(item, x + 16, cy, maxWidth - 16, size, fill, size + 5);
    out += para.out;
    cy = para.y + 5;
  }
  return { out, y: cy };
}

function header(pageNo, title) {
  let out = "";
  out += rect(0, 0, W, H, colors.black);
  out += poly(
    [
      [0, 0],
      [250, 0],
      [120, 120],
      [0, 150]
    ],
    [0.02, 0.3, 0.2]
  );
  out += poly(
    [
      [596, 20],
      [596, 155],
      [380, 80],
      [460, 0]
    ],
    [0.22, 0.08, 0.42]
  );
  out += line(M, 52, W - M, 52, [0.18, 0.18, 0.22], 0.7);
  out += text(title.toUpperCase(), M, 36, 8.5, "F2", colors.mint);
  out += text(`Progress Report 5 | Page ${pageNo}`, W - 170, 36, 8.5, "F1", colors.muted);
  return out;
}

function footer() {
  let out = "";
  out += line(M, H - 44, W - M, H - 44, [0.18, 0.18, 0.22], 0.7);
  out += text("Decentralized Bounty Board", M, H - 25, 8.5, "F1", colors.muted);
  out += text("English system progress document", W - 190, H - 25, 8.5, "F1", colors.muted);
  return out;
}

function card(x, y, w, h, title, body, accent = colors.mint) {
  let out = "";
  out += rect(x, y, w, h, colors.card);
  out += rect(x, y, 4, h, accent);
  out += strokeRect(x, y, w, h, [0.17, 0.17, 0.2], 0.8);
  out += text(title, x + 18, y + 27, 13, "F2", colors.white);
  const p = paragraph(body, x + 18, y + 50, w - 34, 9.6, colors.ash, 14);
  out += p.out;
  return out;
}

function addPage(content) {
  pages.push(content);
}

function cover() {
  let out = rect(0, 0, W, H, colors.black);
  out += poly(
    [
      [0, 120],
      [596, 0],
      [596, 210],
      [0, 330]
    ],
    [0.03, 0.12, 0.1]
  );
  out += poly(
    [
      [0, 520],
      [596, 365],
      [596, 520],
      [0, 700]
    ],
    [0.22, 0.08, 0.42]
  );
  out += poly(
    [
      [0, 300],
      [596, 170],
      [596, 295],
      [0, 445]
    ],
    [0.0, 0.46, 0.28]
  );
  out += text("PROGRESS REPORT 5", M, 120, 13, "F2", colors.mint);
  out += text("Decentralized", M, 185, 42, "F2", colors.white);
  out += text("Bounty Board", M, 232, 42, "F2", colors.white);
  out += text("Escrow-backed work queue for funded tasks, submissions,", M, 282, 14, "F1", colors.ash);
  out += text("reviews, disputes, and indexed project visibility.", M, 304, 14, "F1", colors.ash);
  out += rect(M, 372, 310, 1.5, colors.mint);
  out += text("Current System Snapshot", M, 420, 17, "F2", colors.white);
  out += text("Prepared in English | 13 May 2026", M, 448, 11, "F1", colors.ash);
  out += text("Repository: Bounty Things", M, 470, 11, "F1", colors.ash);
  out += text("Status: Demo mode ready, smart contract integration prepared", M, 492, 11, "F1", colors.ash);
  out += footer();
  addPage(out);
}

function executiveSummary() {
  let out = header(2, "Executive Summary");
  out += text("Executive Summary", M, 100, 28, "F2", colors.white);
  const intro =
    "The current system is a decentralized bounty board that lets project posters fund tasks, lets hunters claim or apply for work, and uses escrow rules to release or refund funds. The frontend currently runs in demo mode with realistic sample bounties while the contract deployment address is pending.";
  out += paragraph(intro, M, 135, 480, 11, colors.ash, 17).out;
  out += card(
    M,
    215,
    225,
    128,
    "Project Goal",
    "Create a transparent bounty workflow where rewards are locked before work begins and each state transition is visible to users.",
    colors.mint
  );
  out += card(
    318,
    215,
    225,
    128,
    "Current Status",
    "The UI is usable with mock data, the contract ABI is shared, the indexer compiles, and the app can later switch to live chain data through one environment variable.",
    colors.violet
  );
  out += card(
    M,
    368,
    225,
    128,
    "Recent Progress",
    "The app now includes demo bounties, detail pages, a new bounty preview form, deterministic date formatting, and a stable webpack dev script.",
    colors.magenta
  );
  out += card(
    318,
    368,
    225,
    128,
    "Main Pending Step",
    "Deploy BountyBoard, copy the contract address into the web environment file, and connect the indexer to the same address.",
    colors.amber
  );
  const bullets = bulletList(
    [
      "Frontend: Next.js, TypeScript, Tailwind, Cyber Aurora visual system, demo-mode fallback.",
      "Contract: Solidity escrow lifecycle for ETH and ERC-20 bounties with deadlines and dispute resolution.",
      "Indexer: TypeScript worker designed to backfill confirmed logs into Prisma/Postgres.",
      "Shared artifacts: generated ABI and address handoff folder prepared for deployment."
    ],
    M,
    550,
    475
  );
  out += text("System Highlights", M, 525, 17, "F2", colors.white);
  out += bullets.out;
  out += footer();
  addPage(out);
}

function architecture() {
  let out = header(3, "System Architecture");
  out += text("System Architecture", M, 100, 28, "F2", colors.white);
  out += paragraph(
    "The project separates money/state from human-readable metadata and indexed search. The blockchain remains the source of truth, IPFS stores rich bounty content, and Postgres supports fast dashboards once the indexer is connected.",
    M,
    135,
    480,
    11,
    colors.ash,
    17
  ).out;
  const boxes = [
    ["Poster", 70, 230, colors.mint],
    ["Hunter", 70, 305, colors.violet],
    ["Arbitrator", 70, 380, colors.magenta],
    ["Next.js Web UI", 230, 305, colors.white],
    ["BountyBoard.sol", 390, 250, colors.mint],
    ["Contract Events", 390, 360, colors.violet],
    ["Indexer + Prisma", 230, 475, colors.magenta],
    ["Postgres + IPFS", 390, 475, colors.amber]
  ];
  for (const [label, x, y, accent] of boxes) {
    out += rect(x, y, 125, 48, colors.card);
    out += strokeRect(x, y, 125, 48, accent, 1.2);
    out += text(label, x + 12, y + 29, 10.5, "F2", colors.white);
  }
  const arrows = [
    [195, 254, 230, 329],
    [195, 329, 230, 329],
    [195, 404, 230, 329],
    [355, 329, 390, 274],
    [452, 298, 452, 360],
    [390, 408, 355, 499],
    [355, 499, 390, 499]
  ];
  for (const [x1, y1, x2, y2] of arrows) out += line(x1, y1, x2, y2, [0.35, 0.35, 0.42], 1);
  out += text("Layer Responsibilities", M, 590, 17, "F2", colors.white);
  out += bulletList(
    [
      "Frontend handles browsing, wallet connection, form flows, mock preview data, and contract reads/writes.",
      "Smart contract enforces escrow, status transitions, deadlines, applications, payouts, refunds, and arbitrator decisions.",
      "Indexer reads confirmed events in block/log order and writes query-friendly rows with checkpoint recovery.",
      "Shared folder keeps generated ABI and future deployed addresses consistent across packages."
    ],
    M,
    620,
    480
  ).out;
  out += footer();
  addPage(out);
}

function lifecycle() {
  let out = header(4, "Bounty Workflow");
  out += text("Bounty Workflow", M, 100, 28, "F2", colors.white);
  out += paragraph(
    "A bounty moves through a controlled lifecycle. Each state is intentionally narrow so users can understand who may act, when funds can move, and what happens when a deadline passes.",
    M,
    135,
    480,
    11,
    colors.ash,
    17
  ).out;
  const states = [
    ["Open", 80, 230, colors.mint],
    ["Claimed", 240, 230, colors.violet],
    ["Submitted", 400, 230, colors.magenta],
    ["Paid", 400, 345, colors.mint],
    ["Disputed", 240, 345, colors.amber],
    ["Resolved", 80, 345, colors.violet],
    ["Refunded", 80, 460, colors.magenta]
  ];
  for (const [label, x, y, accent] of states) {
    out += rect(x, y, 110, 50, colors.card);
    out += strokeRect(x, y, 110, 50, accent, 1.1);
    out += text(label, x + 18, y + 30, 12, "F2", colors.white);
  }
  for (const a of [
    [190, 255, 240, 255],
    [350, 255, 400, 255],
    [455, 280, 455, 345],
    [400, 370, 350, 370],
    [240, 370, 190, 370],
    [135, 280, 135, 460]
  ]) {
    out += line(...a, [0.38, 0.38, 0.46], 1.1);
  }
  out += text("Key Rules", M, 570, 17, "F2", colors.white);
  out += bulletList(
    [
      "Posters create bounties by locking ETH or supported ERC-20 rewards in escrow.",
      "Hunters either claim public bounties directly or apply when poster approval is required.",
      "After work is submitted, the poster may approve payment or either party may raise a dispute before review expiry.",
      "If nobody submits by the submission deadline, the poster can reclaim the escrow.",
      "If review time expires without approval or dispute, the hunter can force payment."
    ],
    M,
    600,
    480
  ).out;
  out += footer();
  addPage(out);
}

function contractPage() {
  let out = header(5, "Smart Contract Module");
  out += text("Smart Contract Module", M, 100, 28, "F2", colors.white);
  out += paragraph(
    "The Solidity contract is the authority for money movement and bounty state. It supports a v1 trusted-arbitrator model and includes several safeguards added during the current progress cycle.",
    M,
    135,
    480,
    11,
    colors.ash,
    17
  ).out;
  out += text("Implemented Contract Capabilities", M, 210, 17, "F2", colors.white);
  out += bulletList(
    [
      "ETH and ERC-20 bounty creation with escrowed rewards.",
      "Low-level ERC-20 transfer helpers that accept standard and no-return tokens.",
      "Fee-on-transfer token rejection by comparing contract balance before and after transfer.",
      "Manual non-reentrancy guard on payout and escrow-moving paths.",
      "Open bounty cancellation, expired-bounty reclaim, and review-timeout force claim.",
      "Optional apply-to-bounty and poster-accept flow for technical or invite-only work.",
      "Two-step owner and arbitrator rotation to avoid permanent dispute lockup."
    ],
    M,
    240,
    480
  ).out;
  out += card(
    M,
    540,
    225,
    115,
    "Security Direction",
    "The design avoids moving funds until status has changed and now has explicit errors for easier frontend messaging.",
    colors.mint
  );
  out += card(
    318,
    540,
    225,
    115,
    "Testing Direction",
    "The contract test suite covers happy paths and negative cases for callers, statuses, deadlines, token behavior, and disputes.",
    colors.violet
  );
  out += footer();
  addPage(out);
}

function frontendPage() {
  let out = header(6, "Frontend Module");
  out += text("Frontend Module", M, 100, 28, "F2", colors.white);
  out += paragraph(
    "The web application is a Next.js interface styled with the Cyber Aurora theme. It currently prioritizes a convincing demo experience while preserving the path to live wallet and contract integration.",
    M,
    135,
    480,
    11,
    colors.ash,
    17
  ).out;
  out += card(
    M,
    215,
    225,
    122,
    "Visual System",
    "Pure black backgrounds, aurora gradients, luminous accents, high-contrast text, and a dynamic animated background.",
    colors.mint
  );
  out += card(
    318,
    215,
    225,
    122,
    "Demo Mode",
    "Sample bounties render automatically when no deployed contract address is configured, keeping the UI usable immediately.",
    colors.magenta
  );
  out += text("Current Routes", M, 385, 17, "F2", colors.white);
  out += bulletList(
    [
      "/ - Bounty board dashboard with metrics, search surface, and bounty rows.",
      "/bounties/[id] - Detail view with reward, deadlines, poster, hunter, metadata, and action panel.",
      "/new - New bounty form preview that becomes active after live contract configuration."
    ],
    M,
    415,
    480
  ).out;
  out += text("Frontend Progress Notes", M, 565, 17, "F2", colors.white);
  out += bulletList(
    [
      "Wallet and contract helper layer is built on viem-compatible behavior.",
      "Date formatting is deterministic to prevent hydration mismatch between server and browser.",
      "Development script uses webpack because the local Windows environment blocked Turbopack persistence.",
      "Live contract mode activates through NEXT_PUBLIC_BOUNTY_BOARD_ADDRESS."
    ],
    M,
    595,
    480
  ).out;
  out += footer();
  addPage(out);
}

function indexerPage() {
  let out = header(7, "Indexer and Data Layer");
  out += text("Indexer and Data Layer", M, 100, 28, "F2", colors.white);
  out += paragraph(
    "The indexer is designed to make contract events easy to query from the frontend. It stores bounties, disputes, applications, checkpoints, and IPFS metadata cache records through Prisma.",
    M,
    135,
    480,
    11,
    colors.ash,
    17
  ).out;
  out += text("Implemented Indexer Features", M, 210, 17, "F2", colors.white);
  out += bulletList(
    [
      "Reads BountyBoard events with viem against Base Sepolia configuration.",
      "Backfills from the last checkpoint and processes only confirmed blocks using a configurable lag.",
      "Groups logs by block, sorts by log index, and updates the checkpoint in the same transaction.",
      "Uses upserts to tolerate out-of-order event arrival during backfill.",
      "Keys disputes by transaction hash and log index to reduce duplicate risk.",
      "Handles SIGINT and SIGTERM for clean shutdown.",
      "Exposes a JSON health endpoint with readiness, contract address, last indexed block, and last error."
    ],
    M,
    240,
    480
  ).out;
  out += text("Stored Data Models", M, 585, 17, "F2", colors.white);
  out += bulletList(
    [
      "Bounty, Dispute, Application, ProcessedLog, Checkpoint, and IpfsCache.",
      "IPFS worker hydrates metadata JSON from ipfs:// URIs into a cache table for faster rendering."
    ],
    M,
    615,
    480
  ).out;
  out += footer();
  addPage(out);
}

function nextSteps() {
  let out = header(8, "Remaining Work and Plan");
  out += text("Remaining Work and Plan", M, 100, 28, "F2", colors.white);
  out += paragraph(
    "The system is ready for the next integration phase. The main task is to move from demo mode to a deployed contract and connect the frontend and indexer to the same chain configuration.",
    M,
    135,
    480,
    11,
    colors.ash,
    17
  ).out;
  out += text("Next Milestones", M, 210, 17, "F2", colors.white);
  out += bulletList(
    [
      "Deploy BountyBoard to Base Sepolia or the chosen test network.",
      "Save the deployed address in shared/addresses/<chain-id>.json and apps/web/.env.local.",
      "Start the web app in live mode and verify bountyCount and getBounty reads.",
      "Configure DATABASE_URL, RPC_URL, BOUNTY_BOARD_ADDRESS, and run the indexer.",
      "Create at least one real test bounty and validate create, claim/apply, submit, approve, dispute, and refund flows.",
      "Add end-to-end browser smoke tests for the happy path before public demo.",
      "Prepare a short deployment guide and troubleshooting checklist for future contributors."
    ],
    M,
    240,
    480
  ).out;
  out += card(
    M,
    585,
    489,
    92,
    "Conclusion",
    "The current system has a strong foundation: escrow logic, indexed data design, a polished demo interface, and a clear path to live smart contract integration. The next progress cycle should focus on deployment, live verification, and user-flow testing.",
    colors.mint
  );
  out += footer();
  addPage(out);
}

function buildMarkdown() {
  return `# Progress Report 5 - Decentralized Bounty Board

Prepared in English on 13 May 2026.

## Executive Summary

The current system is a decentralized bounty board where posters lock rewards in escrow, hunters claim or apply for work, and disputes are handled by a trusted arbitrator in v1. The frontend currently supports demo mode with realistic sample bounties while the deployed smart contract address is pending.

## Architecture

- Next.js frontend for browsing, wallet connection, bounty creation preview, detail pages, and actions.
- BountyBoard Solidity contract for escrow, status transitions, deadlines, payouts, refunds, applications, and disputes.
- TypeScript indexer with viem and Prisma for event backfill, checkpoints, and query-friendly data.
- IPFS metadata cache for bounty descriptions and submissions.
- Shared ABI and address folders to connect packages after deployment.

## Current Features

- Cyber Aurora dark-mode interface with dynamic aurora background.
- Mock/demo data fallback when no contract address is configured.
- Routes for board, detail page, and new bounty form.
- Contract ABI imported from shared artifacts.
- Smart contract supports ETH/ERC-20 bounties, approval-required claims, disputes, refunds, deadline handling, and arbitrator rotation.
- Indexer supports confirmed backfill, checkpointing, ordered event processing, health output, and IPFS hydration.

## Next Steps

1. Deploy BountyBoard.
2. Add the deployed address to apps/web/.env.local.
3. Configure the indexer with the same address and RPC URL.
4. Create a real test bounty and verify the full lifecycle.
5. Add end-to-end tests and deployment documentation.
`;
}

function makePdf() {
  cover();
  executiveSummary();
  architecture();
  lifecycle();
  contractPage();
  frontendPage();
  indexerPage();
  nextSteps();

  const objects = [];
  const add = (body) => {
    objects.push(Buffer.isBuffer(body) ? body : Buffer.from(String(body), "latin1"));
    return objects.length;
  };
  const reserve = () => add("");
  const set = (id, body) => {
    objects[id - 1] = Buffer.isBuffer(body) ? body : Buffer.from(String(body), "latin1");
  };

  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  const f3 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>");
  const pagesId = reserve();
  const pageIds = [];

  for (const page of pages) {
    const content = Buffer.from(page, "latin1");
    const contentId = add(`<< /Length ${content.length} >>\nstream\n${page}\nendstream`);
    const pageId = add(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  set(
    pagesId,
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`
  );
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  const chunks = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "binary")];
  const offsets = [0];
  let offset = chunks[0].length;
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(offset);
    const obj = Buffer.concat([
      Buffer.from(`${i + 1} 0 obj\n`, "latin1"),
      objects[i],
      Buffer.from("\nendobj\n", "latin1")
    ]);
    chunks.push(obj);
    offset += obj.length;
  }
  const xrefOffset = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(xref, "latin1"));

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(PDF_PATH, Buffer.concat(chunks));
  fs.writeFileSync(MD_PATH, buildMarkdown(), "utf8");
}

makePdf();
console.log(PDF_PATH);
