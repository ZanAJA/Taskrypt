"use client";
import { ChatPreview } from "./ChatPreview";
import { useUnread } from "./UnreadState";
import { useState } from "react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { useQuery } from "@tanstack/react-query";
import type { WorkspaceData } from "@/lib/workspace-types";
import { AccountControls } from "./AccountControls";
import { ProfileAvatar } from "./ProfileAvatar";
import { DemoUpdates } from "./DemoUpdates";
import { TaskryptIcon } from "./TaskryptIcon";
import { useTheme } from "./ThemeProvider";
import { Moon, Sun } from "lucide-react";

export function HeaderUtilities(){
  const {counts}=useUnread();
  const {theme,toggleTheme}=useTheme();
  const [open,setOpen]=useState<string|null>(null);
  const query=useQuery<WorkspaceData>({queryKey:["workspace"],queryFn:async()=>{const r=await fetch("/api/workspace",{cache:"no-store"});if(!r.ok)throw new Error("Unable to load account");return r.json();},staleTime:15000});
  const signedIn=query.data?.auth?.signedIn;
  const kinds=["Messages","Notifications","Account"] as const;
  return <Popover.Root open={open!==null} onOpenChange={value=>{if(!value)setOpen(null)}}>
    <Popover.Anchor asChild>
      <div className="header-utilities" aria-label="Account, messages, and notifications">
        <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={theme==="light"?"Switch to dark mode":"Switch to light mode"} title={theme==="light"?"Dark mode":"Light mode"}>
          {theme==="light"?<Moon size={18} aria-hidden="true"/>:<Sun size={18} aria-hidden="true"/>}
        </button>
        {kinds.map(kind=>{const count=counts[kind==="Messages"?"Inbox":"Notifications"];return <button key={kind} type="button" aria-haspopup="dialog" aria-expanded={open===kind} onClick={()=>setOpen(current=>current===kind?null:kind)} className={kind==="Account"?"utility-account":"utility-icon"} aria-label={kind==="Account"?`Open account menu for ${signedIn?query.data?.me.name:"Guest"}`:`Open ${kind==="Messages"?"messages":"notifications"}`} title={kind}>{kind==="Account"?<ProfileAvatar src={query.data?.me.avatar}/>:<><TaskryptIcon name={kind==="Messages"?"messages":"notifications"} size={20}/>{count>0&&<b className="unread-count" aria-label={`${count} unread ${kind==="Messages"?"conversations":"notifications"}`}>{count}</b>}</>}</button>;})}
      </div>
    </Popover.Anchor>
    <Popover.Portal>
      {open&&<Popover.Content onPointerDownOutside={event=>{const target=event.detail.originalEvent.target;if(target instanceof Element&&target.closest(".header-utilities"))event.preventDefault()}} className={`utility-popover utility-${open.toLowerCase()}-popover`} align="end" sideOffset={12} collisionPadding={12} aria-label={open}>
        {open==="Account"?<><div className="utility-account-heading"><div className="utility-account-user"><ProfileAvatar src={query.data?.me.avatar}/><span><strong>{signedIn?query.data?.me.name:"Guest"}</strong><small>{signedIn?(query.data?.auth?.email||"Taskrypt member"):"Local account"}</small></span></div></div><Link href="/workspace?tab=Profile" onClick={()=>setOpen(null)}>Edit profile</Link><Link href="/workspace?tab=My%20tasks" onClick={()=>setOpen(null)}>My tasks</Link><AccountControls onNavigate={()=>setOpen(null)}/></>:open==="Messages"?<><ChatPreview onNavigate={()=>setOpen(null)}/><Link className="utility-view-all" href="/messages" onClick={()=>setOpen(null)}>Open messages <TaskryptIcon name="forward" size={15}/></Link></>:<><DemoUpdates kind="Notifications" signedIn={Boolean(signedIn)} notifications={query.data?.notifications} onNavigate={()=>setOpen(null)}/><Link className="utility-view-all" href="/workspace?tab=Inbox" onClick={()=>setOpen(null)}>Open inbox <TaskryptIcon name="forward" size={15}/></Link></>}
      </Popover.Content>}
    </Popover.Portal>
  </Popover.Root>;
}
