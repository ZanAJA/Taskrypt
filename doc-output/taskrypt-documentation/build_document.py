from __future__ import annotations

from copy import deepcopy
from pathlib import Path
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

REFERENCE = Path(r"C:\Users\izyan\.codex\plugins\cache\openai-curated-remote\openai-templates\0.1.1\skills\artifact-template-system-design\assets\reference.docx")
OUTPUT = Path(r"C:\Users\izyan\CTF\Bounty Things\doc-output\Taskrypt_Website_System_Documentation.docx")

NAVY = "17365D"
BLUE = "D9EAF7"
PALE = "F3F7FB"
WHITE = "FFFFFF"
BLACK = "000000"
GRAY = "5F6B76"
BORDER = "D9D9D9"


def clear_body(doc: Document) -> None:
    body = doc._element.body
    sect_pr = body.sectPr
    for child in list(body):
        if child is not sect_pr:
            body.remove(child)


def set_cell_fill(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=100, start=110, bottom=100, end=110) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for key, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{key}"))
        if node is None:
            node = OxmlElement(f"w:{key}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table) -> None:
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = borders.find(qn(f"w:{edge}"))
        if el is None:
            el = OxmlElement(f"w:{edge}")
            borders.append(el)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "6")
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), BORDER)


def repeat_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def prevent_row_split(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


def format_runs(paragraph, size=10.5, color=BLACK, bold=False, font="Helvetica Neue") -> None:
    for run in paragraph.runs:
        run.font.name = font
        run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), font)
        run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), font)
        run.font.size = Pt(size)
        run.font.color.rgb = RGBColor.from_string(color)
        if bold:
            run.bold = True


def add_page_number(paragraph) -> None:
    paragraph.add_run("Page ")
    run = paragraph.add_run()
    fld_char_1 = OxmlElement("w:fldChar")
    fld_char_1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fld_char_2 = OxmlElement("w:fldChar")
    fld_char_2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char_1)
    run._r.append(instr)
    run._r.append(fld_char_2)


def add_table(doc, headers, rows, widths=None, small=False):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)
    repeat_header(table.rows[0])
    for i, header in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = str(header)
        set_cell_fill(cell, NAVY)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_margins(cell)
        if widths:
            cell.width = Inches(widths[i])
        format_runs(cell.paragraphs[0], 9 if small else 9.5, WHITE, True)
    for r_idx, row_data in enumerate(rows):
        row = table.add_row()
        prevent_row_split(row)
        for c_idx, value in enumerate(row_data):
            cell = row.cells[c_idx]
            cell.text = str(value)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell)
            set_cell_fill(cell, WHITE if r_idx % 2 == 0 else PALE)
            if widths:
                cell.width = Inches(widths[c_idx])
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.08
            format_runs(p, 8.5 if small else 9.2, BLACK)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return table


def add_heading(doc, text, level=1, page_break=False):
    p = doc.add_heading(text, level=level)
    p.style = doc.styles[f"Heading {level}"]
    if page_break:
        p.paragraph_format.page_break_before = True
    p.paragraph_format.keep_with_next = True
    return p


def add_body(doc, text, bold_lead=None):
    p = doc.add_paragraph(style="normal")
    if bold_lead and text.startswith(bold_lead):
        p.add_run(bold_lead).bold = True
        p.add_run(text[len(bold_lead):])
    else:
        p.add_run(text)
    p.paragraph_format.space_after = Pt(7)
    p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
    p.paragraph_format.line_spacing = 1.14
    format_runs(p, 10.5, BLACK)
    return p


def add_bullets(doc, items):
    for item in items:
        p = doc.add_paragraph(style="normal")
        p.style = doc.styles["normal"]
        p.paragraph_format.left_indent = Inches(0.24)
        p.paragraph_format.first_line_indent = Inches(-0.16)
        p.paragraph_format.space_after = Pt(4)
        p.add_run("•  ")
        p.add_run(item)
        format_runs(p, 10.2, BLACK)


def add_numbered(doc, items):
    for idx, item in enumerate(items, 1):
        p = doc.add_paragraph(style="normal")
        p.paragraph_format.left_indent = Inches(0.30)
        p.paragraph_format.first_line_indent = Inches(-0.22)
        p.paragraph_format.space_after = Pt(5)
        lead = p.add_run(f"{idx}. ")
        lead.bold = True
        p.add_run(item)
        format_runs(p, 10.2, BLACK)


doc = Document(str(REFERENCE))
clear_body(doc)

section = doc.sections[0]
section.page_width = Inches(8.5)
section.page_height = Inches(11)
section.left_margin = Inches(0.70)
section.right_margin = Inches(0.70)
section.top_margin = Inches(0.70)
section.bottom_margin = Inches(0.62)
section.different_first_page_header_footer = True

for style_name in ("Title", "Heading 1", "Heading 2", "Heading 3", "normal"):
    style = doc.styles[style_name]
    style.font.name = "Helvetica Neue"
    style._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), "Helvetica Neue")
    style._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), "Helvetica Neue")
    style.font.color.rgb = RGBColor(0, 0, 0)
doc.styles["normal"].font.size = Pt(10.5)

# Header and footer
header = section.header
hp = header.paragraphs[0]
hp.text = "TASKRYPT  |  WEBSITE SYSTEM DOCUMENTATION"
hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
format_runs(hp, 8.5, GRAY, True)
footer = section.footer
fp = footer.paragraphs[0]
fp.clear()
fp.add_run("Taskrypt Website System Documentation  |  ")
add_page_number(fp)
fp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
format_runs(fp, 8.2, GRAY)

# Cover page
for _ in range(5):
    doc.add_paragraph()
p = doc.add_paragraph(style="Title")
p.add_run("Taskrypt")
format_runs(p, 25, "55718D")
p.paragraph_format.space_after = Pt(10)
p = doc.add_paragraph(style="Title")
p.add_run("Website System Documentation")
format_runs(p, 30, BLACK, True)
p.paragraph_format.space_after = Pt(115)

meta = doc.add_table(rows=1, cols=5)
meta.alignment = WD_TABLE_ALIGNMENT.CENTER
meta.autofit = False
labels = [("STATUS", "Current implementation reference"), ("OWNER", "Taskrypt project"), ("LAST UPDATED", "September 8, 2026")]
positions = [(0, 1), (2, 3), (4, 4)]
for (label, value), (start, end) in zip(labels, positions):
    cell = meta.rows[0].cells[start]
    if end > start:
        cell = cell.merge(meta.rows[0].cells[end])
    cell.text = f"{label}\n{value}"
    set_cell_margins(cell, top=70, bottom=70)
    format_runs(cell.paragraphs[0], 8.3, GRAY)
    if cell.paragraphs[0].runs:
        cell.paragraphs[0].runs[0].bold = True
