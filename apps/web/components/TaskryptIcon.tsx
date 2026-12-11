import type { ComponentType } from "react";
import type { LucideProps } from "lucide-react";
import {
  Activity,
  ArrowRight,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  Check,
  CircleHelp,
  ClipboardList,
  Ellipsis,
  Inbox,
  LayoutDashboard,
  LoaderCircle,
  Maximize2,
  MessageSquare,
  Minus,
  PanelLeftOpen,
  PanelsTopLeft,
  Plus,
  Search,
  Send,
  Shapes,
  ShieldCheck,
  Sparkles,
  SquarePen,
  UserRound,
  X,
} from "lucide-react";

export type TaskryptIconName =
  | "overview" | "marketplace" | "workspace" | "activity" | "tasks" | "inbox"
  | "saved" | "profile" | "categories" | "help" | "messages" | "notifications" | "create"
  | "expand" | "forward" | "search" | "compose" | "minimize" | "maximize" | "close"
  | "send" | "shield" | "sparkle" | "check" | "spinner" | "more";

const icons: Record<TaskryptIconName, ComponentType<LucideProps>> = {
  overview: LayoutDashboard,
  marketplace: BriefcaseBusiness,
  workspace: PanelsTopLeft,
  activity: Activity,
  tasks: ClipboardList,
  inbox: Inbox,
  saved: Bookmark,
  profile: UserRound,
  categories: Shapes,
  help: CircleHelp,
  messages: MessageSquare,
  notifications: Bell,
  create: Plus,
  expand: PanelLeftOpen,
  forward: ArrowRight,
  search: Search,
  compose: SquarePen,
  minimize: Minus,
  maximize: Maximize2,
  close: X,
  send: Send,
  shield: ShieldCheck,
  sparkle: Sparkles,
  check: Check,
  spinner: LoaderCircle,
  more: Ellipsis,
};

export function TaskryptIcon({name,size=20,className}:{name:TaskryptIconName;size?:number;className?:string}) {
  const Icon=icons[name];
  return <Icon className={`taskrypt-glyph${className?` ${className}`:""}`} size={size} strokeWidth={1.7} aria-hidden="true" focusable="false"/>;
}
