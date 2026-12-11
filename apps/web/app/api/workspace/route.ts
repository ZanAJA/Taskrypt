import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { isAddress, verifyMessage, parseUnits } from "viem";
import { all, atomic, event, get, notify, put, remove, snapshot } from "@/lib/server/workspace-db";
import { checkOrigin, establishSession, session, sessionCookie } from "@/lib/server/workspace-session";
import type { Alert, Entry, Milestone, Notification, Profile, Review, WorkspaceTask } from "@/lib/workspace-types";
import { readBoundedBody } from "@/lib/server/request-body";
import { limitWorkspaceActions } from "@/lib/server/workspace-limits";
import { updateProfile } from "@/lib/profile";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const REVIEW_WINDOW=3*86400000;
const DISPUTE_TIMEOUT=24*60*60*1000;
function text(value: unknown, max = 4000) { if (typeof value !== "string" || !value.trim() || value.length > max)
    throw new Error("Please complete the required fields within the character limit."); return value.trim(); }
function url(value: unknown) { if (!value)
    return ""; const result = text(value, 2000); if (!/^https:\/\//.test(result) && !/^ipfs:\/\/[a-zA-Z0-9]+/.test(result))
    throw new Error("Use an HTTPS or IPFS link."); return result; }
function amount(value: unknown) { const result = text(value, 40); if (!/^\d+(\.\d{1,18})?$/.test(result) || Number(result) <= 0 || !Number.isFinite(Number(result)))
    throw new Error("Enter a positive reward."); return result; }
export async function GET() { const { me } = await session(); return Response.json(snapshot(me), { headers: { "Cache-Control": "no-store" } }); }
export async function POST(request: Request) {
    try {
        checkOrigin(request);
        if (Number(request.headers.get("content-length") || 0) > 64000)
            throw new Error("Request too large.");
        const raw = new TextDecoder().decode(await readBoundedBody(request, 64000));
        if (raw.length > 64000)
            throw new Error("Request too large.");
        const body = JSON.parse(raw);
        const { me, key } = await session();
        limitWorkspaceActions(key, "write", 60);
        if (body.action === "logout") {
            atomic(() => {
                remove("sessions", key);
                remove("challenges", key);
            });
            (await cookies()).delete(sessionCookie);
            return Response.json({ signedOut: true });
        }
        if (body.action === "challenge") {
            const address = text(body.address, 42).toLowerCase();
            if (!isAddress(address))
                throw new Error("Invalid wallet address.");
            const message = `Sign in to Taskrypt\nOrigin: ${new URL(request.url).origin}\nWallet: ${address}\nNonce: ${randomUUID()}\nExpires: ${new Date(Date.now() + 300000).toISOString()}`;
            put("challenges", key, { address, message, expires: Date.now() + 300000 });
            return Response.json({ message });
        }
        if (body.action === "verify") {
            if (get<{ email: string }>("account-users", me.id))
                throw new Error("Sign out of your password account before verifying a wallet.");
            const challenge = get<{
                address: string;
                message: string;
                expires: number;
            }>("challenges", key);
            if (!challenge || challenge.expires < Date.now() || !await verifyMessage({ address: challenge.address as `0x${string}`, message: challenge.message, signature: text(body.signature, 300) as `0x${string}` }))
                throw new Error("Wallet verification failed or expired.");
            const profile = get<Profile>("profiles", challenge.address) || { ...me, id: challenge.address, wallet: challenge.address };
            atomic(() => {
                if (get<{
                    message: string;
                }>("challenges", key)?.message !== challenge.message)
                    throw new Error("This sign-in request has already been used.");
                put("profiles", profile.id, { ...profile, wallet: challenge.address });
                if (me.id.startsWith("guest-")) {
                    for (const bucket of ["tasks", "entries", "reviews", "notifications", "alerts", "files"]) {
                        for (const record of all<Record<string, unknown>>(bucket)) {
                            let changed = false;
                            for (const field of ["poster", "builder", "author", "recipient", "owner"])
                                if (record[field] === me.id) {
                                    record[field] = profile.id;
                                    changed = true;
                                }
                            if (changed)
                                put(bucket, String(record.id), record);
                        }
                    }
                    for (const saved of all<{
                        owner: string;
                        taskId: string;
                    }>("saved"))
                        if (saved.owner === me.id) {
                            remove("saved", `${me.id}:${saved.taskId}`);
                            put("saved", `${profile.id}:${saved.taskId}`, { ...saved, owner: profile.id });
                        }
                }
                remove("challenges", key);
            });
            await establishSession(profile.id, key);
            return Response.json(snapshot(get<Profile>("profiles", profile.id)!));
        }
        const result = atomic(() => {
            const id = randomUUID();
            const action = text(body.action, 40);
            if (action === "profile") {
                put("profiles", me.id, updateProfile(me,body));
            }
            else if (action === "create") {
                const contract = process.env.NEXT_PUBLIC_BOUNTY_BOARD_ADDRESS;
                if (contract && contract !== "0x0000000000000000000000000000000000000000")
                    throw new Error("Use the on-chain posting form to fund this task.");
                const deadline = new Date(text(body.deadline, 40));
                if (!Number.isFinite(deadline.getTime()) || deadline.getTime() <= Date.now())
                    throw new Error("Choose a future deadline.");
                const task: WorkspaceTask = { id, title: text(body.title, 120), description: text(body.description, 6000), category: text(body.category, 60), reward: amount(body.reward), asset: text(body.asset || "ETH", 42), deadline: deadline.toISOString(), poster: me.id, status: "Open", created: Date.now(), preview: true };
                put("tasks", id, task);
                event(task, me.id, "Task posted in preview workspace. No funds moved.");
                for (const alert of all<Alert>("alerts"))
                    if (alert.owner !== me.id && task.asset === "ETH" && (!alert.category || task.category.toLowerCase().includes(alert.category.toLowerCase())) && parseUnits(task.reward, 18) >= parseUnits(alert.minimum, 18))
                        notify(alert.owner, `New matching task: ${task.title}`, id);
                return id;
            }
            else if (action === "alert") {
                put("alerts", id, { id, owner: me.id, category: typeof body.category === "string" ? body.category.slice(0, 60) : "", minimum: body.minimum ? amount(body.minimum) : "0" } satisfies Alert);
            }
            else if (action === "remove-alert") {
                if (get<Alert>("alerts", body.id)?.owner !== me.id)
                    throw new Error("Alert unavailable.");
                remove("alerts", body.id);
            }
            else if (action === "read") {
                for (const n of all<Notification>("notifications"))
                    if (n.owner === me.id)
                        put("notifications", n.id, { ...n, read: true });
            }
            else {
                const task = get<WorkspaceTask>("tasks", text(body.taskId, 100));
                if (!task)
                    throw new Error("Task not found.");
                const isPoster = task.poster === me.id, isBuilder = task.builder === me.id;
                const participant = isPoster || isBuilder;
                if (action === "save") {
                    const savedId = `${me.id}:${task.id}`;
                    if (get("saved", savedId))
                        remove("saved", savedId);
                    else
                        put("saved", savedId, { owner: me.id, taskId: task.id });
                }
                else if (action === "apply") {
                    if (isPoster || task.status !== "Open" || new Date(task.deadline).getTime() < Date.now())
                        throw new Error("This task is not accepting applications.");
                    if (all<Entry>("entries").some(e => e.taskId === task.id && e.author === me.id && e.kind === "application"))
                        throw new Error("You already applied to this task.");
                    put("entries", id, { id, taskId: task.id, author: me.id, kind: "application", text: text(body.text), url: url(body.url), created: Date.now(), status: "Pending" } satisfies Entry);
                    notify(task.poster, `${me.name} applied to ${task.title}`, task.id);
                }
                else if (action === "accept") {
                    if (!isPoster || task.status !== "Open" || new Date(task.deadline).getTime() <= Date.now())
                        throw new Error("Only the poster can select a builder for an open task.");
                    const entry = get<Entry>("entries", text(body.entryId, 100));
                    if (!entry || entry.taskId !== task.id || entry.kind !== "application" || entry.status !== "Pending")
                        throw new Error("Application unavailable.");
                    for (const e of all<Entry>("entries"))
                        if (e.taskId === task.id && e.kind === "application")
                            put("entries", e.id, { ...e, status: e.id === entry.id ? "Accepted" : "Declined" });
                    const next = { ...task, builder: entry.author, status: "Claimed" as const, claimedAt:Date.now() };
                    put("tasks", task.id, next);
                    event(next, me.id, "Builder selected. Work can begin.");
                }
                else if (["message", "submission", "evidence"].includes(action)) {
                    if (!participant)
                        throw new Error("Only task participants can access this conversation.");
                    if (action === "submission" && (!isBuilder || !["Claimed", "Submitted"].includes(task.status)))
                        throw new Error("Only the selected builder can submit active work.");
                    if(action === "submission" && new Date(task.deadline).getTime() < Date.now())
                        throw new Error("The delivery deadline has passed. Ask the poster to reopen the task.");
                    if (action === "evidence" && task.status !== "Disputed")
                        throw new Error("Open a dispute before adding evidence.");
                    const fileId = typeof body.fileId === "string" ? body.fileId : undefined;
                    const file = fileId ? get<{
                        owner: string;
                        taskId: string;
                    }>("files", fileId) : undefined;
                    if (fileId && (file?.owner !== me.id || file?.taskId !== task.id))
                        throw new Error("Attachment unavailable.");
                    put("entries", id, { id, taskId: task.id, author: me.id, kind: action as Entry["kind"], text: text(body.text), url: url(body.url), fileId, created: Date.now() } satisfies Entry);
                    if (action === "submission")
                        put("tasks", task.id, { ...task, status: "Submitted", reviewDeadline:Date.now()+REVIEW_WINDOW });
                    event(task, me.id, action === "message" ? "New message in the task conversation." : action === "submission" ? "A new delivery revision is ready to review." : "Dispute evidence added.");
                }
                else if (action === "revision") {
                    if (!isPoster || task.status !== "Submitted")
                        throw new Error("Only the poster can request a revision during review.");
                    put("tasks", task.id, { ...task, status: "Claimed", reviewDeadline:undefined });
                    event(task, me.id, `Revision requested: ${text(body.text)}`);
                }
                else if (action === "complete") {
                    if (!isPoster || task.status !== "Submitted" || !task.preview)
                        throw new Error("Only the poster can approve submitted preview work.");
                    if (all<Milestone>("milestones").some(m => m.taskId === task.id && m.status !== "Approved"))
                        throw new Error("Review and approve each milestone before completing this task.");
                    put("tasks", task.id, { ...task, status: "Paid", completedAt:Date.now(), reviewDeadline:undefined });
                    event(task, me.id, "Delivery approved in preview. No on-chain payment was made.");
                }
                else if (action === "dispute") {
                    if (!participant || !["Claimed", "Submitted"].includes(task.status))
                        throw new Error("A dispute requires an active task and a participant.");
                    put("tasks", task.id, { ...task, status: "Disputed", disputeRaisedAt:Date.now(), disputeRaisedBy:me.id, statusBeforeDispute:task.status as "Claimed"|"Submitted" });
                    event(task, me.id, `Dispute opened: ${text(body.text)}`);
                }
                else if(action === "cancel"){
                    if(!isPoster||task.status!=="Open")throw new Error("Only the poster can cancel an open task.");
                    const next={...task,status:"Refunded" as const,completedAt:Date.now()};put("tasks",task.id,next);event(next,me.id,"Task cancelled in preview. No funds moved.");
                }
                else if(action === "reclaim"){
                    if(!isPoster||!["Open","Claimed"].includes(task.status)||new Date(task.deadline).getTime()>Date.now())throw new Error("This task can be reclaimed by its poster after the deadline.");
                    const next={...task,status:"Refunded" as const,completedAt:Date.now()};put("tasks",task.id,next);event(next,me.id,"Expired task closed in preview. No funds moved.");
                }
                else if(action === "resolve-timeout"){
                    if(!participant||task.status!=="Disputed"||!task.disputeRaisedAt||Date.now()<task.disputeRaisedAt+DISPUTE_TIMEOUT)throw new Error("Dispute timeout is not available yet.");
                    const winner=task.disputeRaisedBy===task.poster?task.builder:task.poster;
                    const next={...task,status:"Resolved" as const,resolvedFor:winner,completedAt:Date.now()};put("tasks",task.id,next);event(next,me.id,`Preview dispute timeout resolved for ${winner===task.poster?"the poster":"the builder"}. No funds moved.`);
                }
                else if (action === "milestone") {
                    if (!isPoster || task.status !== "Open")
                        throw new Error("Set milestones before selecting a builder.");
                    const value = amount(body.amount);
                    if (all<Milestone>("milestones").filter(m => m.taskId === task.id).reduce((sum, m) => sum + parseUnits(m.amount, 18), 0n) + parseUnits(value, 18) > parseUnits(task.reward, 18))
                        throw new Error("Milestone amounts exceed the task reward.");
                    put("milestones", id, { id, taskId: task.id, title: text(body.title, 120), amount: value, status: "Planned" } satisfies Milestone);
                }
                else if (action === "milestone-submit" || action === "milestone-approve") {
                    const milestone = get<Milestone>("milestones", text(body.id, 100));
                    if (!milestone || milestone.taskId !== task.id || !["Claimed", "Submitted"].includes(task.status))
                        throw new Error("Milestone unavailable.");
                    if (action === "milestone-submit") {
                        if (!isBuilder || milestone.status !== "Planned")
                            throw new Error("Only the builder can submit a planned milestone.");
                        put("milestones", milestone.id, { ...milestone, status: "Submitted", evidence: text(body.evidence) });
                    }
                    else {
                        if (!isPoster || milestone.status !== "Submitted")
                            throw new Error("Only the poster can approve submitted milestones.");
                        put("milestones", milestone.id, { ...milestone, status: "Approved" });
                    }
                    event(task, me.id, `${milestone.title}: ${action === "milestone-submit" ? "submitted" : "approved in preview; no funds moved"}.`);
                }
                else if (action === "review") {
                    if (!participant || !["Paid", "Resolved"].includes(task.status) || !task.builder)
                        throw new Error("Reviews unlock after completed work.");
                    if (all<Review>("reviews").some(r => r.taskId === task.id && r.author === me.id))
                        throw new Error("You already reviewed this task.");
                    const rating = Number(body.rating);
                    if (!Number.isInteger(rating) || rating < 1 || rating > 5)
                        throw new Error("Choose a rating from 1 to 5.");
                    put("reviews", id, { id, taskId: task.id, author: me.id, recipient: isPoster ? task.builder : task.poster, rating, text: text(body.text, 2000), created: Date.now() } satisfies Review);
                }
                else
                    throw new Error("Unknown action.");
            }
            return undefined;
        });
        return Response.json({ ...snapshot(get<Profile>("profiles", me.id)!), createdId: result });
    }
    catch (error) {
        return Response.json({ error: error instanceof Error ? error.message : "Unable to save changes." }, { status: 400 });
    }
}