doc.add_paragraph()
add_table(doc, ["Document field", "Value"], [
    ("Purpose", "Explain what Taskrypt does, how it works, and why its technologies were selected."),
    ("Audience", "Product owners, designers, engineers, testers, operators, auditors, and future maintainers."),
    ("Scope", "Current website, local collaboration workspace, chat, blockchain escrow contract, event indexer, storage, security, and delivery model."),
    ("Status", "Functional local preview with selected live blockchain paths. It is not an audited production financial marketplace."),
], widths=[1.45, 5.55])

doc.add_page_break()

add_heading(doc, "Reader Guide", 1)
add_body(doc, "This document explains Taskrypt as a product and as a software system. It begins with the user experience, then follows each important action through the frontend, server APIs, local data store, blockchain contract, and indexer. Later sections describe security controls, test coverage, deployment requirements, known limits, and the work required before production use.")
add_body(doc, "The most important distinction is between preview collaboration and on-chain settlement. The local workspace supports accounts, applications, project conversations, milestones, attachments, reviews, notifications, and test chat accounts. The Solidity contract separately controls funded escrow and final settlement. Current code intentionally prevents a preview task from being presented as a funded blockchain task.")
add_heading(doc, "Contents", 2)
add_numbered(doc, [
    "Executive overview and product model",
    "Users roles and permissions",
    "Website routes and interface functions",
    "Core user workflows",
    "Blockchain and escrow design",
    "Frontend and interaction architecture",
    "Server application and authentication",
    "Messaging and notifications",
    "Data storage indexing and IPFS",
    "API contracts security testing and operations",
    "Known limitations roadmap repository map and glossary",
])

add_heading(doc, "Executive Overview", 1, True)
add_body(doc, "Taskrypt is a work marketplace built around clear task scope, visible delivery evidence, and escrow-backed payment. A poster defines a task and reward. A builder discovers the task, claims it or applies for selection, submits work, and receives payment after approval or a timeout. If the parties disagree, the contract can move the task into dispute and settle through an arbitrator or a timeout rule.")
add_body(doc, "The website combines three operating surfaces. The public marketplace helps people discover and inspect opportunities. The private workspace manages collaboration records that should not be written to a public chain. The blockchain layer holds funds and enforces the settlement state machine. An optional indexer converts contract events into searchable database records for faster browsing.")
add_heading(doc, "Current implementation boundary", 2)
add_table(doc, ["Capability", "Current behavior", "Source of truth"], [
    ("Funded task lifecycle", "Create, claim or approve a hunter, submit, approve, dispute, refund, or force settlement.", "BountyBoard Solidity contract"),
    ("Marketplace browsing", "Reads configured contract data or local mock data; indexed mode is available when the indexer URL is configured.", "Contract RPC or indexer"),
    ("Collaboration workspace", "Stores preview tasks, applications, messages, milestones, evidence, reviews, alerts, and notifications.", "Server-side SQLite"),
    ("Direct messages", "Private one-to-one conversations with requests, unread state, history, deletion markers, and near-live updates.", "Server-side SQLite"),
    ("Human-readable files", "Metadata may use IPFS references; protected workspace attachments remain local to the server.", "IPFS or private file storage"),
], widths=[1.45, 3.55, 2.0])
add_heading(doc, "Primary design conclusion", 2)
add_body(doc, "Blockchain is essential only where Taskrypt needs independently verifiable custody and settlement. Profiles, searches, chat messages, and interface preferences stay off-chain because public permanent storage would be expensive, slow, and harmful to privacy. The split keeps financial guarantees on-chain while preserving a responsive product experience.")

add_heading(doc, "Product Purpose and Principles", 1, True)
add_heading(doc, "Problem the product addresses", 2)
add_body(doc, "Freelance and bounty work often begins before both parties share the same definition of completion or confidence that payment is available. Taskrypt makes the reward, deadline, participant roles, and delivery state visible before work begins. Escrow reduces payment uncertainty, while a shared record reduces ambiguity during review.")
add_heading(doc, "Product principles", 2)
add_bullets(doc, [
    "Funded work must be distinguishable from preview or sample content.",
    "The contract controls money and irreversible lifecycle state; the server controls private collaboration data.",
    "Users should see the next valid action for the current task state instead of a generic transaction console.",
    "Timeouts must provide recovery when a hunter, poster, or arbitrator stops responding.",
    "Search and dashboards may use indexed copies, but settlement decisions must refer back to blockchain state.",
    "Error, loading, empty, and unavailable states must explain whether data is missing, delayed, or unconfigured.",
])
add_heading(doc, "What Taskrypt does not yet guarantee", 2)
add_body(doc, "The current site is a functional preview and integration environment. It does not claim that the contract is audited, that local workspace milestones move partial payments, that every preview task maps to a live contract record, or that local SQLite can safely serve a horizontally scaled production deployment.")

add_heading(doc, "Users Roles and Permissions", 1, True)
add_table(doc, ["Role", "Main goals", "Key permissions", "Important restrictions"], [
    ("Visitor", "Understand the product and browse work", "View overview, marketplace, task details, docs, profiles, and activity", "Cannot use private messaging without authentication"),
    ("Guest workspace user", "Try local workspace functions before linking identity", "Create local profile data and selected preview records", "Cookie loss can remove access; private chat requires a signed-in identity"),
    ("Poster", "Fund or preview a task and review delivery", "Create tasks, review applications, select a builder, request revisions, approve, dispute, cancel, or reclaim when allowed", "Cannot claim own task; actions depend on state and deadlines"),
    ("Builder or hunter", "Find work and submit evidence", "Claim or apply, send participant messages, submit work, manage milestones, dispute, and review after completion", "Cannot approve own work or access unrelated private records"),
    ("Arbitrator", "Resolve submitted-work disputes", "Choose the poster or hunter as winner for an on-chain dispute", "Cannot select another recipient; timeout rules apply if inactive"),
    ("Contract owner", "Manage limited protocol settings", "Set a capped fee and begin two-step ownership or arbitrator transfer", "Cannot rewrite existing task outcomes or take refunds as fees"),
], widths=[1.0, 1.65, 2.55, 1.8], small=True)
add_heading(doc, "Authorization model", 2)
add_body(doc, "The server checks the current session before exposing private workspace data. Task entries, files, evidence, and conversations are filtered to participants. The smart contract repeats authorization independently for financial actions through role checks and state-specific modifiers. A connected wallet in the header does not automatically authenticate the private workspace; the user must sign a wallet challenge or use a password account.")

