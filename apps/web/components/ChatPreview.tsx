"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ChatData } from "@/lib/chat-types";
import type { WorkspaceData } from "@/lib/workspace-types";
import { demoThreads } from "@/lib/demo-content";
import { openChatDock } from "@/lib/chat-dock";
import { ProfileAvatar } from "./ProfileAvatar";
import { useUnread } from "./UnreadState";
import { TaskryptIcon } from "./TaskryptIcon";
export function ChatPreview({onNavigate}:{onNavigate:()=>void}){
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState<"All"|"Unread"|"Requests">("All");
  const [showOptions,setShowOptions]=useState(false);
  const {data:workspace}=useQuery<WorkspaceData>({queryKey:["workspace"],queryFn:async()=>{const r=await fetch("/api/workspace",{cache:"no-store"});if(!r.ok)throw new Error("Unable to load account");return r.json();},staleTime:15000});
  const {counts,markRead}=useUnread();
  const {data,isError}=useQuery<ChatData>({queryKey:["chat-summary",workspace?.me.id],enabled:Boolean(workspace?.auth?.signedIn),queryFn:async()=>{const r=await fetch("/api/chat",{cache:"no-store"});if(!r.ok)throw new Error("Unable to load inbox");return r.json();},refetchInterval:30000});
  const threads=useMemo(()=> {
    const term=search.trim().toLowerCase();
    const source=workspace?.auth?.signedIn?(data?.threads||[]):demoThreads;
    return source.filter(thread => {
      if(filter==="Unread" && thread.unread===0) return false;
      if(filter==="Requests" && thread.status!=="request") return false;
      if(!term) return true;
      return `${thread.person.name} ${thread.preview}`.toLowerCase().includes(term);
    });
  },[data?.threads,filter,search,workspace?.auth?.signedIn]);
  return <div className="messenger-preview">
    <div className="messenger-head">
      <strong>Messages</strong>
      <div aria-label="Message actions">
        <button type="button" aria-label="More message options" aria-expanded={showOptions} onClick={()=>setShowOptions(value=>!value)}><TaskryptIcon name="more" size={18}/></button>
        <Link href="/messages" onClick={onNavigate} aria-label="Compose message"><TaskryptIcon name="compose" size={17}/></Link>
      </div>
    </div>
    {showOptions&&<div className="messenger-options"><button type="button" onClick={()=>{markRead("Inbox");setShowOptions(false);}}>Mark all read</button><Link href="/messages" onClick={onNavigate}>Open full inbox</Link></div>}
    <label className="messenger-search"><TaskryptIcon name="search" size={16}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search messages" aria-label="Search messages"/></label>
    <div className="messenger-tabs" role="tablist" aria-label="Message filters">{(["All","Unread","Requests"] as const).map(item=><button key={item} type="button" role="tab" aria-selected={filter===item} onClick={()=>setFilter(item)}>{item}</button>)}</div>
    {!workspace?.auth?.signedIn&&<p className="demo-explanation"><Link href="/sign-in" onClick={onNavigate}>Sign in</Link> to send and receive private messages.</p>}
    {workspace?.auth?.signedIn&&isError?<p className="demo-explanation">Unable to load messages. Open Messages to retry.</p>:<>
      <div className="messenger-list">{threads.length?threads.slice(0,6).map(t=><button className="chat-preview-row messenger-row" key={t.id} type="button" onClick={()=>{openChatDock(t.id);onNavigate();}}><ProfileAvatar src={t.person.avatar}/><span className="messenger-row-content"><span className="messenger-row-title"><strong>{t.person.name}{t.status==="request"&&<em>Request</em>}</strong><time suppressHydrationWarning>{new Date(t.updated).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"})}</time></span><span className="messenger-row-message"><small>{t.preview}</small>{t.unread>0&&<b aria-label={`${t.unread} unread messages`}>{t.unread}</b>}</span></span></button>):<p className="demo-explanation">{filter==="Unread"?"No unread conversations.":filter==="Requests"?"No message requests.":"No conversations match this view."}</p>}</div>
      {workspace?.auth?.signedIn&&<button className="messenger-read" type="button" disabled={!counts.Inbox} onClick={()=>markRead("Inbox")}>Mark all read</button>}
    </>}
  </div>;
}
