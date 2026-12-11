import { Suspense } from "react";
import { Workspace, WorkspaceLoading } from "@/components/Workspace";
export const metadata={title:"Messages"};
export default function MessagesPage(){return <Suspense fallback={<WorkspaceLoading label="Opening messages"/>}><Workspace initialTab="Messages"/></Suspense>;}