add_heading(doc, "Website Routes and Interface Functions", 1, True)
add_table(doc, ["Route", "Purpose", "Main functions"], [
    ("/", "Product overview", "Explains the escrow model, categories, example briefs, and intended collaboration experience."),
    ("/bounties", "Marketplace", "Searches and filters by title, skill, identifier, status, payment asset, minimum reward, and sort order; paginates results."),
    ("/bounties/[id]", "Task detail", "Shows scope, reward, parties, deadline, status, token information, and the valid contract actions for the current user."),
    ("/new", "Task creation", "Builds metadata, validates reward and deadline, handles ETH or ERC-20 funding, requests token approval when required, and submits the contract transaction."),
    ("/workspace", "Private work area", "Provides overview metrics, personal tasks, inbox, saved work, matching alerts, profile editing, and preview task creation."),
    ("/workspace/[id]", "Project room", "Handles applications, builder selection, project messages, delivery revisions, milestones, dispute evidence, decisions, attachments, and reviews."),
    ("/messages", "Message center", "Searches conversations and members, filters all, unread, or requests, and opens one focused chat popup at a time."),
    ("/activity", "Network tools", "Reads recent contract events, inspects transaction receipts and fees, reads ETH or ERC-20 balances, and links to Base Sepolia explorer pages."),
    ("/builders/[id]", "Public profile", "Shows biography, skills, portfolio, completed preview tasks, review score, join date, and a wallet explorer link when available."),
    ("/sign-in and /sign-up", "Account access", "Creates or opens password accounts; test mode also exposes Maya Chen and Noah Williams for cross-device chat testing."),
    ("/docs /security /privacy /terms /contact", "Reference and policy", "Explains product behavior and provides supporting policy pages."),
], widths=[1.35, 1.65, 4.0], small=True)
add_heading(doc, "Global navigation and interface behavior", 2)
add_body(doc, "A resizable desktop sidebar organizes discovery and personal workspace links. Users may collapse it fully and reopen it from the edge. Mobile layouts use a compact navigation popover. The upper-right controls expose message, notification, and account menus. The message badge counts unread conversations, while the badge beside each conversation counts unread messages from that person.")
add_body(doc, "The chat interface is a nonmodal popup. Selecting another conversation replaces the open chat instead of stacking windows. The popup supports minimize, maximize, close transitions, grouped timestamps, optimistic send state, read status, earlier-message pagination, and sender-only deletion.")

add_heading(doc, "Core User Workflows", 1, True)
add_heading(doc, "Discover and evaluate work", 2)
add_numbered(doc, [
    "The user opens the marketplace and refines results by text, lifecycle status, payment type, minimum reward, or sort order.",
    "The results surface identifies task status, scope, reward, asset, deadline, and participant information without requiring a wallet connection.",
    "The detail view reads token metadata and the contract state when a contract address is configured. When no contract is configured, the interface clearly operates in preview mode.",
])
add_heading(doc, "Create and fund a task", 2)
add_numbered(doc, [
    "The poster enters a title, category, description, reward, asset, deadline, and whether hunter approval is required.",
    "The client validates addresses, amounts, dates, and metadata before requesting a signature.",
    "For ETH, the create transaction carries the exact reward value. For ERC-20 funding, the poster first grants the contract sufficient allowance and then creates the task.",
    "The contract checks the transferred amount. Fee-on-transfer tokens are rejected because the escrow balance must equal the declared reward.",
    "A BountyCreated event becomes the public record that indexers and interfaces can consume.",
])
add_heading(doc, "Claim apply and select", 2)
add_body(doc, "A task can allow direct claiming or require poster approval. Direct claiming assigns the first eligible hunter. Approval-required tasks record applications and let the poster accept one hunter. The contract prevents the poster from claiming their own task and prevents state changes after the submission deadline.")
add_heading(doc, "Collaborate deliver and review", 2)
add_body(doc, "The selected builder can use the private project room for messages, links, files, milestone evidence, and delivery revisions. Preview milestones are collaboration records only. The live contract accepts one submission hash, starts a review period, and allows the poster to approve, dispute, or let the hunter force payment after the review deadline.")
add_heading(doc, "Dispute and recovery", 2)
add_body(doc, "Either participant may dispute submitted work before the review deadline. The arbitrator may settle to the poster or hunter. If the arbitrator does not act before the dispute timeout, either party may trigger a deterministic fallback that pays the party who did not raise the dispute. Other recovery paths let the poster revoke a stale claim, reclaim an expired task, or cancel an unclaimed open task.")

add_heading(doc, "Blockchain and Escrow Design", 1, True)
add_heading(doc, "Why blockchain is used", 2)
add_body(doc, "Taskrypt uses a blockchain for the part of the system where neither party should need to trust the website operator with custody. The BountyBoard contract holds ETH or ERC-20 rewards, records the task state, restricts who can perform each transition, and transfers funds only through declared settlement paths. Public events provide an independent history that another interface or indexer can reconstruct.")
add_heading(doc, "Why the whole product is not on chain", 2)
add_body(doc, "Chat messages, profiles, search indexes, attachments, and drafts change frequently and may contain private or large content. Storing them directly on a public chain would expose the data permanently, increase transaction cost, slow ordinary interaction, and make deletion impractical. Taskrypt therefore stores only settlement-critical values on-chain and uses hashes or URIs to refer to larger evidence.")
add_heading(doc, "On chain state machine", 2)
add_table(doc, ["From", "Action", "To", "Who may act", "Financial result"], [
    ("None", "Create bounty", "Open", "Poster", "Reward enters escrow"),
    ("Open", "Claim or accept hunter", "Claimed", "Hunter or poster", "Escrow remains locked"),
    ("Claimed", "Submit work", "Submitted", "Hunter", "Review window begins"),
    ("Submitted", "Approve submission", "Paid", "Poster", "Hunter receives reward less protocol fee"),
    ("Submitted", "Force claim after timeout", "Paid", "Hunter", "Hunter receives reward less protocol fee"),
    ("Submitted", "Raise dispute", "Disputed", "Poster or hunter", "Escrow remains locked"),
    ("Disputed", "Resolve dispute", "Resolved", "Arbitrator", "Winner receives settlement; poster refunds have no fee"),
    ("Disputed", "Resolve dispute timeout", "Resolved", "Either party", "Non-initiator receives settlement"),
    ("Claimed", "Revoke stale claim", "Open", "Poster", "Escrow stays available for a new hunter"),
    ("Open or Claimed", "Reclaim after deadline", "Refunded", "Poster", "Poster receives full refund"),
    ("Open", "Cancel", "Refunded", "Poster", "Poster receives full refund"),
], widths=[0.8, 1.55, 0.85, 1.25, 2.55], small=True)
add_heading(doc, "Economic and administrative controls", 2)
add_bullets(doc, [
    "The owner may set a protocol fee in basis points, capped at 1,000 basis points or 10 percent.",
    "Fees apply only to hunter payouts. Poster refunds are not fee-bearing.",
    "Ownership and arbitrator rotation use two-step transfer and acceptance to reduce accidental assignment.",
    "A nonreentrancy lock protects settlement functions, and transfer helpers fail the transaction when a payment does not complete.",
    "Paginated contract reads and detailed lifecycle events support independent indexers and audit tools.",
])

