import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { atomic, get, put, remove, snapshot } from "@/lib/server/workspace-db";
import { checkOrigin, digest, establishSession, session, sessionCookie } from "@/lib/server/workspace-session";
import { limitWorkspaceActions } from "@/lib/server/workspace-limits";
import { readBoundedBody } from "@/lib/server/request-body";
import { hashPassword, verifyPassword } from "@/lib/server/password";
import { moveGuestWork } from "@/lib/server/guest-work";
import type { Profile } from "@/lib/workspace-types";
import type { ChatMessage, ChatThread } from "@/lib/chat-types";
import { TEST_USERS } from "@/lib/test-users";

export const runtime="nodejs";
export const dynamic="force-dynamic";
type Account={user:string;email:string;salt:string;hash:string};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});

function seedTestAccounts() {
  const started=Date.now()-12*60_000;
  const [maya,noah]=TEST_USERS;
  const threadId=digest([maya.id,noah.id].sort().join(":"));
  atomic(()=>{
    for(const user of TEST_USERS) {
      put("profiles",user.id,{id:user.id,name:user.name,email:user.email,avatar:user.avatar,headline:user.role,bio:"Chat testing account",skills:[],portfolio:"",joined:started} satisfies Profile);
      put("account-users",user.id,{email:user.email});
    }
    if(!get<ChatThread>("chat-threads",threadId)) {
      const first=started+60_000,second=started+4*60_000;
      put("chat-threads",threadId,{id:threadId,members:[maya.id,noah.id].sort(),created:started,updated:second,read:{[maya.id]:started,[noah.id]:started},status:"active"} satisfies ChatThread);
      put("chat-messages","test-message-maya",{id:"test-message-maya",thread:threadId,sender:maya.id,text:"I’ve opened the latest workspace handoff. Can you check the chat flow from your side?",created:first} satisfies ChatMessage);
      put("chat-messages","test-message-noah",{id:"test-message-noah",thread:threadId,sender:noah.id,text:"I’m in. Send the next update here and I’ll reply from this account.",created:second} satisfies ChatMessage);
    }
  });
  return new Map<string,Profile>(TEST_USERS.map(user=>[user.id,get<Profile>("profiles",user.id)!]));
}

export async function POST(request:Request) {
  try {
    checkOrigin(request);
    const body=JSON.parse(new TextDecoder().decode(await readBoundedBody(request,4096)));
    const {me,key}=await session();
    if(body.action==="logout") {
      atomic(()=>{remove("sessions",key);remove("challenges",key);});
      (await cookies()).delete(sessionCookie);
      return reply({signedOut:true});
    }
    if(body.action==="test-signin") {
      if(process.env.NODE_ENV==="production"&&process.env.TASKRYPT_TEST_MODE!=="1")return reply({error:"Test accounts are unavailable."},404);
      const profile=seedTestAccounts().get(typeof body.user==="string"?body.user:"");
      if(!profile)return reply({error:"Choose a valid test account."},400);
      await establishSession(profile.id,key);
      return reply(snapshot(profile));
    }
    if(!["signin","signup"].includes(body.action))return reply({error:"Unknown account action."},400);
    const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
    if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return reply({error:"Enter a valid email address."},400);
    if(typeof body.password!=="string"||body.password.length>128||!body.password)return reply({error:"Enter a password of up to 128 characters."},400);
    const accountKey=digest(email);
    limitWorkspaceActions(key,"auth-session",20);
    limitWorkspaceActions(accountKey,"auth-email",10);
    limitWorkspaceActions("all","auth-global",120);
    let profile:Profile;
    if(body.action==="signup") {
      if(body.password.length<10)return reply({error:"Use at least 10 characters for your password."},400);
      const name=typeof body.name==="string"?body.name.trim():"";
      if(!name||name.length>80)return reply({error:"Enter a name of up to 80 characters."},400);
      if(get("account-users",me.id)||me.wallet)return reply({error:"Sign out before creating another account."},409);
      const password=await hashPassword(body.password);
      profile={...me,id:`user-${randomUUID()}`,name,email};
      atomic(()=>{
        if(get("accounts",accountKey))throw new Error("An account already uses this email. Please sign in.");
        put("accounts",accountKey,{user:profile.id,email,...password} satisfies Account);
        put("account-users",profile.id,{email});put("profiles",profile.id,profile);
        moveGuestWork(me.id,profile.id);
      });
    } else {
      const account=get<Account>("accounts",accountKey);
      if(!await verifyPassword(body.password,account))return reply({error:"Email or password is incorrect."},401);
      const existing=get<Profile>("profiles",account!.user);
      if(!existing)return reply({error:"Email or password is incorrect."},401);
      profile=existing;
    }
    await establishSession(profile.id,key);
    return reply(snapshot(profile));
  } catch(error) {
    const message=error instanceof Error?error.message:"Unable to complete this request.";
    return reply({error:message},message.startsWith("Too many")?429:400);
  }
}
