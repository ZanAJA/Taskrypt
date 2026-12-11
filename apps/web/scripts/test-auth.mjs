import assert from "node:assert/strict";
import { randomUUID,createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
const origin="http://localhost:3001",owned=new Set();
const email=`qa-${randomUUID()}@example.invalid`,password=`Test only ${randomUUID()}`;
let savedCookie="";
function browser(initial=""){
  let cookie=initial;
  return {cookie:()=>cookie,async call(path,body){
    const response=await fetch(origin+path,{method:body?"POST":"GET",headers:{Origin:origin,Cookie:cookie,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
    const next=response.headers.get("set-cookie");if(next)cookie=next.split(";")[0];
    const data=await response.json();if(data.me?.id)owned.add(data.me.id);
    return {status:response.status,data};
  }};
}
try {
  const first=browser();
  const guest=(await first.call("/api/workspace")).data;
  assert.equal(guest.auth.signedIn,false);assert.match(guest.me.id,/^guest-/);
  await first.call("/api/workspace",{action:"profile",name:"QA guest",bio:"Preserved guest bio",skills:"React",portfolio:""});
  await first.call("/api/workspace",{action:"save",taskId:"4"});
  const oldGuestCookie=first.cookie();
  const registered=await first.call("/api/auth",{action:"signup",name:"QA account",email,password});
  assert.equal(registered.status,200,JSON.stringify(registered.data));
  const user=registered.data.me.id;
  assert.equal(registered.data.auth.method,"password");assert.equal(registered.data.me.bio,"Preserved guest bio");assert.ok(registered.data.saved.includes("4"));
  assert.notEqual(first.cookie(),oldGuestCookie);
  const reloaded=(await first.call("/api/workspace")).data;assert.equal(reloaded.me.id,user);
  savedCookie=first.cookie();
  assert.equal((await first.call("/api/auth",{action:"logout"})).status,200);
  const revoked=browser(savedCookie);assert.notEqual((await revoked.call("/api/workspace")).data.me.id,user);
  const second=browser();await second.call("/api/workspace");
  assert.equal((await second.call("/api/auth",{action:"signin",email,password:"incorrect password"})).status,401);
  const signed=await second.call("/api/auth",{action:"signin",email:email.toUpperCase(),password});
  assert.equal(signed.status,200);assert.equal(signed.data.me.id,user);
  assert.equal(signed.data.auth.email,email);assert.ok(signed.data.saved.includes("4"));
  const outsider=browser();const publicData=(await outsider.call("/api/workspace")).data;
  assert.ok(!("email" in publicData.profiles.find(p=>p.id===user)));
  assert.ok(!("hash" in signed.data.me));
  const duplicate=await outsider.call("/api/auth",{action:"signup",name:"QA duplicate",email,password});assert.equal(duplicate.status,400);
  const csrf=await fetch(origin+"/api/auth",{method:"POST",headers:{Origin:"https://example.invalid","Content-Type":"application/json",Cookie:second.cookie()},body:JSON.stringify({action:"logout"})});assert.equal(csrf.status,400);
  assert.equal((await second.call("/api/workspace")).data.me.id,user);
  console.log("PASS: signup, password sign-in, duplicate protection, guest-work migration, persistence, token rotation, logout revocation, email normalization, privacy, and cross-origin rejection.");
}finally {
  const db=new DatabaseSync(fileURLToPath(new URL("../.taskrypt-data/workspace.sqlite",import.meta.url)));
  for(const id of owned){
    db.prepare("DELETE FROM records WHERE bucket IN ('profiles','account-users') AND id=?").run(id);
    db.prepare("DELETE FROM records WHERE bucket='sessions' AND json_extract(data,'$.user')=?").run(id);
    db.prepare("DELETE FROM records WHERE bucket='saved' AND json_extract(data,'$.owner')=?").run(id);
  }
  db.prepare("DELETE FROM records WHERE bucket='accounts' AND id=?").run(createHash("sha256").update(email).digest("hex"));db.close();
  console.log("Removed the isolated test accounts and sessions. No user account was changed.");
}