add_heading(doc, "System Architecture", 1, True)
add_body(doc, "The system is organized around separate trust and performance boundaries. The browser handles presentation, local interaction, wallet prompts, and client caching. Next.js routes validate private requests and manage local collaboration records. The contract enforces custody and settlement. The indexer produces a searchable projection of public events.")
add_heading(doc, "High level data flow", 2)
add_table(doc, ["User", "Browser application", "Server and indexer", "Durable stores", "External network"], [
    ("Poster builder visitor", "Next.js React interface\nWagmi wallet hooks\nTanStack Query cache", "Next.js route handlers\nSSE chat stream\nTypeScript event indexer", "SQLite workspace\nPostgreSQL index\nPrivate attachments", "Base Sepolia RPC\nBountyBoard contract\nIPFS gateway"),
], widths=[1.15, 1.55, 1.55, 1.4, 1.35], small=True)
add_heading(doc, "Responsibility boundaries", 2)
add_table(doc, ["Component", "Responsibility", "Primary state", "Failure behavior"], [
    ("Next.js frontend", "Render routes, collect input, show task state, manage responsive navigation, and request wallet actions.", "Browser state and query cache", "Shows loading, error, empty, or unconfigured states without inventing live data."),
    ("Next.js APIs", "Authenticate sessions, validate inputs, enforce participant access, and expose workspace, chat, network, and indexer gateways.", "SQLite and filesystem", "Rejects invalid requests with bounded errors and no partial transaction."),
    ("BountyBoard contract", "Custody, authorization, deadlines, state transitions, fees, refunds, and disputes.", "Base Sepolia state", "Reverts the whole transaction when a precondition or transfer fails."),
    ("Event indexer", "Read confirmed logs, maintain checkpoints, hydrate IPFS metadata, and expose searchable task records.", "PostgreSQL through Prisma", "Retries RPC calls, preserves checkpoints, and reports readiness or the last error."),
    ("Chat live stream", "Notify active clients that chat state changed.", "Hash of SQLite chat records", "Reconnects through EventSource; normal query refresh remains the fallback."),
], widths=[1.35, 2.65, 1.45, 1.75], small=True)

add_heading(doc, "Frontend Technology Choices", 1, True)
add_table(doc, ["Technology", "How Taskrypt uses it", "Why it fits"], [
    ("Next.js 16 canary App Router", "Route-based pages, server rendering, metadata, loading and error boundaries, and route handlers.", "One TypeScript application can serve public pages, private UI, and same-origin APIs with clear route ownership."),
    ("React 18", "Interactive filters, forms, chat, wallet controls, popovers, and reusable product components.", "Component state and composition suit a UI with many small, connected interaction surfaces."),
    ("TypeScript", "Shared domain types for tasks, profiles, messages, and blockchain data.", "Static checking catches mismatched API shapes and contract value assumptions before runtime."),
    ("Tailwind CSS and custom CSS", "Utility layout plus brand-specific aurora surfaces, responsive sidebar, chat, motion, and accessibility states.", "Utilities speed consistent spacing while custom styles preserve a distinctive interface instead of a generic component theme."),
    ("TanStack Query", "Workspace, chat, indexer, token, and network requests with caching, invalidation, and polling.", "It coordinates asynchronous server state and lets live chat events invalidate only the affected caches."),
    ("Radix UI", "Popover, select, avatar, and alert-dialog behavior.", "Accessible interaction primitives handle focus and keyboard behavior while allowing the site to control visual design."),
    ("wagmi", "Wallet connection, contract reads, writes, and transaction receipt tracking.", "It supplies React-native blockchain hooks and keeps wallet state separate from product state."),
    ("viem", "Address validation, units, hashing, signatures, RPC reads, event decoding, and typed contract calls.", "Its strict Ethereum types reduce common precision and address-format errors."),
    ("CSS IntersectionObserver motion", "Scroll-triggered section reveals and lightweight UI transitions.", "It avoids a large runtime for simple motion and respects reduced-motion preferences."),
], widths=[1.55, 2.7, 2.75], small=True)
add_heading(doc, "Rendering and responsive behavior", 2)
add_body(doc, "Server-rendered pages provide meaningful initial content, while client components take over only where interaction is required. The desktop sidebar may be resized from zero to one quarter of the viewport. Mobile navigation uses a separate compact surface. Main content uses responsive widths and stacked layouts so task cards, forms, chat, and tables remain usable on narrow screens.")
add_heading(doc, "Accessibility behavior", 2)
add_body(doc, "The interface includes a skip link, semantic navigation labels, dialog and popover states, form labels, live regions for messages, accessible unread descriptions, keyboard handling, visible focus targets, and reduced-motion handling. Accessibility still requires manual assistive-technology and zoom testing before production release.")

