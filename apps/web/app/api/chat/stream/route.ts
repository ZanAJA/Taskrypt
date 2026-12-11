import { all, chatRevision, get } from "@/lib/server/workspace-db";
import { digest, session } from "@/lib/server/workspace-session";
import { limitWorkspaceActions } from "@/lib/server/workspace-limits";
import type { ChatMessage, ChatThread } from "@/lib/chat-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function detailVersion(user: string) {
  const threads = all<ChatThread>("chat-threads")
    .filter((thread) => thread.members.includes(user))
    .sort((a, b) => a.id.localeCompare(b.id));
  const allowed = new Set(threads.map((thread) => thread.id));
  const messages = all<ChatMessage>("chat-messages")
    .filter((message) => allowed.has(message.thread))
    .sort((a, b) => a.id.localeCompare(b.id));
  return digest(
    JSON.stringify({
      threads: threads.map((thread) => [
        thread.id,
        thread.updated,
        thread.status,
        thread.requestedBy,
        Object.entries(thread.read).sort(),
      ]),
      messages: messages.map((message) => [message.id, message.created, Boolean(message.deleted)]),
    }),
  );
}

export async function GET(request: Request) {
  const { me, key } = await session();
  if (!get("account-users", me.id) && !me.wallet) {
    return Response.json({ error: "Sign in to use live messaging." }, { status: 401 });
  }

  try {
    limitWorkspaceActions(key, "chat-stream-open", 8);
  } catch {
    return Response.json({ error: "Too many live connections. Please wait a minute and try again." }, { status: 429 });
  }

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let stopped = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let revision = chatRevision();
      let version = detailVersion(me.id);
      const send = (event: string, data: string) => {
        if (stopped) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${data}\n\n`));
        } catch {
          stop();
        }
      };
      const stop = () => {
        if (stopped) return;
        stopped = true;
        if (timer) clearInterval(timer);
        if (heartbeat) clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          /* Browser may already have closed the channel. */
        }
      };
      send("ready", JSON.stringify({ live: true }));
      // Poll a single revision counter; only rescans tables when it changes.
      timer = setInterval(() => {
        const nextRevision = chatRevision();
        if (nextRevision === revision) return;
        revision = nextRevision;
        const next = detailVersion(me.id);
        if (next === version) return;
        version = next;
        send("chat", JSON.stringify({ version }));
      }, 1200);
      heartbeat = setInterval(() => send("heartbeat", String(Date.now())), 15_000);
      request.signal.addEventListener("abort", stop, { once: true });
    },
    cancel() {
      stopped = true;
      if (timer) clearInterval(timer);
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
