import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mockBounties } from "@/lib/mockBounties";
import { hasContractAddress } from "@/lib/contract";
import { formatEther } from "viem";
import { publicProfile } from "../profile";
import type { Profile, WorkspaceTask, Entry, Milestone, Review, Notification, Alert } from "../workspace-types";
type Statement = {
    run(...args: unknown[]): unknown;
    get(...args: unknown[]): Record<string, unknown> | undefined;
    all(...args: unknown[]): Record<string, unknown>[];
};
type Database = {
    exec(sql: string): void;
    prepare(sql: string): Statement;
};
let database: Database | undefined;
export const dataDirectory = process.env.TASKRYPT_DATA_DIR
    ? path.resolve(/* turbopackIgnore: true */ process.env.TASKRYPT_DATA_DIR)
    : path.join(process.cwd(), ".taskrypt-data");
export function db() {
    if (database)
        return database;
    mkdirSync(dataDirectory, { recursive: true });
    database = new DatabaseSync(path.join(dataDirectory, "workspace.sqlite"));
    database.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS records (bucket TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(bucket,id));");
    const now=Date.now();
    const expiry=database.prepare("DELETE FROM records WHERE bucket=? AND CAST(json_extract(data,'$.expires') AS INTEGER) < ?");
    expiry.run("sessions",now);expiry.run("challenges",now);
    database.prepare("DELETE FROM records WHERE bucket='limits' AND CAST(json_extract(data,'$.until') AS INTEGER) < ?").run(now-60000);
    database.exec("PRAGMA optimize;");
    // Seed preview marketplace rows only when no live board is configured.
    const previewSeed = process.env.TASKRYPT_PREVIEW_SEED !== "0" && !hasContractAddress;
    if (previewSeed && !get<WorkspaceTask>("tasks", "4")) {
        for (const task of mockBounties) {
            const meta = JSON.parse(decodeURIComponent(task.metadataURI.split(",").slice(1).join(",")));
            const poster = task.poster.toLowerCase();
            put("profiles", poster, { id: poster, name: "Example studio", bio: "Sample marketplace profile", skills: ["Product"], portfolio: "", joined: Date.now(), wallet: poster });
            put("tasks", String(task.id), { id: String(task.id), title: meta.title, description: meta.description, category: meta.category, reward: formatEther(task.amount), asset: "ETH", deadline: new Date(Number(task.submissionDeadline) * 1000).toISOString(), poster, builder: task.hunter === "0x0000000000000000000000000000000000000000" ? undefined : task.hunter.toLowerCase(), status: task.statusLabel, created: Date.now(), preview: true } satisfies WorkspaceTask);
        }
    }
    return database;
}

/** Cheap SSE poll token — bumped on every chat write instead of rescanning tables. */
export function chatRevision() {
    return get<{ n: number }>("meta", "chat-revision")?.n ?? 0;
}

export function bumpChatRevision() {
    put("meta", "chat-revision", { n: chatRevision() + 1 });
}
export function get<T>(bucket: string, id: string): T | undefined {
    const row = db().prepare("SELECT data FROM records WHERE bucket=? AND id=?").get(bucket, id);
    return row ? JSON.parse(row.data as string) as T : undefined;
}
export function all<T>(bucket: string): T[] { return db().prepare("SELECT data FROM records WHERE bucket=?").all(bucket).map(row => JSON.parse(row.data as string) as T); }
export function put(bucket: string, id: string, data: unknown) { db().prepare("INSERT INTO records(bucket,id,data) VALUES(?,?,?) ON CONFLICT(bucket,id) DO UPDATE SET data=excluded.data").run(bucket, id, JSON.stringify(data)); }
export function remove(bucket: string, id: string) { db().prepare("DELETE FROM records WHERE bucket=? AND id=?").run(bucket, id); }
export function atomic<T>(run: () => T): T { db().exec("BEGIN IMMEDIATE"); try {
    const result = run();
    db().exec("COMMIT");
    return result;
}
catch (error) {
    db().exec("ROLLBACK");
    throw error;
} }
export function notify(owner: string, text: string, taskId?: string) { const id = randomUUID(); put("notifications", id, { id, owner, text, taskId, created: Date.now(), read: false } satisfies Notification); }
export function event(task: WorkspaceTask, author: string, text: string) {
    const id = randomUUID();
    put("entries", id, { id, taskId: task.id, author, text, kind: "event", created: Date.now() } satisfies Entry);
    for (const person of new Set([task.poster, task.builder].filter(Boolean)))
        if (person !== author)
            notify(person!, text, task.id);
}
export function snapshot(me: Profile) {
    const account=get<{email:string}>("account-users",me.id);
    const auth={signedIn:Boolean(account||me.wallet),method:account?"password" as const:me.wallet?"wallet" as const:"guest" as const,...(account?{email:account.email}:{})};
    const tasks = all<WorkspaceTask>("tasks").sort((a, b) => b.created - a.created);
    const privateTasks = new Set(tasks.filter(t => t.poster === me.id || t.builder === me.id).map(t => t.id));
    for (const task of tasks) {
        const remaining = new Date(task.deadline).getTime() - Date.now();
        const id = `deadline:${me.id}:${task.id}`;
        if (privateTasks.has(task.id) && ["Open", "Claimed", "Submitted"].includes(task.status) && remaining > 0 && remaining < 86400000 && !get("notifications", id))
            put("notifications", id, { id, owner: me.id, taskId: task.id, text: `Deadline within 24 hours: ${task.title}`, created: Date.now(), read: false } satisfies Notification);
    }
    return { me, auth, profiles: all<Profile>("profiles").map(publicProfile), tasks,
        entries: all<Entry>("entries").filter(e => e.author === me.id || privateTasks.has(e.taskId)).sort((a, b) => a.created - b.created),
        milestones: all<Milestone>("milestones").filter(m => privateTasks.has(m.taskId)), reviews: all<Review>("reviews"),
        saved: all<{
            owner: string;
            taskId: string;
        }>("saved").filter(s => s.owner === me.id).map(s => s.taskId),
        alerts: all<Alert>("alerts").filter(a => a.owner === me.id), notifications: all<Notification>("notifications").filter(n => n.owner === me.id).sort((a, b) => b.created - a.created) };
}