add_heading(doc, "Server Application Architecture", 1, True)
add_heading(doc, "Route handler model", 2)
add_body(doc, "Next.js route handlers provide same-origin JSON endpoints. They read bounded request bodies, reject cross-origin mutations, identify the session, apply rate limits, validate every action, and commit related record changes inside SQLite transactions. Dynamic routes disable caching where personal or changing data is involved.")
add_heading(doc, "Workspace transaction model", 2)
add_body(doc, "The workspace API uses a single action-oriented endpoint for the preview lifecycle. Actions include profile updates, task creation, saving, applying, selecting a builder, messages, submissions, evidence, revisions, completion, disputes, cancellation, reclaiming, milestones, and reviews. The server checks the task state and user role again for every mutation.")
add_heading(doc, "Preview and on chain separation", 2)
add_body(doc, "When a live contract address is configured, the local workspace creation endpoint refuses to create a second unfunded representation and directs the user to the on-chain posting form. Preview completion and dispute events explicitly state that no funds moved. This wording and validation protect users from confusing collaboration state with financial settlement.")

add_heading(doc, "Authentication and Session Design", 1, True)
add_heading(doc, "Password accounts", 2)
add_body(doc, "Sign-up normalizes the email address, validates a password of at least ten characters, and creates a new profile identifier. Passwords are derived with Node scrypt using a random salt, parameters N 16384, r 8, p 1, and a 64-byte output. Verification uses a constant-time comparison. Account records store only the salt and derived hash, not the original password.")
add_heading(doc, "Wallet identity", 2)
add_body(doc, "Wallet authentication begins with a five-minute challenge containing the origin, wallet address, random nonce, and expiry. The browser asks the wallet to sign the exact message. The server verifies the signature, consumes the challenge once, and migrates guest-owned records to the verified wallet profile inside one transaction.")
add_heading(doc, "Session cookies", 2)
add_body(doc, "Sessions use random 32-byte tokens stored in an HTTP-only cookie. The database stores a hash of the token and a 30-day expiry. SameSite Lax reduces cross-site request abuse. The Secure flag is enabled when the trusted forwarded protocol is HTTPS. Signing in rotates the token and removes the previous session and challenge.")
add_heading(doc, "Test accounts", 2)
add_body(doc, "When TASKRYPT_TEST_MODE equals 1, the sign-in page exposes Maya Chen and Noah Williams. Selecting one seeds their profiles and shared conversation if needed, rotates the current session, and opens the message center. This is intentionally a testing feature and must be disabled for a real public production environment.")

add_heading(doc, "Messaging and Notification System", 1, True)
add_heading(doc, "Conversation model", 2)
add_body(doc, "Direct chat is one-to-one. A deterministic thread identifier is derived from the sorted member identifiers, preventing duplicate threads for the same pair. New contacts begin as message requests. The recipient must accept before replying, or may decline and remove the thread and its messages.")
add_heading(doc, "Message delivery", 2)
add_body(doc, "Each send carries a client nonce. The server derives a message identifier from the sender and nonce, so retrying the same request does not create a duplicate. The chat popup immediately renders a gray pending bubble, then replaces it with the confirmed server message. Failed sends restore the text to the composer.")
add_heading(doc, "Live updates", 2)
add_body(doc, "The server exposes a Server-Sent Events stream. Approximately every 650 milliseconds, it compares a digest of the signed-in user’s threads, read positions, and message timestamps. A change emits a chat event that invalidates the relevant TanStack Query caches. Heartbeats run every 15 seconds. This provides near-live updates over ordinary HTTP, but it is not a WebSocket transport.")
add_heading(doc, "Unread semantics", 2)
add_bullets(doc, [
    "The header message badge counts conversations that contain at least one unread message.",
    "The badge beside a person counts unread messages from that specific conversation.",
    "Opening a visible conversation advances its read timestamp through the most recent message.",
    "Mark all read advances the read timestamp for every thread belonging to the current user.",
    "The notification badge is separate and counts unread workspace notifications.",
])
add_heading(doc, "History privacy and deletion", 2)
add_body(doc, "The API confirms membership before returning a thread. History is returned in pages of 50 messages. Only the sender may delete a message; deletion clears the text but leaves a marker so both participants retain an understandable timeline. Search returns public profile fields only and excludes email addresses.")

add_heading(doc, "Data Storage and Domain Model", 1, True)
add_heading(doc, "Local workspace database", 2)
add_body(doc, "The preview workspace uses Node’s built-in SQLite driver. A generic records table stores JSON by bucket and identifier. Write groups use BEGIN IMMEDIATE transactions, and the database enables write-ahead logging, a five-second busy timeout, and periodic optimization. This design is compact and easy to back up for a single local server.")
add_table(doc, ["Record type", "Purpose", "Privacy boundary"], [
    ("Profile", "Name, biography, skills, portfolio, optional wallet, headline, location, and avatar", "Public fields are exposed; account email remains private"),
    ("Workspace task", "Preview scope, reward, asset, parties, deadlines, state, and dispute fields", "Public listing with participant-only collaboration records"),
    ("Entry", "Application, project message, submission, evidence, or lifecycle event", "Filtered to the author or task participants"),
    ("Milestone", "Planned allocation, evidence, submission, and approval state", "Task participants"),
    ("Review", "One rating and text record per participant after completion", "Displayed on public builder profiles"),
    ("Chat thread and message", "Members, request state, read positions, timestamps, message text, and deletion marker", "Thread members only"),
    ("File", "Owner, task, original name, size, and opaque disk identifier", "Task participants only; forced download"),
    ("Session challenge and limit", "Authentication state and per-minute counters", "Server only"),
], widths=[1.45, 3.4, 2.15], small=True)
add_heading(doc, "Attachment storage", 2)
add_body(doc, "Attachments are stored outside the public web directory under an opaque identifier. The server accepts PDF, common image, text, Markdown, CSV, and JSON extensions, limits each file to 5 MB, and limits each owner to 50 MB. Downloads use application/octet-stream, Content-Disposition attachment, nosniff, private no-store caching, and a participant authorization check.")
add_heading(doc, "Limits of SQLite", 2)
add_body(doc, "SQLite is appropriate for the current single-server preview because it needs no separate database service and supports atomic local writes. It is not suitable for a stateless multi-instance deployment unless storage, locking, replication, backup, and failover are redesigned. A production workspace should move to a managed transactional database and object storage.")

