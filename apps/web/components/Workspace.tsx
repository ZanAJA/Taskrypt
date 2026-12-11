"use client";
import { ChatInbox } from "./ChatInbox";
import { useUnread } from "./UnreadState";
import { CountUp } from "./CountUp";
import { DemoUpdates } from "./DemoUpdates";
import { EditorialArtwork } from "./EditorialArtwork";
import { AppDatePicker } from "@/components/ui/date-picker";
import { AppSelect } from "@/components/ui/app-select";
import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useToast } from "@/components/Toast";
import type { WorkspaceData, WorkspaceTask } from "@/lib/workspace-types";
import { ProfileEditor } from "./ProfileEditor";
import { WorkspaceIdentity } from "./WorkspaceIdentity";
async function request(payload?: Record<string, unknown>) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
        const response = await fetch("/api/workspace", payload ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: controller.signal } : { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok)
            throw new Error(data.error || "Workspace unavailable.");
        return data;
    } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
            throw new Error("The workspace took too long to respond. Check your connection and try again.");
        throw error;
    } finally {
        window.clearTimeout(timeout);
    }
}

export function WorkspaceLoading({label="Opening your workspace"}:{label?:string}) {
    return <main className="work-shell workspace-loading" aria-busy="true" aria-live="polite">
      <div className="workspace-loading-heading">
        <div><span className="workspace-loading-kicker">TASKRYPT WORKSPACE</span><h1>{label}<span aria-hidden="true">…</span></h1><p>Bringing your projects and conversations into focus.</p></div>
        <span className="workspace-loading-pulse" aria-hidden="true"/>
      </div>
      <div className="workspace-loading-metrics" aria-hidden="true">
        {[0,1,2].map(item=><div key={item}><span/><strong/></div>)}
      </div>
      <section className="workspace-loading-panel" aria-hidden="true">
        <div className="workspace-loading-panel-head"><span/><span/></div>
        {[0,1,2].map(item=><div className="workspace-loading-row" key={item}><i/><div><span/><span/></div><b/></div>)}
      </section>
    </main>;
}
function Form({ action, children, send, label = "Save" }: {
    action: string;
    children: ReactNode;
    send: (body: Record<string, unknown>) => Promise<unknown>;
    label?: string;
}) {
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<string | null>(null);
    async function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const form = e.currentTarget; setBusy(true); setFailure(null); try {
        await send({ action, ...Object.fromEntries(new FormData(form)) });
        if (action !== "profile")
            form.reset();
    }
    catch (error) {
        // `send` already raised a toast; keep an inline copy so the reason stays
        // on screen next to the form the user still has to correct.
        setFailure(error instanceof Error ? error.message : "Something went wrong. Try again.");
    }
    finally {
        setBusy(false);
    } }
    return <form className="work-form" onSubmit={submit}>{children}{["message", "submission", "evidence"].includes(action) && <label>File attachment (optional, up to 5 MB)<input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json"/></label>}<button disabled={busy} className="work-button">{busy ? "Saving…" : label}</button>{failure && <p className="work-form-error" role="alert">{failure}</p>}</form>;
}
function Field({ name, label, type = "text", value, required = true }: {
    name: string;
    label: string;
    type?: string;
    value?: string;
    required?: boolean;
}) {
    if (type === "datetime-local" || type === "date") {
        return <AppDatePicker name={name} label={label} defaultValue={value} required={required} includeTime={type === "datetime-local"} placeholder={type === "date" ? "Pick a date" : "Pick deadline"} />;
    }
    return <label>{label}{type === "textarea" ? <textarea name={name} defaultValue={value} required={required} rows={3}/> : <input name={name} type={type} defaultValue={value} required={required}/>}</label>;
}
export function Workspace({ taskId, initialTab = "Overview" }: {
    taskId?: string;
    initialTab?: string;
}) {
    const {markRead}=useUnread();
    const client = useQueryClient();
    const { addToast } = useToast();
    const [tab, setTab] = useState(initialTab);
    const [filter, setFilter] = useState("All");
    const [now,setNow]=useState(0);
    useEffect(()=>{const tick=()=>setNow(Date.now());const start=window.setTimeout(tick,0);const interval=window.setInterval(tick,30000);return()=>{window.clearTimeout(start);window.clearInterval(interval);};},[]);
    const query = useQuery<WorkspaceData>({ queryKey: ["workspace"], queryFn: () => request(), refetchInterval: 15000, retry: 1 });
    const mutation = useMutation({ mutationFn: request, onSuccess: data => { client.setQueryData(["workspace"], data); addToast("Changes saved.", "success"); }, onError: (error: Error) => addToast(error.message, "error") });
    const send = async (body: Record<string, unknown>) => {
        const { file, ...payload } = body;
        if (file instanceof File && file.size && taskId) {
            try {
                const form = new FormData();
                form.set("file", file);
                form.set("taskId", taskId);
                const response = await fetch("/api/workspace/files", { method: "POST", body: form });
                const result = await response.json();
                if (!response.ok)
                    throw new Error(result.error);
                payload.fileId = result.id;
            }
            catch (error) {
                addToast(error instanceof Error ? error.message : "Upload failed.", "error");
                throw error;
            }
        }
        return mutation.mutateAsync({ ...payload, ...(taskId ? { taskId } : {}) });
    };
    if (query.isPending)
        return <WorkspaceLoading/>;
    if (!query.data)
        return <main className="work-shell"><h1>Workspace unavailable</h1><p>Your data has not been changed.</p><button className="work-button" onClick={() => query.refetch()}>Try again</button></main>;
    const d = query.data;
    const mine = d.tasks.filter(t => t.poster === d.me.id || t.builder === d.me.id);
    const applied = new Set(d.entries.filter(e => e.kind === "application" && e.author === d.me.id).map(e => e.taskId));
    const person = (id: string) => d.profiles.find(p => p.id === id)?.name || "Builder";
    const task = d.tasks.find(t => t.id === taskId);
    const workspaceTitles:Record<string,[string,string]> = {
      Overview:["Your workspace","Projects, conversations, and your next opportunity."],
      "My tasks":["Your project desk","Track applications, active work, and completed deliveries."],
      Inbox:["Inbox","System updates and project notices from Taskrypt."],
      Messages:["Messages","Your conversations, all in one place."],
      Saved:["Your shortlist","Keep the opportunities you want to come back to."],
      Notifications:["Your updates","Stay close to the work that needs your attention."],
      Profile:["Profile & account","Make your profile yours. Manage your details and workspace identity."],
    };
    const [pageTitle,pageDescription]=workspaceTitles[tab] ?? ["Your workspace","Keep your work moving forward."];
    const listing = (tasks: WorkspaceTask[]) => <div className="work-list">{tasks.length ? tasks.map(t => { const status=t.status === "Paid" ? "Completed" : t.status; return <Link className="work-task" href={`/workspace/${t.id}`} key={t.id}><div><small>{t.category} · {t.preview ? "Preview" : "On-chain"}</small><h3>{t.title}</h3><p>{person(t.poster)} · <time>{new Date(t.deadline).toLocaleDateString()}</time></p></div><div><strong className="font-mono">{t.reward} {t.asset}</strong><span className="work-status" data-status={status}>{status}</span></div></Link>; }) : <div className="work-empty"><h3>Room for your next project.</h3><p>Explore tasks or post a brief to get started.</p><Link href="/bounties">Explore marketplace</Link></div>}</div>;
    return <main className="work-shell page-art-surface"><EditorialArtwork variant={tab==="Inbox"?"orbit":"facets"}/>{tab==="Messages"&&!taskId?null:<div className="work-heading"><div><h1>{taskId ? task?.title || "Task unavailable" : pageTitle}</h1><p>{taskId ? "One shared space. Every decision in context." : pageDescription}</p></div><Link className="work-button" href={taskId ? "/workspace" : "/new"}>{taskId ? "Back to workspace" : "Post task"}</Link></div>}

    {tab === "Profile" && !taskId && <WorkspaceIdentity wallet={d.me.wallet} accountEmail={d.auth?.email}/>}
    {taskId ? task ? <>
      <div className="work-metrics"><div><small>Reward</small><strong>{task.reward} {task.asset}</strong></div><div><small>Status</small><strong>{task.status}</strong></div><div><small>{task.status==="Submitted"?"Review by":"Deadline"}</small><strong>{new Date(task.status==="Submitted"&&task.reviewDeadline?task.reviewDeadline:task.deadline).toLocaleDateString()}</strong></div></div>
      <div className="work-columns"><section className="work-panel"><h2>The brief</h2><p className="whitespace-pre-wrap">{task.description}</p><p>Posted by <Link className="text-mint" href={`/builders/${task.poster}`}>{person(task.poster)}</Link>{task.builder && <> · Builder: <Link className="text-mint" href={`/builders/${task.builder}`}>{person(task.builder)}</Link></>}</p><button className="work-button secondary" disabled={mutation.isPending} onClick={() => send({ action: "save" }).catch(() => { })}>{d.saved.includes(task.id) ? "Unsave task" : "Save task"}</button>
        {task.poster !== d.me.id && task.status === "Open" && new Date(task.deadline).getTime()>now && !applied.has(task.id) && <Form action="apply" send={send} label="Send application"><h3>Make your introduction</h3><Field name="text" label="Your approach" type="textarea"/><Field name="url" label="Relevant work (HTTPS link)" required={false}/></Form>}
        {d.entries.filter(e => e.taskId === task.id && e.kind === "application").map(e => <article className="work-entry" key={e.id}><strong>{person(e.author)} · {e.status}</strong><p>{e.text}</p>{e.url && <a href={e.url} target="_blank" rel="noreferrer">View portfolio</a>}{task.poster === d.me.id && e.status === "Pending" && task.status === "Open" && new Date(task.deadline).getTime()>now && <button className="work-button" disabled={mutation.isPending} onClick={() => send({ action: "accept", entryId: e.id }).catch(() => { })}>Select builder</button>}</article>)}
        {task.poster===d.me.id&&task.status==="Open"&&new Date(task.deadline).getTime()>now&&<button className="work-button secondary" disabled={mutation.isPending} onClick={()=>send({action:"cancel"}).catch(()=>{})}>Cancel preview task</button>}
        {task.poster===d.me.id&&["Open","Claimed"].includes(task.status)&&new Date(task.deadline).getTime()<=now&&<button className="work-button secondary" disabled={mutation.isPending} onClick={()=>send({action:"reclaim"}).catch(()=>{})}>Close expired task</button>}
        {(task.poster === d.me.id || task.builder === d.me.id) && <><h2>Conversation & delivery</h2><div className="work-thread">{d.entries.filter(e => e.taskId === task.id && e.kind !== "application").map(e => <article className="work-entry" key={e.id}><small>{e.kind} · {person(e.author)} · <time>{new Date(e.created).toLocaleString()}</time></small><p className="whitespace-pre-wrap">{e.text}</p>{e.url && <a href={e.url} rel="noreferrer" target="_blank">Open attached link</a>}{e.fileId && <p><a href={`/api/workspace/files?id=${encodeURIComponent(e.fileId)}`}>Download attachment</a></p>}</article>)}</div><Form action="message" send={send} label="Send message"><Field name="text" label="Message" type="textarea"/><Field name="url" label="Attachment link (HTTPS or IPFS)" required={false}/></Form>
        {task.builder === d.me.id && ["Claimed", "Submitted"].includes(task.status) && new Date(task.deadline).getTime()>now && <Form action="submission" send={send} label="Submit delivery"><h3>Delivery revision</h3><Field name="text" label="What changed?" type="textarea"/><Field name="url" label="Repository, preview, or IPFS link"/></Form>}
        {task.poster === d.me.id && task.status === "Submitted" && <><Form action="revision" send={send} label="Request revision"><Field name="text" label="Revision feedback" type="textarea"/></Form><button className="work-button" disabled={mutation.isPending} onClick={() => send({ action: "complete" }).catch(() => { })}>Approve preview delivery — no payment</button></>}
        {["Claimed", "Submitted"].includes(task.status) && <details><summary>Need to resolve an issue?</summary><Form action="dispute" send={send} label="Open dispute"><Field name="text" label="Describe the issue" type="textarea"/></Form></details>}
        {task.status === "Disputed" && <><Form action="evidence" send={send} label="Add evidence"><h3>Dispute evidence</h3><p>If no reviewer resolves this preview dispute in 24 hours, the participant who did not open it receives the decision.</p><Field name="text" label="Statement" type="textarea"/><Field name="url" label="Evidence link" required={false}/></Form>{task.disputeRaisedAt&&now>=task.disputeRaisedAt+86400000?<button className="work-button" disabled={mutation.isPending} onClick={()=>send({action:"resolve-timeout"}).catch(()=>{})}>Resolve timed-out dispute</button>:<p className="work-notice">Timeout available {task.disputeRaisedAt?new Date(task.disputeRaisedAt+86400000).toLocaleString():"after 24 hours"}.</p>}</>}
        {task.status==="Resolved"&&task.resolvedFor&&<p className="work-notice">Resolved for {task.resolvedFor===task.poster?"the poster":"the builder"}. This preview moved no funds.</p>}
        {["Paid", "Resolved"].includes(task.status) && task.builder && !d.reviews.some(r => r.taskId === task.id && r.author === d.me.id) && <Form action="review" send={send} label="Publish review"><h3>Review your collaboration</h3><label>Rating<AppSelect name="rating">{[5, 4, 3, 2, 1].map(n => <option key={n}>{n}</option>)}</AppSelect></label><Field name="text" label="Your review" type="textarea"/></Form>}</>}
      </section><aside className="work-panel"><span className="work-eyebrow">PROJECT PLAN</span><h2>Small steps. Clear outcomes.</h2><p>Milestones track progress. Partial on-chain payments are not enabled.</p>{d.milestones.filter(m => m.taskId === task.id).map((m, i) => <article className="work-entry" key={m.id}><small>Milestone {i + 1} · {m.status}</small><h3>{m.title}</h3><p className="font-mono">{m.amount} {task.asset}</p>{m.evidence && <p>{m.evidence}</p>}{task.builder === d.me.id && m.status === "Planned" && <Form action="milestone-submit" send={b => send({ ...b, id: m.id })} label="Submit milestone"><Field name="evidence" label="Delivery evidence"/></Form>}{task.poster === d.me.id && m.status === "Submitted" && <button className="work-button" onClick={() => send({ action: "milestone-approve", id: m.id }).catch(() => { })}>Approve milestone</button>}</article>)}{task.poster === d.me.id && task.status === "Open" && <Form action="milestone" send={send} label="Add milestone"><Field name="title" label="Deliverable"/><Field name="amount" label={`Allocation (${task.asset})`}/></Form>}<h3>Decision history</h3>{d.entries.filter(e => e.taskId === task.id && e.kind === "event").map(e => <p className="work-timeline" key={e.id}>{e.text}<small>{new Date(e.created).toLocaleString()}</small></p>)}</aside></div>
    </> : <p>This task does not exist.</p> : <>
    {!["Inbox","Notifications","Messages"].includes(tab)&&<nav className="work-tabs" aria-label="Workspace">{["Overview", "My tasks", "Saved", "Profile", "Post a task"].map(t => <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)}>{t}</button>)}</nav>}
    {tab === "Messages" && <ChatInbox user={d.me.id} signedIn={Boolean(d.auth?.signedIn)}/> }
    {tab === "Overview" && <><div className="work-metrics"><div><small>Active projects</small><strong><CountUp value={mine.filter(t => ["Claimed", "Submitted"].includes(t.status)).length}/></strong></div><div><small>Applications sent</small><strong><CountUp value={applied.size}/></strong></div><div><small>Completed</small><strong><CountUp value={mine.filter(t => t.status === "Paid").length}/></strong></div></div><section className="work-panel"><h2>Discover your next task</h2><p>Open briefs, ready for your perspective.</p>{listing(d.tasks.filter(t => t.status === "Open"))}</section></>}
    {tab === "My tasks" && <section className="work-panel"><h2>Your project desk</h2><div className="work-tabs">{["All", "Posted", "Applied", "Active", "Completed", "Disputed"].map(f => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}</div>{listing(d.tasks.filter(t => filter === "Applied" ? applied.has(t.id) : filter === "Posted" ? t.poster === d.me.id : mine.includes(t) && (filter === "All" || filter === "Active" && ["Claimed", "Submitted"].includes(t.status) || filter === "Completed" && t.status === "Paid" || filter === "Disputed" && t.status === "Disputed")))}</section>}
    {tab === "Saved" && <div className="work-columns"><section className="work-panel"><h2>Your shortlist</h2>{listing(d.tasks.filter(t => d.saved.includes(t.id)))}</section><aside className="work-panel"><h2>Matching alerts</h2><p>Get an in-app notification when a new workspace task matches.</p><Form action="alert" send={send} label="Create alert"><Field name="category" label="Category" required={false}/><Field name="minimum" label="Minimum reward (ETH)" required={false}/></Form>{d.alerts.map(a => <p key={a.id}>{a.category || "All categories"} · {a.minimum} ETH <button onClick={() => send({ action: "remove-alert", id: a.id }).catch(() => { })}>Remove</button></p>)}</aside></div>}
    {(tab === "Inbox" || tab === "Notifications") && <section className="work-panel">{!d.auth?.signedIn&&<DemoUpdates kind="Notifications"/>}<div className="work-heading"><h2>System inbox</h2><button onClick={() => markRead("Notifications")} disabled={!d.notifications.some(n=>!n.read)}>Mark all read</button></div>{d.notifications.length ? d.notifications.map(n => <article className="work-entry" key={n.id}><small>{n.read ? "Read" : "New"} · {new Date(n.created).toLocaleString()}</small><p>{n.text}</p>{n.taskId && <Link href={`/workspace/${n.taskId}`}>Open task</Link>}</article>) : <div className="work-empty">You are all caught up. Project updates will appear here.</div>}</section>}
    {tab === "Profile" && <div className="work-columns"><ProfileEditor key={d.me.id} profile={d.me} send={send}/><aside className="work-panel"><h2>Reputation earned through work.</h2><p>Reviews unlock after delivery is approved, and each participant can leave one review per task.</p>{d.reviews.filter(r => r.recipient === d.me.id).map(r => <article className="work-entry" key={r.id}><strong>{r.rating}/5 · {person(r.author)}</strong><p>{r.text}</p></article>)}<p className="work-notice">{d.me.wallet ? "Your workspace is linked to your wallet. Verify the same wallet to sign in from another browser." : "This browser uses a private guest session. Keep your cookies or verify a wallet to retain access."}</p></aside></div>}
    {tab === "Post a task" && <section className="work-panel"><h2>A clear brief is a strong start.</h2><Form action="create" send={async (b) => { const result = await send(b); window.location.assign(`/workspace/${result.createdId}`); }} label="Create preview task"><Field name="title" label="Task title"/><Field name="description" label="Scope and acceptance criteria" type="textarea"/><label>Category<AppSelect name="category">{["Development", "Smart contracts", "Design", "Data", "Research", "Security"].map(c => <option key={c}>{c}</option>)}</AppSelect></label><Field name="reward" label="Reward (ETH, preview only)"/><Field name="deadline" label="Delivery deadline" type="datetime-local"/></Form></section>}
    </>}
  </main>;
}
