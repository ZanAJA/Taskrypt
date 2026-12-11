import { Workspace } from "@/components/Workspace";
import { notFound } from "next/navigation";
import { get } from "@/lib/server/workspace-db";
import type { WorkspaceTask } from "@/lib/workspace-types";
export const dynamic="force-dynamic";
export default async function TaskWorkspacePage({params}:{params:Promise<{id:string}>}) { const {id}=await params; if(!get<WorkspaceTask>("tasks",id))notFound(); return <Workspace taskId={id}/>; }