add_heading(doc, "Indexer PostgreSQL and IPFS", 1, True)
add_heading(doc, "Event indexer", 2)
add_body(doc, "The TypeScript indexer connects to Base Sepolia through viem, waits for a configurable confirmation depth, reads contract events in bounded block ranges, and stores query-friendly records through Prisma. Checkpoints allow it to resume without replaying the entire chain. Processed-log identifiers prevent duplicate event application.")
add_heading(doc, "Why PostgreSQL is used", 2)
add_body(doc, "Blockchain nodes are optimized for verified state and log retrieval, not product search. PostgreSQL supports filters, text matching, cursor pagination, relations, and operational queries without asking the wallet or RPC node to scan large ranges. The index remains a projection; contract state is authoritative for settlement.")
add_heading(doc, "IPFS role", 2)
add_body(doc, "A task’s metadata URI and submission references can point to IPFS. This keeps larger human-readable content outside contract storage while preserving a content-addressed reference. The indexer maintains an IPFS cache with success or failure state, fetched content, timestamps, and errors so the website does not repeatedly depend on a public gateway for every list render.")
add_heading(doc, "Indexer operational behavior", 2)
add_bullets(doc, [
    "RPC calls time out after 30 seconds and retry up to five times with exponential delay.",
    "The configured maximum block range defaults to 500 blocks.",
    "The health service exposes readiness, checkpoint, error information, searchable tasks, and applications.",
    "The web application gives its indexer gateway an eight-second timeout and returns an explicit unavailable response when the upstream service fails.",
])

add_heading(doc, "API Reference", 1, True)
add_table(doc, ["Endpoint", "Methods", "Purpose", "Important controls"], [
    ("/api/auth", "POST", "Password sign-up and sign-in, test sign-in, logout", "Origin check, bounded body, rotation, rate limits, no-store"),
    ("/api/workspace", "GET POST", "Read the private workspace snapshot and perform action-based mutations", "Session filtering, origin check, 64 KB body, role and state checks, transactions"),
    ("/api/workspace/files", "GET POST", "Upload and download participant attachments", "5 MB file limit, 50 MB owner quota, extension allowlist, forced download"),
    ("/api/chat", "GET POST", "Thread directory, history, people search, send, read, delete, request decisions", "Signed-in identity, membership, 20 KB body, nonce idempotency, 90 actions per minute"),
    ("/api/chat/stream", "GET", "Near-live chat change notifications", "Signed-in identity, SSE heartbeat, connection cleanup"),
    ("/api/network", "GET", "Events, receipts, fees, balances, and token information", "Input validation, bounded event window, RPC timeout"),
    ("/api/indexed-tasks", "GET", "Gateway to searchable indexed tasks", "Server-only upstream URL, input truncation, 12-item pages, eight-second timeout"),
    ("/api/indexed-applications", "GET", "Gateway to application records for a contract task", "Numeric task validation, server-only upstream URL, explicit degraded state"),
], widths=[1.6, 0.85, 2.55, 2.0], small=True)
add_heading(doc, "Response and error conventions", 2)
add_body(doc, "Personal and changing responses use Cache-Control no-store. Invalid user input normally returns a JSON error with status 400. Unauthenticated chat returns 401, absent private resources return 404, rate limits return 429 where implemented, indexer outages return 503, and network gateway failures return 502. Client components translate these states into targeted messages and retry controls.")

add_heading(doc, "Security and Privacy", 1, True)
add_table(doc, ["Threat or failure", "Implemented control", "Remaining work"], [
    ("Cross-site mutation", "Origin and forwarded-origin comparison on state-changing endpoints; SameSite session cookie", "Production proxy allowlist and edge CSRF testing"),
    ("Password disclosure", "scrypt with random salt; constant-time verification; HTTP-only session cookie", "Credential reset, breach monitoring, and managed secret policy"),
    ("Session theft or fixation", "Random 32-byte token, hashed server record, token rotation, expiry, Secure on HTTPS", "Device management, revocation UI, and anomaly detection"),
    ("Unauthorized private data", "Participant filtering for tasks, messages, evidence, and files; thread membership checks", "Formal authorization tests for every future action"),
    ("Oversized request or storage abuse", "Bounded streaming body reads, per-minute limits, file and owner quotas", "Distributed edge limits, abuse reporting, malware scanning"),
    ("Smart contract reentrancy", "Settlement lock and checks before external transfer", "Independent audit and production monitoring"),
    ("Token accounting mismatch", "Pre and post balance checks reject fee-on-transfer funding", "Token allowlist policy and adversarial token review"),
    ("Lost or stalled participants", "Claim, review, submission, and dispute timeout paths", "Operational communication and arbitration policy"),
    ("Private file execution", "Opaque storage, allowlisted extensions, octet-stream forced download, nosniff", "Content scanning, quarantine, retention, and deletion workflow"),
], widths=[1.55, 3.35, 2.1], small=True)
add_heading(doc, "Privacy model", 2)
add_body(doc, "Public task and profile information must be treated as public. Account email, session state, direct messages, project entries, attachments, and dispute evidence remain server-side and are filtered by identity. The current system has no complete deletion, export, retention, regional residency, or moderation workflow; those policies and tools are required before handling production personal data.")
add_heading(doc, "Smart contract security status", 2)
add_body(doc, "The repository includes unit, fuzz, and invariant tests, but the contract has not been represented as independently audited in the current materials. The security policy asks researchers to report suspected vulnerabilities privately because escrowed funds may be at risk. Production launch requires an external audit, deployment controls, monitoring, and a documented incident response process.")

add_heading(doc, "Reliability Performance and Accessibility", 1, True)
add_heading(doc, "Reliability mechanisms", 2)
add_bullets(doc, [
    "SQLite transactions keep related preview state changes atomic.",
    "Chat nonces make repeated sends idempotent.",
    "Indexer checkpoints and processed-log records make chain ingestion resumable.",
    "RPC retries and explicit timeouts keep external dependencies from hanging indefinitely.",
    "Contract transactions revert completely when validation or transfer fails.",
    "Loading, empty, error, and unconfigured states avoid presenting stale placeholders as real data.",
])
add_heading(doc, "Performance approach", 2)
add_body(doc, "The marketplace paginates to 12 task cards, chat history returns 50 messages per page, contract activity scans no more than 500 blocks per request, and indexed API pages cap results. TanStack Query caches server state and refreshes only when stale or invalidated. Direct event reading is reserved for the bounded activity view, while the indexer serves broader search.")
add_heading(doc, "Motion and perceived quality", 2)
add_body(doc, "The interface uses route transitions, optimistic chat bubbles, hover feedback, sidebar motion, and section reveals to make state changes understandable. Scroll reveals use IntersectionObserver and trigger once per section. The site disables or collapses motion when the operating system requests reduced motion.")
add_heading(doc, "Accessibility release checks", 2)
add_bullets(doc, [
    "Keyboard-only navigation through sidebar, popovers, filters, dialogs, forms, and chat.",
    "Screen-reader verification of headings, labels, unread counts, state changes, and errors.",
    "Text enlargement to 200 percent without clipped controls or horizontal loss of meaning.",
    "Color contrast review for mint, gray, magenta, focus, disabled, loading, and pending states.",
    "Reduced-motion and high-latency testing across desktop and mobile widths.",
])

