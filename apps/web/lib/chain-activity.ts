"use client";
type SubmissionReference={reference:string;transaction:`0x${string}`;savedAt:number};
const key=(id:number,hash:string)=>`taskrypt:submission:${id}:${hash.toLowerCase()}`;
export function rememberSubmissionReference(id:number,hash:string,reference:string,transaction:`0x${string}`){try{localStorage.setItem(key(id,hash),JSON.stringify({reference,transaction,savedAt:Date.now()} satisfies SubmissionReference));}catch{/* The on-chain hash remains authoritative when device storage is unavailable. */}}
export function readSubmissionReference(id:number,hash:string){try{return JSON.parse(localStorage.getItem(key(id,hash))||"null") as SubmissionReference|null;}catch{return null;}}
