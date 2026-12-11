import assert from "node:assert/strict";
import { updateProfile, publicProfile } from "../lib/profile.ts";

const initial={id:"test",name:"Builder",bio:"",skills:[],portfolio:"",joined:1,wallet:"0x123"};
const updated=updateProfile(initial,{name:" Alex ",email:"alex@example.com",headline:"Frontend developer",location:"Remote",bio:"I build interfaces.",skills:"React, TypeScript",portfolio:"https://example.com",avatar:""});
assert.equal(updated.name,"Alex");assert.equal(updated.email,"alex@example.com");assert.deepEqual(updated.skills,["React","TypeScript"]);
assert.equal(updated.wallet,initial.wallet);assert.equal(updated.id,initial.id);
assert.equal(updateProfile(updated,{name:"Alex"}).email,updated.email);
assert.equal(updateProfile(updated,{name:"Alex",email:""}).email,"");
assert.throws(()=>updateProfile(initial,{name:"Alex",email:"not-an-email"}),/valid email/);
assert.throws(()=>updateProfile(initial,{name:" "}),/display name/);
assert.throws(()=>updateProfile(initial,{name:"Alex",headline:"x".repeat(101)}),/Headline/);
assert.throws(()=>updateProfile(initial,{name:"Alex",portfolio:"javascript:alert(1)"}),/HTTPS/);
assert.throws(()=>updateProfile(initial,{name:"Alex",avatar:"data:image/svg+xml;base64,PHN2Zz4="}),/profile photo/);
const safe=publicProfile(updated);assert.ok(!("email" in safe));assert.equal(safe.headline,updated.headline);
console.log("PASS: profile fields, validation, clearing, identity preservation, and private email exclusion.");