add_heading(doc, "Testing and Quality Assurance", 1, True)
add_table(doc, ["Test area", "Current coverage", "What it protects"], [
    ("Solidity unit tests", "Lifecycle success and revert paths for creation, claims, approval, submission, disputes, refunds, fees, metadata, administration, and pagination", "Role and state authorization, deadline rules, and fund movement"),
    ("Solidity fuzz tests", "Variable rewards, deadlines, and protocol fee splits", "Precision, boundary values, and conservation of escrow"),
    ("Solidity invariant test", "Random reachable lifecycle calls with escrow balance compared to active liabilities", "Double payment, leakage, and stuck accounting"),
    ("Workspace lifecycle script", "Two-party application, selection, messages, delivery, revisions, milestones, disputes, reviews, attachments, wallet identity, and cleanup", "Authorization and cross-feature consistency"),
    ("Authentication script", "Sign-up, sign-in, wrong password, duplicate account, migration, rotation, logout, privacy, and origin rejection", "Account integrity and session safety"),
    ("Chat script", "Thread identity, duplicate send, pagination, unread state, sender deletion, outsider denial, search privacy, and rate behavior", "Private messaging correctness"),
    ("Build and static checks", "Next.js production build and TypeScript; separate ESLint script", "Compilation, type safety, route generation, and common code defects"),
], widths=[1.35, 3.65, 2.0], small=True)
add_heading(doc, "Required preproduction validation", 2)
add_body(doc, "Before real funds are invited, testing must include a contract audit, real wallet and token transactions on a controlled testnet, cross-device chat, mobile and assistive-technology checks, load and concurrency tests, backup restoration, indexer replay, RPC outage drills, file scanning, penetration testing, and an end-to-end mapping between authenticated workspace participants and contract addresses.")

add_heading(doc, "Deployment and Operations", 1, True)
add_heading(doc, "Local deployment", 2)
add_body(doc, "The current web application runs with Node 24 on port 3001. The production-style local command builds Next.js and starts the server. A temporary ngrok tunnel may expose that local server for controlled testing. Test-mode accounts are enabled through TASKRYPT_TEST_MODE and should not be treated as a production authentication feature.")
add_heading(doc, "Production topology", 2)
add_numbered(doc, [
    "Deploy the Next.js application behind trusted HTTPS termination with correct forwarded host and protocol handling.",
    "Move private workspace records and attachments to durable managed services that support backups, access controls, and multi-instance concurrency.",
    "Run the indexer as a long-lived service with PostgreSQL, health checks, checkpoint monitoring, and a trusted RPC provider.",
    "Deploy the audited contract with documented owner, fee recipient, arbitrator, review period, dispute timeout, and claim grace period.",
    "Configure the web application with the exact contract address, RPC endpoint, indexer URL, persistent data services, and public site URL.",
    "Add centralized logs, metrics, alerts, incident response, abuse controls, and restore testing before launch.",
])
add_heading(doc, "Operational ownership", 2)
add_table(doc, ["Area", "Operational responsibility"], [
    ("Web application", "Availability, releases, environment configuration, security headers, error monitoring, and rollback"),
    ("Workspace data", "Encryption, backup, restore, retention, deletion, quotas, and access review"),
    ("Indexer", "RPC health, checkpoint lag, replay, schema migration, database capacity, and IPFS cache errors"),
    ("Smart contract", "Deployment records, owner and arbitrator keys, fee changes, event monitoring, audit findings, and incident response"),
    ("User support", "Account recovery, disputes, abuse reports, privacy requests, and clear separation of preview from funded tasks"),
], widths=[1.6, 5.4])

add_heading(doc, "Configuration Reference", 1, True)
add_table(doc, ["Variable", "Service", "Purpose", "Default or requirement"], [
    ("NEXT_PUBLIC_BOUNTY_BOARD_ADDRESS", "Web", "Address of the deployed BountyBoard contract", "Zero address means contract actions are disabled"),
    ("NEXT_PUBLIC_RPC_URL", "Web", "Base Sepolia JSON-RPC endpoint", "Public Base Sepolia endpoint in example"),
    ("NEXT_PUBLIC_IPFS_GATEWAY", "Web", "HTTP gateway for IPFS metadata", "https://ipfs.io/ipfs/"),
    ("NEXT_PUBLIC_SITE_URL", "Web", "Canonical public origin for metadata and links", "Must match deployment"),
    ("INDEXER_API_URL", "Web", "Trusted server-side URL of the indexer health API", "Optional; unconfigured mode falls back"),
    ("TASKRYPT_DATA_DIR", "Web", "Private SQLite and attachment directory", "apps/web/.taskrypt-data"),
    ("TASKRYPT_TEST_MODE", "Web", "Enables the two chat test accounts", "Use 1 only for testing"),
    ("RPC_URL", "Indexer", "Blockchain RPC endpoint", "Required"),
    ("BOUNTY_BOARD_ADDRESS", "Indexer", "Contract whose events are indexed", "Required"),
    ("DATABASE_URL", "Indexer", "PostgreSQL connection used by Prisma", "Required"),
    ("START_BLOCK", "Indexer", "First block when no checkpoint exists", "0"),
    ("CONFIRMATION_BLOCKS", "Indexer", "Blocks retained before logs are considered stable", "5"),
    ("MAX_BLOCK_RANGE", "Indexer", "Maximum blocks processed per request", "500"),
    ("HEALTH_PORT", "Indexer", "Read-only health and query API port", "8080"),
    ("IPFS_GATEWAY_URL", "Indexer", "Gateway used to hydrate metadata", "https://ipfs.io/ipfs/"),
], widths=[2.0, 0.8, 2.8, 1.4], small=True)

