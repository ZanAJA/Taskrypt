"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { WorkspaceData } from "@/lib/workspace-types";
import { ProfileAvatar } from "./ProfileAvatar";
import { useToast } from "./Toast";

export function AccountControls({onNavigate}:{onNavigate?:()=>void}) {
  const client=useQueryClient(),router=useRouter(),{addToast}=useToast();
  const [busy,setBusy]=useState(false);
  const query=useQuery<WorkspaceData>({queryKey:["workspace"],queryFn:async()=>{const response=await fetch("/api/workspace",{cache:"no-store"});if(!response.ok)throw new Error("Unable to read account.");return response.json();},staleTime:15000});
  async function logout(){
    if(busy)return;setBusy(true);
    try {
      const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"logout"})});
      if(!response.ok)throw new Error("Could not log out. Try again.");
      await client.cancelQueries({queryKey:["workspace"]});
      client.setQueryData(["workspace"],null);
      onNavigate?.();router.replace("/");router.refresh();
      await client.invalidateQueries({queryKey:["workspace"]});
      addToast("You’re logged out.","success");
    }catch(error){addToast(error instanceof Error?error.message:"Could not log out.","error");}
    finally{setBusy(false);}
  }
  if(query.isPending)return <div className="account-controls account-loading" aria-label="Loading account"/>;
  if(!query.data?.auth?.signedIn)return <div className="account-controls account-guest"><Link href="/sign-in" onClick={onNavigate}>Sign in</Link><Link href="/sign-up" onClick={onNavigate}>Sign up</Link></div>;
  return <div className="account-controls"><Link className="account-profile" href="/workspace?tab=Profile" onClick={onNavigate}><ProfileAvatar src={query.data.me.avatar}/><span>{query.data.me.name}</span></Link><button type="button" onClick={logout} disabled={busy}>{busy?"Logging out…":"Log out"}</button></div>;
}
