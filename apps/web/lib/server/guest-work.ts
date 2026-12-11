import { all, put, remove } from "./workspace-db";

/** Called inside the account-creation transaction. Existing accounts are never merged. */
export function moveGuestWork(from:string,to:string) {
  if(!from.startsWith("guest-"))return;
  for(const bucket of ["tasks","entries","reviews","notifications","alerts","files"]) {
    for(const record of all<Record<string,unknown>>(bucket)) {
      let changed=false;
      for(const field of ["poster","builder","author","recipient","owner"]) {
        if(record[field]===from){record[field]=to;changed=true;}
      }
      if(changed)put(bucket,String(record.id),record);
    }
  }
  for(const saved of all<{owner:string;taskId:string}>("saved")) {
    if(saved.owner===from){remove("saved",`${from}:${saved.taskId}`);put("saved",`${to}:${saved.taskId}`,{...saved,owner:to});}
  }
}
