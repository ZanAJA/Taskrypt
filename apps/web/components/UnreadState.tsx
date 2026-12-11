"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ChatData } from "@/lib/chat-types";
import type { WorkspaceData } from "@/lib/workspace-types";
import { demoThreads } from "@/lib/demo-content";

type Kind="Inbox"|"Notifications";
type Reads=Record<string,string[]>;
const Context=createContext<{counts:Record<Kind,number>;demoRead:(kind:Kind)=>boolean;markRead:(kind:Kind)=>void}>({counts:{Inbox:0,Notifications:0},demoRead:()=>false,markRead:()=>{}});
export function UnreadProvider({children}:{children:ReactNode}){
  const client=useQueryClient();
  const {data}=useQuery<WorkspaceData>({queryKey:["workspace"],queryFn:async()=>{const r=await fetch("/api/workspace",{cache:"no-store"});if(!r.ok)throw new Error("Unable to load updates");return r.json();},staleTime:15000,refetchInterval:30000});
  const chat=useQuery<ChatData>({queryKey:["chat-summary",data?.me.id],enabled:Boolean(data?.auth?.signedIn),queryFn:async()=>{const r=await fetch("/api/chat",{cache:"no-store"});if(!r.ok)throw new Error("Unable to load messages");return r.json();},refetchInterval:30000});
  const [reads,setReads]=useState<Reads>({});
  const [hydrated,setHydrated]=useState(false);
  useEffect(()=>{const frame=requestAnimationFrame(()=>{try{setReads(JSON.parse(localStorage.getItem("taskrypt-read-v1")||"{}"));}catch{/* Storage is optional. */}setHydrated(true);});return()=>cancelAnimationFrame(frame);},[]);
  const user=data?.me.id||"loading";
  const ids=(kind:Kind)=>reads[`${user}:${kind}`]||[];
  const demoRead=(kind:Kind)=>ids(kind).includes("demo");
  const signedIn=Boolean(data?.auth?.signedIn);
  const unreadConversations=signedIn
    ? (chat.data?.threads.filter(thread=>thread.unread>0).length||0)
    : demoThreads.filter(thread=>thread.unread>0).length;
  const resolvedCounts={
    Inbox:signedIn?unreadConversations:(demoRead("Inbox")?0:unreadConversations),
    Notifications:signedIn
      ? (data?.notifications.filter(n=>!n.read&&!ids("Notifications").includes(n.id)).length||0)
      : (demoRead("Notifications")?0:3)
  };
  const counts=hydrated?resolvedCounts:{Inbox:0,Notifications:0};
  function markRead(kind:Kind){
    if(kind==="Inbox"&&data?.auth?.signedIn){void fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"read-all"})}).then(r=>{if(r.ok){void client.invalidateQueries({queryKey:["chat-summary"]});void client.invalidateQueries({queryKey:["chat"]});void client.invalidateQueries({queryKey:["chat-directory"]});void client.invalidateQueries({queryKey:["chat-dock"]});}});return;}
    const items=data?.notifications||[];
    setReads(previous=>{const next={...previous,[`${user}:${kind}`]:[...new Set([...(previous[`${user}:${kind}`]||[]),"demo",...items.map(e=>e.id)])]};try{localStorage.setItem("taskrypt-read-v1",JSON.stringify(next));}catch{/* Keep the in-memory state. */}return next;});
    if(kind==="Notifications"&&data?.auth?.signedIn)void fetch("/api/workspace",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"read"})}).then(r=>{if(r.ok)void client.invalidateQueries({queryKey:["workspace"]});}).catch(()=>{});
  }
  return <Context.Provider value={{counts,demoRead,markRead}}>{children}</Context.Provider>;
}
export const useUnread=()=>useContext(Context);
