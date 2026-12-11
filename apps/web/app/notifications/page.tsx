import { Suspense } from "react";
import { Workspace, WorkspaceLoading } from "@/components/Workspace";
export const metadata={title:"Notifications"};
export default function NotificationsPage(){return <Suspense fallback={<WorkspaceLoading label="Opening updates"/>}><Workspace initialTab="Inbox"/></Suspense>;}
