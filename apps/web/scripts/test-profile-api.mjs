import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const origin="http://localhost:3001";
const ownedIds=[];
function client() {
  let cookie="";
  return async function call(body) {
    const response=await fetch(origin+"/api/workspace",{method:body?"POST":"GET",headers:{Origin:origin,Cookie:cookie,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
    if(response.headers.get("set-cookie"))cookie=response.headers.get("set-cookie").split(";")[0];
    const data=await response.json();return {status:response.status,data};
  };
}
try {
  const owner=client(),other=client();
  const first=await owner(),second=await other();
  for(const response of [first,second]) {assert.equal(response.status,200);assert.match(response.data.me.id,/^guest-[a-f0-9]{24}$/);ownedIds.push(response.data.me.id);}
  const update={action:"profile",name:"Profile QA",email:"private@example.invalid",headline:"Interface builder",location:"Remote",bio:"Temporary profile test",skills:"React, TypeScript",portfolio:"https://example.com",avatar:""};
  assert.equal((await owner(update)).status,200);
  const saved=(await owner()).data.me;
  assert.equal(saved.email,update.email);assert.equal(saved.headline,update.headline);assert.equal(saved.location,update.location);
  const publicCopy=(await other()).data.profiles.find(p=>p.id===saved.id);
  assert.ok(publicCopy);assert.ok(!("email" in publicCopy));assert.equal(publicCopy.headline,update.headline);
  assert.equal((await owner({...update,email:"invalid"})).status,400);
  assert.equal((await owner()).data.me.email,update.email);
  assert.equal((await owner({...update,email:""})).status,200);
  assert.equal((await owner()).data.me.email,"");
  console.log("PASS: profile API saves and reloads fields, rejects invalid email without overwriting data, clears email, and keeps email private.");
} finally {
  const path=fileURLToPath(new URL("../.taskrypt-data/workspace.sqlite",import.meta.url));
  if(ownedIds.length&&existsSync(path)) {
    const database=new DatabaseSync(path);
    for(const id of ownedIds) {
      database.prepare("DELETE FROM records WHERE bucket='profiles' AND id=?").run(id);
      database.prepare("DELETE FROM records WHERE bucket='sessions' AND json_extract(data,'$.user')=?").run(id);
    }
    database.close();console.log("Removed only the temporary test profiles and their sessions.");
  }
}
