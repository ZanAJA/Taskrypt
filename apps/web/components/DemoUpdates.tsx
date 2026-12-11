"use client";
import { useUnread } from "./UnreadState";
import { ProfileAvatar } from "./ProfileAvatar";
import Link from "next/link";
import { demoNotifications, demoThreads } from "@/lib/demo-content";
import type { Notification } from "@/lib/workspace-types";

const notificationTitles:Record<NonNullable<Notification["kind"]>,string>={
  application:"New application",
  delivery:"Delivery ready",
  deadline:"Deadline update",
  message:"New message",
  system:"Task update"
};

function timeAgo(created:number){
  const elapsed=Math.max(0,Date.now()-created);
  const minutes=Math.floor(elapsed/60000);
  if(minutes<1)return "Just now";
  if(minutes<60)return `${minutes}m ago`;
  const hours=Math.floor(minutes/60);
  if(hours<24)return `${hours}h ago`;
  const days=Math.floor(hours/24);
  return `${days}d ago`;
}

export function DemoUpdates({kind,signedIn=false,notifications=[],onNavigate}:{kind:"Inbox"|"Notifications";signedIn?:boolean;notifications?:Notification[];onNavigate?:()=>void}) {
  const {demoRead,markRead}=useUnread();
  if(signedIn&&kind==="Notifications"){
    const items=notifications.slice(0,5);
    const unread=items.some(item=>!item.read);
    return <div className="demo-updates"><div className="demo-updates-heading"><span>Latest notifications</span><button onClick={()=>markRead(kind)} disabled={!unread}>{unread?"Mark all read":"All read"}</button></div>{items.length?items.map(item=>{const title=notificationTitles[item.kind||"system"];return <Link className={`demo-update ${item.read?"is-read":""}`} href={item.taskId?`/workspace/${item.taskId}`:"/workspace?tab=Inbox"} onClick={onNavigate} aria-label={`Open notification: ${title}`} key={item.id}><span className="demo-update-dot"/><div><strong>{title}</strong><p>{item.text}</p><time suppressHydrationWarning>{timeAgo(item.created)}</time></div></Link>}):<div className="updates-empty"><strong>You are all caught up.</strong><p>Project updates will appear here when they need your attention.</p></div>}</div>;
  }
  const read=demoRead(kind);
  const items=kind==="Inbox"?demoThreads.map(thread=>({id:thread.id,title:`${thread.person.name} · ${thread.person.role}`,text:thread.preview,time:new Date(thread.updated).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}),avatar:thread.person.avatar,href:`/messages?conversation=${thread.id}`})):demoNotifications.map(item=>({...item,href:`/workspace/${item.taskId}`}));
  return <div className="demo-updates"><div className="demo-updates-heading"><span>{kind==="Notifications"?"Preview notifications":"Preview conversations"}</span><button onClick={()=>markRead(kind)} disabled={read}>{read?"All read":"Mark all read"}</button></div><p className="demo-explanation">Sample activity — explore it freely. Your account activity will appear here after you sign in.</p>{items.map(item=><Link className={`demo-update ${read?"is-read":""}`} href={item.href} onClick={onNavigate} aria-label={`Open ${kind==="Notifications"?"notification":"conversation"}: ${item.title}`} key={item.id}>{"avatar" in item?<ProfileAvatar src={item.avatar}/>:<span className="demo-update-dot"/>}<div><strong>{item.title}</strong><p>{item.text}</p><small>{read?"Read · ":""}{item.time}</small></div></Link>)}</div>;
}