add_heading(doc, "Known Limitations", 1, True)
add_numbered(doc, [
    "Workspace milestones do not trigger partial contract payments. The current contract settles one full reward.",
    "Preview tasks and on-chain tasks are separate records. A complete identity and settlement mapping is still required.",
    "Preview disputes record evidence but do not have a fabricated arbitrator or automatic real payment outcome.",
    "SQLite and local attachments are not suitable for stateless multi-instance hosting without a new persistence design.",
    "Email, mobile push, and scheduled background notification delivery are not connected.",
    "Activity reads only bounded recent RPC windows; historical analytics depend on the indexer.",
    "IPFS pinning and rich embedded previews for repositories, images, code, and PDFs are not complete.",
    "The live chat stream uses periodic digest checks over SSE rather than a distributed realtime message broker.",
    "Account recovery, deletion, export, moderation, malware scanning, and privacy operations are incomplete.",
    "The contract and full platform have not been documented as independently audited or production-certified.",
])

add_heading(doc, "Recommended Roadmap", 1, True)
add_table(doc, ["Phase", "Objective", "Exit criteria"], [
    ("1 Foundation hardening", "Complete contract audit, fix findings, select owner and arbitrator controls, document deployment, and run real testnet transactions.", "Audit closed, deployment reproducible, fund-conservation tests and monitored testnet lifecycle pass"),
    ("2 Durable platform", "Replace local persistence with managed database and object storage; add backups, retention, scanning, edge limits, and observability.", "Restore drill passes, access review complete, load target met, and incident alerts tested"),
    ("3 Unified work lifecycle", "Map authenticated profiles to wallet addresses and contract tasks; verify settlement events before reflecting them in the workspace.", "Every displayed funded status can be reconciled to contract state and participant identity"),
    ("4 Production communication", "Add distributed realtime delivery, background notifications, recovery, moderation, and privacy operations.", "Cross-device tests pass and operational policies have assigned owners"),
    ("5 Expanded protocol", "Evaluate audited milestone payments, decentralized arbitration, reputation proofs, gas sponsorship, and treasury integrations.", "Each protocol extension has a separate threat model, tests, audit, and migration plan"),
], widths=[1.25, 4.05, 1.7], small=True)
add_heading(doc, "What should remain unchanged", 2)
add_body(doc, "Future work should preserve the current separation between public settlement facts and private collaboration content. Search databases may improve speed, but they should remain projections. Interface motion may improve clarity, but financial actions must continue to show exact amounts, assets, addresses, deadlines, and transaction status.")

add_heading(doc, "Repository Map", 1, True)
add_table(doc, ["Path", "Contents"], [
    ("contracts/src/BountyBoard.sol", "Escrow contract, lifecycle state machine, fees, timeouts, role checks, events, and settlement helpers"),
    ("contracts/test", "Unit, fuzz, and invariant tests"),
    ("contracts/script", "Deployment script and constructor configuration"),
    ("apps/web/app", "Next.js routes, layouts, route handlers, loading states, error states, and CSS"),
    ("apps/web/components", "Marketplace, workspace, messaging, navigation, account, wallet, artwork, and reusable interface components"),
    ("apps/web/lib", "Contract bindings, domain types, formatting, local data logic, authentication helpers, chat client, and server storage"),
    ("apps/web/hooks", "Contract, metadata, token, mock-store, and query hooks"),
    ("services/indexer/src", "RPC client, event processing, checkpointing, retries, health API, and IPFS hydration"),
    ("services/indexer/prisma", "PostgreSQL schema for bounties, disputes, applications, processed logs, checkpoints, and IPFS cache"),
    ("shared/abis", "Generated contract ABI consumed by the web application"),
    ("docs", "Architecture and state-machine references"),
], widths=[2.15, 4.85])

add_heading(doc, "Glossary", 1, True)
add_table(doc, ["Term", "Meaning in Taskrypt"], [
    ("Bounty or task", "A scoped unit of work with a reward, deadline, metadata reference, participants, and lifecycle state."),
    ("Poster", "The person who creates and funds a task or creates a preview workspace task."),
    ("Hunter or builder", "The person who claims or is selected for a task and submits the work."),
    ("Escrow", "Funds held by the BountyBoard contract until a valid payout or refund path executes."),
    ("Arbitrator", "The address authorized to choose the poster or hunter as winner of an on-chain dispute."),
    ("Preview task", "A local workspace record used for collaboration testing; it does not imply that funds moved."),
    ("Metadata URI", "A URI, often IPFS-based, that points to human-readable task details stored outside the contract."),
    ("Submission hash", "A fixed-size on-chain reference derived from delivery evidence or an external content identifier."),
    ("Indexer", "A service that converts confirmed contract events into searchable PostgreSQL records."),
    ("Checkpoint", "The last block the indexer has safely processed for a contract."),
    ("SSE", "Server-Sent Events, the one-way HTTP stream used to notify the browser that chat state changed."),
    ("Idempotency", "The guarantee that retrying the same identified operation does not create duplicate side effects."),
    ("WAL", "SQLite write-ahead logging, which improves local durability and read/write concurrency."),
    ("Base Sepolia", "The Ethereum-compatible test network configured for contract reads and test transactions."),
], widths=[1.55, 5.45])

add_heading(doc, "Source Basis", 1, True)
add_body(doc, "This documentation reflects the repository implementation and project notes current on September 8, 2026. The primary sources are the Next.js application under apps/web, the BountyBoard Solidity contract and tests under contracts, the TypeScript and Prisma indexer under services/indexer, shared ABI artifacts, and the architecture, state-machine, security, and workspace release documents at the repository root and in docs.")
add_body(doc, "Where a feature is described as preview, optional, unconfigured, not audited, or future work, that qualification is part of the current system boundary. Operators should update this document whenever contract behavior, storage architecture, authentication, public routes, API actions, or deployment assumptions change.")

# Document properties and field refresh
doc.core_properties.title = "Taskrypt Website System Documentation"
doc.core_properties.subject = "Product functions architecture technology rationale security testing and operations"
doc.core_properties.author = "Taskrypt project"
doc.core_properties.keywords = "Taskrypt, system documentation, blockchain, escrow, Next.js, chat, indexer"
settings = doc.settings._element
update_fields = settings.find(qn("w:updateFields"))
if update_fields is None:
    update_fields = OxmlElement("w:updateFields")
    settings.append(update_fields)
update_fields.set(qn("w:val"), "true")

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
doc.save(str(OUTPUT))
print(OUTPUT)
