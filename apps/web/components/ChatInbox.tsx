"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { chatRequest } from "@/lib/chat-client";
import { openChatDock } from "@/lib/chat-dock";
import type { ChatData } from "@/lib/chat-types";
import { demoThreads } from "@/lib/demo-content";
import { ProfileAvatar } from "./ProfileAvatar";
import { useToast } from "./Toast";
import { TaskryptIcon } from "./TaskryptIcon";

type Filter = "All" | "Unread" | "Requests";

function relativeTime(value: number) {
  const minutes = Math.max(1, Math.round((Date.now() - value) / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function ChatInbox(props: { user: string; signedIn: boolean }) {
  const params = useSearchParams();
  const initial = params.get("conversation") || "";
  return <ChatInboxView key={`${props.user}:${initial}`} {...props} initial={initial}/>;
}

function ChatInboxView({ user, signedIn, initial }: { user: string; signedIn: boolean; initial: string }) {
  const client = useQueryClient();
  const { addToast } = useToast();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [opening, setOpening] = useState(initial);

  const query = useQuery<ChatData>({
    queryKey: ["chat-directory", user, search],
    enabled: signedIn,
    queryFn: async () => {
      const response = await fetch(`/api/chat?search=${encodeURIComponent(search)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load messages");
      return data;
    },
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (!initial || (!signedIn && !initial.startsWith("demo-thread-"))) return;
    openChatDock(initial);
  }, [initial, signedIn]);

  const threads = useMemo(() => {
    const source = signedIn ? query.data?.threads || [] : demoThreads;
    return source.filter(thread => {
    if (filter === "Unread" && thread.unread === 0) return false;
    if (filter === "Requests" && thread.status !== "request") return false;
    const term = search.trim().toLowerCase();
    return !term || `${thread.person.name} ${thread.preview}`.toLowerCase().includes(term);
    });
  }, [filter, query.data?.threads, search, signedIn]);

  function openThread(id: string) {
    setOpening(id);
    openChatDock(id);
  }

  async function startConversation(recipient: string) {
    try {
      const data = await chatRequest({ action: "start", recipient });
      setSearch("");
      setOpening(data.thread);
      openChatDock(data.thread);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["chat-directory"] }),
        client.invalidateQueries({ queryKey: ["chat-summary"] }),
      ]);
    } catch (error) {
      addToast((error as Error).message, "error");
    }
  }

  return <section className="chat-hub" aria-labelledby="chat-hub-title">
    <div className="chat-hub-hero">
      <div>
        <h2 id="chat-hub-title">Messages</h2>
        <p>Choose a conversation and it will open in a focused popup. Opening another person replaces the current chat.</p>
      </div>
    </div>

    <div className="chat-hub-toolbar">
      <label className="chat-hub-search"><TaskryptIcon name="search" size={18}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder={signedIn ? "Search conversations or members" : "Search conversations"} aria-label="Search messages" maxLength={80}/></label>
      <div className="chat-hub-filters" role="tablist" aria-label="Message filters">{(["All", "Unread", "Requests"] as const).map(item => <button key={item} type="button" role="tab" aria-selected={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
    </div>

    {!signedIn && <div className="chat-hub-demo"><span>Sample inbox</span><p>Open any conversation and try the popup. Your replies stay on this device.</p><Link href="/sign-in">Sign in for private messages <TaskryptIcon name="forward" size={15}/></Link></div>}

    {signedIn && search.trim().length >= 2 && (query.data?.people.length || 0) > 0 ? <div className="chat-hub-people" aria-label="Start a new conversation">
      <div className="chat-hub-section-title"><span>Start a conversation</span><small>{query.data?.people.length} {query.data?.people.length === 1 ? "member" : "members"}</small></div>
      <div>{query.data?.people.map(person => <button key={person.id} type="button" onClick={() => startConversation(person.id)}><ProfileAvatar src={person.avatar} alt=""/><span><strong>{person.name}</strong><small>Taskrypt member</small></span><TaskryptIcon name="messages" size={18}/></button>)}</div>
    </div> : null}

    <div className="chat-hub-section-title"><span>{filter === "All" ? "Recent conversations" : filter}</span><small>{threads.length} {threads.length === 1 ? "conversation" : "conversations"}</small></div>
    {query.isLoading && signedIn ? <div className="chat-hub-grid" aria-label="Loading conversations">{[0, 1, 2].map(item => <div className="chat-hub-skeleton" key={item}/>)}</div>
      : query.isError && signedIn ? <div className="chat-hub-empty" role="alert"><TaskryptIcon name="messages" size={25}/><h3>Messages are taking a moment.</h3><p>Try loading the conversation list again.</p><button type="button" onClick={() => query.refetch()}>Try again</button></div>
      : threads.length ? <div className="chat-hub-grid">{threads.map(thread => <button className="chat-hub-card" key={thread.id} type="button" onClick={() => openThread(thread.id)} aria-pressed={opening === thread.id}>
          <span className="chat-hub-card-top"><span className="chat-hub-person"><span className="chat-hub-avatar"><ProfileAvatar src={thread.person.avatar} alt=""/><i aria-hidden="true"/></span><span><strong>{thread.person.name}</strong><small>{"role" in thread.person ? thread.person.role : "Private conversation"}</small></span></span><time suppressHydrationWarning>{relativeTime(thread.updated)}</time></span>
          <span className="chat-hub-preview">{thread.preview}</span>
          <span className="chat-hub-card-foot"><span>{thread.status === "request" ? <><TaskryptIcon name="shield" size={14}/>Message request</> : <><TaskryptIcon name="messages" size={14}/>Open conversation</>}</span>{thread.unread > 0 ? <b>{thread.unread} new</b> : <small>Up to date</small>}</span>
        </button>)}</div>
      : <div className="chat-hub-empty"><TaskryptIcon name="messages" size={25}/><h3>{filter === "Unread" ? "You’re all caught up." : filter === "Requests" ? "No pending requests." : "No conversations found."}</h3><p>{search ? "Try a different name or keyword." : "New conversations will appear here."}</p></div>}
  </section>;
}
