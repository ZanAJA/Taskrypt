import { all, atomic, bumpChatRevision, get, put, remove } from "@/lib/server/workspace-db";
import { checkOrigin, session, digest } from "@/lib/server/workspace-session";
import { readBoundedBody } from "@/lib/server/request-body";
import { limitWorkspaceActions } from "@/lib/server/workspace-limits";
import type { Profile } from "@/lib/workspace-types";
import type { ChatMessage, ChatThread } from "@/lib/chat-types";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
function person(id:string){const p=get<Profile>("profiles",id);return {id,name:p?.name||"Member",avatar:p?.avatar};}
function member(thread:string,user:string){const t=get<ChatThread>("chat-threads",thread);if(!t||!t.members.includes(user))throw new Error("Conversation unavailable.");return t;}
async function identity(){const s=await session();if(!get("account-users",s.me.id)&&!s.me.wallet)throw new Error("Sign in to use private messaging.");return s;}
export async function GET(request:Request){try{
  const {me}=await identity();const url=new URL(request.url),selected=url.searchParams.get("thread"),search=(url.searchParams.get("search")||"").trim().slice(0,80);
  if(selected)member(selected,me.id);
  const threads=all<ChatThread>("chat-threads").filter(t=>t.members.includes(me.id));
  const allowed=new Set(threads.map(t=>t.id));
  const messages=all<ChatMessage>("chat-messages").filter(m=>allowed.has(m.thread));
  const result=threads.map(t=>{const ms=messages.filter(m=>m.thread===t.id).sort((a,b)=>a.created-b.created);return {...t,status:t.status||"active",person:person(t.members.find(id=>id!==me.id)!),unread:ms.filter(m=>m.sender!==me.id&&!m.deleted&&m.created>(t.read[me.id]||0)).length,preview:ms.at(-1)?.deleted?"Message deleted":ms.at(-1)?.text.slice(0,100)||"Start the conversation"};}).sort((a,b)=>b.updated-a.updated);
  const before=Number(url.searchParams.get("before"))||Infinity;
  const history=messages.filter(m=>m.thread===selected&&m.created<before).sort((a,b)=>a.created-b.created);
  const people=search.length>=2?all<Profile>("profiles").filter(p=>p.id!==me.id&&!p.id.startsWith("guest-")&&(get("account-users",p.id)||p.wallet)&&(p.name.toLowerCase().includes(search.toLowerCase())||p.id===search)).slice(0,20).map(p=>person(p.id)):[];
  return reply({me:me.id,threads:result,messages:history.slice(-50),hasMore:history.length>50,unread:result.reduce((sum,t)=>sum+t.unread,0),people});
}catch(error){const message=error instanceof Error?error.message:"Unable to load chat";return reply({error:message},message.startsWith("Sign in")?401:404);}}
export async function POST(request:Request){try{
  checkOrigin(request);const {me,key}=await identity();limitWorkspaceActions(key,"chat",90);
  const b=JSON.parse(new TextDecoder().decode(await readBoundedBody(request,20000)));
  const result=atomic(()=>{
    if(b.action==="start"){
      if(typeof b.recipient!=="string"||b.recipient===me.id)throw new Error("Choose another member.");
      const p=get<Profile>("profiles",b.recipient);if(!p||(!get("account-users",p.id)&&!p.wallet))throw new Error("Member unavailable.");
      const members=[me.id,p.id].sort(),id=digest(members.join(":"));
      if(!get("chat-threads",id))put("chat-threads",id,{id,members,created:Date.now(),updated:Date.now(),read:{},status:"request",requestedBy:me.id} satisfies ChatThread);
      bumpChatRevision();
      return {thread:id};
    }
    if(b.action==="read-all"){
      for(const t of all<ChatThread>("chat-threads").filter(t=>t.members.includes(me.id)))put("chat-threads",t.id,{...t,read:{...t.read,[me.id]:Date.now()}});
      bumpChatRevision();
      return {ok:true};
    }
    if(typeof b.thread!=="string")throw new Error("Conversation unavailable.");
    const t=member(b.thread,me.id);
    if(b.action==="accept-request"){
      if((t.status||"active")!=="request"||t.requestedBy===me.id)throw new Error("Message request unavailable.");
      put("chat-threads",t.id,{...t,status:"active",read:{...t.read,[me.id]:Date.now()}});bumpChatRevision();return {ok:true};
    }
    if(b.action==="decline-request"){
      if((t.status||"active")!=="request"||t.requestedBy===me.id)throw new Error("Message request unavailable.");
      for(const m of all<ChatMessage>("chat-messages").filter(m=>m.thread===t.id))remove("chat-messages",m.id);
      remove("chat-threads",t.id);bumpChatRevision();return {ok:true};
    }
    if(b.action==="send"){
      if((t.status||"active")==="request"&&t.requestedBy!==me.id)throw new Error("Accept this message request before replying.");
      const text=typeof b.text==="string"?b.text.trim():"";if(!text||text.length>4000)throw new Error("Write a message of 1–4,000 characters.");
      if(typeof b.nonce!=="string"||!/^[a-zA-Z0-9-]{16,80}$/.test(b.nonce))throw new Error("Invalid message identifier.");
      const id=digest(`${me.id}:${b.nonce}`);if(get("chat-messages",id))return {ok:true};
      const created=Math.max(Date.now(),t.updated+1);
      put("chat-messages",id,{id,thread:t.id,sender:me.id,text,created} satisfies ChatMessage);
      put("chat-threads",t.id,{...t,updated:created});bumpChatRevision();return {ok:true};
    }
    if(b.action==="read"){const stamp=Number(b.through);if(!Number.isFinite(stamp)||stamp<0)throw new Error("Invalid read position.");put("chat-threads",t.id,{...t,read:{...t.read,[me.id]:Math.max(t.read[me.id]||0,Math.min(stamp,t.updated))}});bumpChatRevision();return {ok:true};}
    if(b.action==="delete"){
      const m=get<ChatMessage>("chat-messages",String(b.message));if(!m||m.thread!==t.id||m.sender!==me.id)throw new Error("You can only delete your own messages.");
      put("chat-messages",m.id,{...m,text:"",deleted:true});bumpChatRevision();return {ok:true};
    }
    throw new Error("Unknown chat action.");
  });return reply(result);
}catch(error){const message=error instanceof Error?error.message:"Chat request failed";return reply({error:message},message.startsWith("Sign in")?401:message.startsWith("Too many")?429:400);}}
