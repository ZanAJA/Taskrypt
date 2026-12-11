"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { WorkspaceData } from "@/lib/workspace-types";

const ChatLiveContext=createContext(false);

export function ChatLiveProvider({children}:{children:ReactNode}) {
  const client=useQueryClient();
  const [live,setLive]=useState(false);
  const {data}=useQuery<WorkspaceData>({
    queryKey:["workspace"],
    queryFn:async()=>{
      const response=await fetch("/api/workspace",{cache:"no-store"});
      if(!response.ok)throw new Error("Unable to load account");
      return response.json();
    },
    staleTime:15_000,
  });
  const user=data?.me.id;
  const signedIn=Boolean(data?.auth?.signedIn);

  useEffect(()=>{
    if(!signedIn||!user)return;
    const source=new EventSource("/api/chat/stream");
    const connected=()=>setLive(true);
    const disconnected=()=>setLive(false);
    const refresh=()=>{
      void Promise.all([
        client.invalidateQueries({queryKey:["chat-summary"]}),
        client.invalidateQueries({queryKey:["chat-directory"]}),
        client.invalidateQueries({queryKey:["chat-dock"]}),
      ]);
    };
    source.addEventListener("ready",connected);
    source.addEventListener("chat",refresh);
    source.addEventListener("error",disconnected);
    return()=>{
      source.removeEventListener("ready",connected);
      source.removeEventListener("chat",refresh);
      source.removeEventListener("error",disconnected);
      source.close();
      setLive(false);
    };
  },[client,signedIn,user]);

  return <ChatLiveContext.Provider value={live}>{children}</ChatLiveContext.Provider>;
}

export const useChatLive=()=>useContext(ChatLiveContext);
