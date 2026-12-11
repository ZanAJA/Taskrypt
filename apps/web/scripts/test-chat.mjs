import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
const origin='http://localhost:3001',owned=new Set(),emails=[],threads=new Set();
function browser(){let cookie='';return {async call(path,body,source=origin){const r=await fetch(origin+path,{method:body?'POST':'GET',headers:{Cookie:cookie,Origin:source,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const next=r.headers.get('set-cookie');if(next)cookie=next.split(';')[0];const data=await r.json();if(data.me?.id)owned.add(data.me.id);return {status:r.status,data};}};}
async function account(name){const b=browser();await b.call('/api/workspace');const email=`chat-${randomUUID()}@example.invalid`;emails.push(email);const r=await b.call('/api/auth',{action:'signup',name,email,password:`QA ${randomUUID()}`});assert.equal(r.status,200,JSON.stringify(r.data));return {b,id:r.data.me.id};}
try{
 const a=await account('Chat QA Sender'),b=await account('Chat QA Receiver'),c=await account('Chat QA Outsider');
 const guest=browser();await guest.call('/api/workspace');assert.equal((await guest.call('/api/chat')).status,401);
 const start=await a.b.call('/api/chat',{action:'start',recipient:b.id});assert.equal(start.status,200);const thread=start.data.thread;threads.add(thread);
 assert.equal((await b.b.call('/api/chat',{action:'start',recipient:a.id})).data.thread,thread);
 const nonce=randomUUID();const payload={action:'send',thread,nonce,text:'Hello <script>not executable</script>'};
 assert.equal((await a.b.call('/api/chat',payload)).status,200);await a.b.call('/api/chat',payload);
 let received=(await b.b.call(`/api/chat?thread=${thread}`)).data;assert.equal(received.messages.length,1);assert.equal(received.unread,1);assert.equal(received.messages[0].text,payload.text);
 assert.equal((await a.b.call('/api/chat')).data.unread,0);
 assert.equal((await c.b.call(`/api/chat?thread=${thread}`)).status,404);assert.equal((await c.b.call('/api/chat',{action:'send',thread,nonce:randomUUID(),text:'Intrusion'})).status,400);
 assert.equal((await b.b.call('/api/chat',{action:'delete',thread,message:received.messages[0].id})).status,400);
 assert.equal((await a.b.call('/api/chat',{action:'send',thread,nonce:randomUUID(),text:'bad origin'},'https://example.invalid')).status,400);
 await b.b.call('/api/chat',{action:'read',thread,through:received.messages[0].created});assert.equal((await b.b.call('/api/chat')).data.unread,0);
 await a.b.call('/api/chat',{action:'delete',thread,message:received.messages[0].id});received=(await b.b.call(`/api/chat?thread=${thread}`)).data;assert.equal(received.messages[0].deleted,true);assert.equal(received.messages[0].text,'');
 for(let i=0;i<51;i++)assert.equal((await a.b.call('/api/chat',{action:'send',thread,nonce:randomUUID(),text:`History ${i}`})).status,200);
 const page=(await b.b.call(`/api/chat?thread=${thread}`)).data;assert.equal(page.messages.length,50);assert.equal(page.hasMore,true);assert.equal(page.unread,51);
 const older=(await b.b.call(`/api/chat?thread=${thread}&before=${page.messages[0].created}`)).data;assert.equal(older.messages.length,2);assert.equal(older.hasMore,false);
 const search=(await a.b.call('/api/chat?search=Chat%20QA')).data;assert.ok(search.people.some(p=>p.id===b.id));assert.ok(search.people.every(p=>!p.email));
 await b.b.call('/api/chat',{action:'read-all'});assert.equal((await b.b.call('/api/chat')).data.unread,0);
 console.log('PASS: authenticated chat, history pagination, idempotent send, timestamps, sender-only deletion, participant isolation, read receipts, unread counts, private member search, and origin checks.');
}finally{
 const db=new DatabaseSync(fileURLToPath(new URL('../.taskrypt-data/workspace.sqlite',import.meta.url)));
 for(const id of threads){db.prepare("DELETE FROM records WHERE bucket='chat-messages' AND json_extract(data,'$.thread')=?").run(id);db.prepare("DELETE FROM records WHERE bucket='chat-threads' AND id=?").run(id);}
 for(const id of owned){db.prepare("DELETE FROM records WHERE bucket IN ('profiles','account-users') AND id=?").run(id);db.prepare("DELETE FROM records WHERE bucket='sessions' AND json_extract(data,'$.user')=?").run(id);}
 for(const email of emails)db.prepare("DELETE FROM records WHERE bucket='accounts' AND id=?").run(createHash('sha256').update(email).digest('hex'));
 db.close();console.log('Removed only isolated chat test accounts and conversations.');
}
