"use client";
import { useReadContracts } from "wagmi";
import { type Abi, type Address } from "viem";
import { isEth, shortAddress } from "@/lib/format";

const tokenAbi=[
  {type:"function",name:"decimals",stateMutability:"view",inputs:[],outputs:[{name:"",type:"uint8"}]},
  {type:"function",name:"symbol",stateMutability:"view",inputs:[],outputs:[{name:"",type:"string"}]},
] as const satisfies Abi;

export function useTokenMetadata(token:Address){
  const native=isEth(token);
  const query=useReadContracts({contracts:native?[]:[{address:token,abi:tokenAbi,functionName:"decimals"},{address:token,abi:tokenAbi,functionName:"symbol"}],allowFailure:true,query:{enabled:!native}});
  const decimals=query.data?.[0]?.status==="success"?Number(query.data[0].result):18;
  const symbol=query.data?.[1]?.status==="success"&&typeof query.data[1].result==="string"?query.data[1].result:shortAddress(token,5,3);
  // A failed `decimals` read means the amount is being rendered against an
  // assumed 18 decimals, so callers need to be able to flag it.
  const unresolved=!native&&!query.isPending&&(Boolean(query.error)||query.data?.[0]?.status!=="success");
  return {decimals:native?18:decimals,symbol:native?"ETH":symbol,isLoading:!native&&query.isPending,isError:Boolean(unresolved)};
}
