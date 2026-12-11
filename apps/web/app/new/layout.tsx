import type { Metadata } from "next";

export const metadata:Metadata={
  title:"Post a task",
  description:"Create a clear brief, set a delivery window, and fund the work through escrow."
};

export default function NewTaskLayout({children}:{children:React.ReactNode}){
  return children;
}
