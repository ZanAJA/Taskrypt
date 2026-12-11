import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function derive(password:string,salt:string):Promise<Buffer> {
  return new Promise((resolve,reject)=>scrypt(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024},(error,key)=>error?reject(error):resolve(key)));
}
export async function hashPassword(password:string) {
  const salt=randomBytes(16).toString("hex");
  return {salt,hash:(await derive(password,salt)).toString("hex")};
}
export async function verifyPassword(password:string,record?:{salt:string;hash:string}) {
  const actual=await derive(password,record?.salt ?? "00000000000000000000000000000000");
  const expected=record?Buffer.from(record.hash,"hex"):Buffer.alloc(64);
  return expected.length===actual.length && timingSafeEqual(actual,expected) && Boolean(record);
}
