"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertDialog } from "radix-ui";
import { chatRequest } from "@/lib/chat-client";
import { CHAT_DOCK_EVENT, type ChatDockEventDetail } from "@/lib/chat-dock";
import type { ChatData, ChatMessage } from "@/lib/chat-types";
import type { WorkspaceData } from "@/lib/workspace-types";
import { demoMessages, demoThreads } from "@/lib/demo-content";
import { ProfileAvatar } from "./ProfileAvatar";
import { useToast } from "./Toast";
import { TaskryptIcon } from "./TaskryptIcon";
import { useChatLive } from "./ChatLiveSync";

type DockMessage = (typeof demoMessages)[string][number] & {
  thread?: string;
  deleted?: boolean;
  pending?: boolean;
};

function clock(value: number) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function dayLabel(value: number) {
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function ChatDock() {
  const client = useQueryClient();
  const { addToast } = useToast();
  const live = useChatLive();
  const [selected, setSelected] = useState("");
  const [minimized, setMinimized] = useState(false);
  const [closing, setClosing] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [acceptedDemos, setAcceptedDemos] = useState<string[]>([]);
  const [pendingMessages, setPendingMessages] = useState<DockMessage[]>([]);
  const [localDemoMessages, setLocalDemoMessages] = useState<Record<string, DockMessage[]>>(() =>
    Object.fromEntries(Object.entries(demoMessages).map(([id, messages]) => [id, [...messages]])),
  );
  const nonce = useRef<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<number | null>(null);

  const workspace = useQuery<WorkspaceData>({
    queryKey: ["workspace"],
    queryFn: async () => {
      const response = await fetch("/api/workspace", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load account");
      return response.json();
    },
    staleTime: 15_000,
  });
  const signedIn = Boolean(workspace.data?.auth?.signedIn);
  const isDemo = selected.startsWith("demo-thread-");

  const query = useQuery<ChatData>({
    queryKey: ["chat-dock", workspace.data?.me.id, selected],
    enabled: Boolean(selected && !isDemo && signedIn),
    queryFn: async () => {
      const response = await fetch(`/api/chat?thread=${encodeURIComponent(selected)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load conversation");
      return data;
    },
    refetchInterval: 30_000,
  });

  const realThread = query.data?.threads.find(thread => thread.id === selected);
  const demoThread = demoThreads.find(thread => thread.id === selected);
  const thread = isDemo ? demoThread : realThread;
  const incomingRequest = isDemo
    ? demoThread?.status === "request" && !acceptedDemos.includes(selected)
    : realThread?.status === "request" && realThread.requestedBy !== workspace.data?.me.id;
  const messages = useMemo(() => {
    if (isDemo) return localDemoMessages[selected] || [];
    const optimistic = pendingMessages.filter(message => message.thread === selected);
    return [...new Map([...older, ...(query.data?.messages || []), ...optimistic].map(message => [message.id, message])).values()]
      .sort((a, b) => a.created - b.created);
  }, [isDemo, localDemoMessages, older, pendingMessages, query.data?.messages, selected]);
  const lastMessageTime = messages.at(-1)?.created;

  function activate(threadId: string, source?: HTMLElement | null) {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
    opener.current = source || opener.current;
    setClosing(false);
    setSelected(threadId);
    setMinimized(false);
    setText("");
    setOlder([]);
    setHasMore(true);
    nonce.current = null;
    requestAnimationFrame(() => panel.current?.focus());
  }

  function close() {
    if (closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      setSelected("");
      setText("");
      setOlder([]);
      setClosing(false);
      nonce.current = null;
      closeTimer.current = null;
      try { window.sessionStorage.removeItem("taskrypt-active-chat"); } catch { /* Optional preference only. */ }
      const target = opener.current;
      opener.current = null;
      if (target?.isConnected) requestAnimationFrame(() => target.focus());
    }, 220);
  }

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<ChatDockEventDetail>).detail;
      if (detail?.threadId) activate(detail.threadId, detail.opener);
    };
    window.addEventListener(CHAT_DOCK_EVENT, onOpen);
    try {
      const saved = window.sessionStorage.getItem("taskrypt-active-chat");
      if (saved) queueMicrotask(() => activate(saved));
    } catch { /* Start closed when browser storage is unavailable. */ }
    return () => window.removeEventListener(CHAT_DOCK_EVENT, onOpen);
  }, []);

  useEffect(() => () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
  }, []);

  useEffect(() => {
    if (!selected || isDemo || !lastMessageTime || document.visibilityState !== "visible") return;
    void chatRequest({ action: "read", thread: selected, through: lastMessageTime })
      .then(() => Promise.all([
        client.invalidateQueries({ queryKey: ["chat-summary"] }),
        client.invalidateQueries({ queryKey: ["unread"] }),
      ]))
      .catch(() => undefined);
  }, [client, isDemo, lastMessageTime, selected]);

  useEffect(() => {
    if (!minimized) bottom.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lastMessageTime, minimized, selected]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message || busy || incomingRequest) return;
    if (isDemo) {
      const id = `demo-local-${crypto.randomUUID()}`;
      setBusy(true);
      setLocalDemoMessages(current => ({
        ...current,
        [selected]: [...(current[selected] || []), {
          id,
          sender: "me",
          text: message,
          created: Date.now(),
          pending: true,
        }],
      }));
      setText("");
      await new Promise(resolve => window.setTimeout(resolve, 700));
      setLocalDemoMessages(current => ({
        ...current,
        [selected]: (current[selected] || []).map(item => item.id === id ? { ...item, pending: false } : item),
      }));
      setBusy(false);
      return;
    }
    setBusy(true);
    nonce.current ??= crypto.randomUUID();
    const optimisticId = `pending-${nonce.current}`;
    setPendingMessages(current => [...current, {
      id: optimisticId,
      thread: selected,
      sender: "me",
      text: message,
      created: Date.now(),
      pending: true,
    }]);
    setText("");
    try {
      await chatRequest({ action: "send", thread: selected, text: message, nonce: nonce.current });
      await Promise.all([
        client.invalidateQueries({ queryKey: ["chat-dock"] }),
        client.invalidateQueries({ queryKey: ["chat-summary"] }),
      ]);
      setPendingMessages(current => current.filter(item => item.id !== optimisticId));
      nonce.current = null;
    } catch (error) {
      setPendingMessages(current => current.filter(item => item.id !== optimisticId));
      setText(message);
      addToast((error as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function decideRequest(action: "accept-request" | "decline-request") {
    if (isDemo) {
      if (action === "accept-request") setAcceptedDemos(current => [...new Set([...current, selected])]);
      else close();
      return;
    }
    try {
      await chatRequest({ action, thread: selected });
      if (action === "decline-request") close();
      await Promise.all([
        client.invalidateQueries({ queryKey: ["chat-dock"] }),
        client.invalidateQueries({ queryKey: ["chat-summary"] }),
      ]);
      addToast(action === "accept-request" ? "Message request accepted." : "Message request declined.", "success");
    } catch (error) {
      addToast((error as Error).message, "error");
    }
  }

  async function loadOlder() {
    const before = older[0]?.created || query.data?.messages[0]?.created;
    if (!before || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const response = await fetch(`/api/chat?thread=${encodeURIComponent(selected)}&before=${before}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load older messages");
      setOlder(current => [...data.messages, ...current]);
      setHasMore(data.hasMore);
    } catch (error) {
      addToast((error as Error).message, "error");
    } finally {
      setLoadingOlder(false);
    }
  }

  async function removeMessage(id: string) {
    try {
      await chatRequest({ action: "delete", thread: selected, message: id });
      setOlder(current => current.map(message => message.id === id ? { ...message, text: "", deleted: true } : message));
      await client.invalidateQueries({ queryKey: ["chat-dock"] });
    } catch (error) {
      addToast((error as Error).message, "error");
    }
  }

  if (!selected) return null;

  const title = thread?.person.name || "Conversation";
  const subtitle = incomingRequest
    ? "Message request"
    : isDemo
      ? demoThread?.person.role || "Taskrypt member"
      : live ? "Live" : "Reconnecting…";

  return <section
    ref={panel}
    className={`chat-dock ${minimized ? "is-minimized" : ""} ${closing ? "is-closing" : ""}`}
    role="dialog"
    aria-modal="false"
    aria-label={`Chat with ${title}`}
    tabIndex={-1}
    onKeyDown={event => { if (event.key === "Escape") close(); }}
  >
    <div className="chat-dock-glow" aria-hidden="true"/>
    <header className="chat-dock-header">
      <div className="chat-dock-identity">
        <span className="chat-dock-avatar"><ProfileAvatar src={thread?.person.avatar} alt=""/><i aria-hidden="true"/></span>
        <span><strong>{title}</strong><small>{subtitle}</small></span>
      </div>
      <div className="chat-dock-controls">
        <Link href={`/messages?conversation=${encodeURIComponent(selected)}`} aria-label="Open message center" title="Open message center"><TaskryptIcon name="messages" size={17}/></Link>
        <button type="button" onClick={() => setMinimized(value => !value)} aria-label={minimized ? "Maximize chat" : "Minimize chat"} title={minimized ? "Maximize" : "Minimize"}><TaskryptIcon name={minimized?"maximize":"minimize"} size={18}/></button>
        <button type="button" onClick={close} aria-label="Close chat" title="Close chat"><TaskryptIcon name="close" size={18}/></button>
      </div>
    </header>

    <div className="chat-dock-body" aria-hidden={minimized || undefined} inert={minimized || undefined}>
      {query.isLoading && !isDemo ? <div className="chat-dock-state"><TaskryptIcon className="chat-dock-spinner" name="spinner" size={25}/><p>Opening conversation…</p></div>
        : query.isError && !isDemo ? <div className="chat-dock-state" role="alert"><p>We couldn’t open this conversation.</p><button type="button" onClick={() => query.refetch()}>Try again</button></div>
        : !thread ? <div className="chat-dock-state" role="alert"><p>This conversation is no longer available.</p><button type="button" onClick={close}>Close</button></div>
        : <>
          {incomingRequest && <div className="chat-dock-request">
            <TaskryptIcon name="shield" size={20}/>
            <div><strong>New message request</strong><p>Accept to reply, or decline to close it.</p></div>
            <div><button type="button" onClick={() => decideRequest("decline-request")}>Decline</button><button type="button" onClick={() => decideRequest("accept-request")}><TaskryptIcon name="check" size={14}/>Accept</button></div>
          </div>}
          <div className="chat-dock-history" aria-label="Message history" aria-live="polite">
            {!isDemo && hasMore && query.data?.hasMore ? <button className="chat-dock-load" type="button" onClick={loadOlder} disabled={loadingOlder}>{loadingOlder ? "Loading…" : "Load earlier messages"}</button> : null}
            <div className="chat-dock-day"><span>{messages[0] ? dayLabel(messages[0].created) : "Today"}</span></div>
            {messages.length ? messages.map((message,index) => {
              const sent = isDemo ? message.sender === "me" : message.sender === workspace.data?.me.id;
              const realMessage = message as ChatMessage;
              const pending = "pending" in message && Boolean(message.pending);
              const nextMessage=messages[index+1];
              const showTime=pending||!nextMessage||Math.floor(nextMessage.created/60000)!==Math.floor(message.created/60000);
              const canDelete=sent&&!isDemo&&!realMessage.deleted;
              return <article key={message.id} className={`chat-dock-message ${sent ? "sent" : "received"} ${pending ? "is-pending" : ""} ${showTime ? "" : "continues-minute"}`}>
                {!sent && <ProfileAvatar src={thread.person.avatar} alt=""/>}
                <div className="chat-dock-bubble-wrap">
                  <p>{realMessage.deleted ? <em>Message deleted</em> : message.text}</p>
                  {showTime||canDelete?<span>{showTime?<><time dateTime={new Date(message.created).toISOString()}>{clock(message.created)}</time>{sent && <small>{pending ? "Sending…" : isDemo ? "Sent" : message.created <= (realThread?.read[realThread.person.id] || 0) ? "Read" : "Sent"}</small>}</>:null}
                    {canDelete ? <AlertDialog.Root><AlertDialog.Trigger className="chat-dock-delete">Delete</AlertDialog.Trigger><AlertDialog.Portal><AlertDialog.Overlay className="chat-confirm-overlay"/><AlertDialog.Content className="chat-confirm"><AlertDialog.Title>Delete this message?</AlertDialog.Title><AlertDialog.Description>The text will be removed for both participants. A deleted-message marker will remain.</AlertDialog.Description><div><AlertDialog.Cancel>Keep message</AlertDialog.Cancel><AlertDialog.Action onClick={() => removeMessage(message.id)}>Delete message</AlertDialog.Action></div></AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root> : null}
                  </span>:null}
                </div>
              </article>;
            }) : <div className="chat-dock-empty"><p>No messages yet.</p><small>Say hello to start the conversation.</small></div>}
            <div ref={bottom}/>
          </div>
          {incomingRequest ? <div className="chat-dock-locked"><TaskryptIcon name="shield" size={16}/>Accept this request to reply.</div> : <form className="chat-dock-composer" onSubmit={send}>
            <label htmlFor="chat-dock-input" className="sr-only">Message {title}</label>
            <textarea id="chat-dock-input" value={text} onChange={event => { setText(event.target.value); nonce.current = null; }} onKeyDown={handleComposerKeyDown} disabled={busy} maxLength={4000} placeholder="Write a message…" rows={1}/>
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send message"><TaskryptIcon name="send" size={18}/></button>
            <small>{isDemo ? "Enter to send" : text.length > 3600 ? `${4000 - text.length} characters left` : "Enter to send · Shift + Enter for a new line"}</small>
          </form>}
        </>}
    </div>
  </section>;
}
