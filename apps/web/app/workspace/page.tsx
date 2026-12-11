import { Workspace } from "@/components/Workspace";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata:Metadata={
  title:"Workspace",
  description:"Manage your Taskrypt projects, messages, saved work, and profile."
};
export default async function WorkspacePage({searchParams}:{searchParams:Promise<{tab?:string;conversation?:string}>}) {
  const {tab}=await searchParams;
  if(tab==="Notifications")redirect("/workspace?tab=Inbox");
  const selected = ["Overview","My tasks","Inbox","Saved","Profile","Post a task"].includes(tab || "") ? tab! : "Overview";
  return <Workspace key={selected} initialTab={selected}/>;
}
