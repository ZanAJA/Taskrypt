"use client";

import { useUnread } from "./UnreadState";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { AnimatedTaskryptLogo } from "./AnimatedTaskryptLogo";
import { TaskryptIcon, type TaskryptIconName } from "./TaskryptIcon";
import { ConnectButton } from "./ConnectButton";
import { HeaderUtilities } from "./HeaderUtilities";
import { ChatDock } from "./ChatDock";
import { AccountControls } from "./AccountControls";
import { marketplaceCategories } from "@/lib/marketplace";

const mainLinks: { label: string; href: string; icon: TaskryptIconName }[] = [
  { label: "Overview", href: "/", icon: "overview" },
  { label: "Marketplace", href: "/bounties", icon: "marketplace" },
  { label: "Workspace", href: "/workspace", icon: "workspace" },
  { label: "Activity", href: "/activity", icon: "activity" },
];
const personalLinks: { label: string; icon: TaskryptIconName }[] = [{label:"My tasks",icon:"tasks"},{label:"Inbox",icon:"inbox"},{label:"Saved",icon:"saved"},{label:"Profile",icon:"profile"}];

const DEFAULT_SIDEBAR_WIDTH = 280;
const MAXIMUM_SIDEBAR_WIDTH = 320;
const sidebarMaximum = () => Math.min(MAXIMUM_SIDEBAR_WIDTH, Math.max(220, Math.floor(window.innerWidth / 3.5)));

function NavItem({label, href, icon, current, onNavigate, badge}: {label:string;href:string;icon:TaskryptIconName;current:boolean;onNavigate?:()=>void;badge?:number}) {
  return <Link href={href} onClick={onNavigate} aria-label={label} title={label} aria-current={current ? "page" : undefined} className="shell-nav-link">
    <TaskryptIcon name={icon}/><span className="shell-link-label">{label}</span>{badge!=null&&badge>0&&<b className="nav-unread" aria-label={`${badge} unread conversations`}>{badge}</b>}
  </Link>;
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const {counts} = useUnread();
  const selectedTab = params.get("tab") || "Overview";
  const selectedCategory = params.get("search")?.trim().toLowerCase();
  return <nav aria-label="Main navigation" className="shell-navigation">
    <p className="shell-group-label" aria-hidden="true"><span className="shell-group-label-full">Discover</span><span className="shell-group-label-rail">Discover</span></p>
    {mainLinks.map(link => {
      const current = link.href === "/" ? pathname === "/" : link.href === "/workspace"
        ? (pathname === "/workspace" && selectedTab === "Overview") || pathname.startsWith("/workspace/")
        : pathname === link.href || pathname.startsWith(`${link.href}/`);
      return <NavItem key={link.href} {...link} current={current} onNavigate={onNavigate}/>;
    })}
    <details className="shell-categories" onToggle={event=>{if(event.currentTarget.open){const top=event.currentTarget.querySelector("summary")?.getBoundingClientRect().top;event.currentTarget.style.setProperty("--category-flyout-top",`${Math.max(12,top??280)}px`);}}}>
      <summary aria-label="Explore categories"><TaskryptIcon name="categories"/><span className="shell-link-label">Explore categories</span></summary>
      <div>{marketplaceCategories.map(category => <Link key={category.label} aria-current={pathname==="/bounties"&&selectedCategory===category.query.toLowerCase()?"page":undefined} onClick={event=>{event.currentTarget.closest("details")?.removeAttribute("open");onNavigate?.();}} href={`/bounties?search=${encodeURIComponent(category.query)}`}>{category.label}</Link>)}</div>
    </details>
    <p className="shell-group-label personal" aria-hidden="true"><span className="shell-group-label-full">Your workspace</span><span className="shell-group-label-rail">Workspace</span></p>
    {personalLinks.map(({label,icon}) => <NavItem key={label} label={label} icon={icon} href={`/workspace?tab=${encodeURIComponent(label)}`} onNavigate={onNavigate} current={(pathname === "/workspace" && selectedTab === label) || (label === "Profile" && pathname.startsWith("/builders/"))} badge={label==="Inbox"?counts.Inbox:undefined}/>)}
    <Link href="/docs" title="Help and FAQ" aria-label="Help and FAQ" onClick={onNavigate} className="shell-help" aria-current={pathname === "/docs" ? "page" : undefined}><TaskryptIcon name="help" size={19}/><span className="shell-link-label">Help / FAQ</span></Link>
  </nav>;
}

function SidebarContents({ onNavigate }: { onNavigate?: () => void }) {
  return <>
    <div className="shell-aurora" aria-hidden="true"><i/><i/><i/></div>
    <div className="shell-brand-area"><Link href="/" className="shell-brand" aria-label="Taskrypt home" onClick={onNavigate}><AnimatedTaskryptLogo/></Link></div>
    <Suspense fallback={<div className="shell-nav-loading" aria-label="Loading navigation"/>}><Navigation onNavigate={onNavigate}/></Suspense>
    <div className="shell-sidebar-bottom">
      <Link href="/new" className="shell-post" onClick={onNavigate}><TaskryptIcon name="create" size={17}/>Post task</Link>
      <div className="shell-wallet"><ConnectButton/></div>
      <AccountControls onNavigate={onNavigate}/>
    </div>
  </>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [maximumWidth, setMaximumWidth] = useState(MAXIMUM_SIDEBAR_WIDTH);
  const [reopening,setReopening]=useState(false);
  const [resizing, setResizing] = useState(false);
  const widthRef = useRef(DEFAULT_SIDEBAR_WIDTH);
  const lastWidth = useRef(DEFAULT_SIDEBAR_WIDTH);
  const dragStart = useRef(DEFAULT_SIDEBAR_WIDTH);
  const reopenButton = useRef<HTMLButtonElement>(null);
  function resizeSidebar(value: number, save = false) {
    const maximum = sidebarMaximum();
    // Keep a usable labeled rail; anything thinner than this collapses to 0.
    const usableFloor = 220;
    let next = Math.min(maximum, Math.max(0, Math.round(value)));
    if (next > 0 && next < usableFloor) next = value < usableFloor / 2 ? 0 : usableFloor;
    widthRef.current = next;
    if (next >= usableFloor) lastWidth.current = next;
    setSidebarWidth(next);
    if (save) {
      try { localStorage.setItem("taskrypt-sidebar", JSON.stringify({width:next,lastWidth:lastWidth.current})); } catch { /* Layout remains usable when storage is unavailable. */ }
    }
  }
  function reopenSidebar(){setReopening(true);resizeSidebar(lastWidth.current,true);}
  function collapseSidebar() {
    resizeSidebar(0, true);
    requestAnimationFrame(() => reopenButton.current?.focus());
  }
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const maximum = sidebarMaximum();
      setMaximumWidth(maximum);
      try {
        const saved = JSON.parse(localStorage.getItem("taskrypt-sidebar") || "null");
        if (saved && typeof saved.width === "number" && Number.isFinite(saved.width)) {
          if(typeof saved.lastWidth === "number" && Number.isFinite(saved.lastWidth)) lastWidth.current = Math.min(maximum, Math.max(220, saved.lastWidth));
          // Keep the desktop preference intact while using the mobile drawer.
          const restored = Math.min(maximum, Math.max(0, saved.width));
          widthRef.current = restored > 0 && restored < 220 ? Math.min(maximum, DEFAULT_SIDEBAR_WIDTH) : restored;
          setSidebarWidth(widthRef.current);
        }
      } catch { /* Use the default layout. */ }
    });
    const updateMaximum = () => {
      const maximum = sidebarMaximum();
      setMaximumWidth(maximum);
      if (widthRef.current > maximum) resizeSidebar(maximum);
    };
    window.addEventListener("resize", updateMaximum);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", updateMaximum); };
  }, []);
  return <div className={`app-shell ${sidebarWidth === 0 ? "sidebar-collapsed" : ""} ${resizing ? "sidebar-resizing" : ""} ${reopening ? "sidebar-reopening" : ""}`} style={{"--sidebar-width":`${Math.min(sidebarWidth, maximumWidth)}px`} as CSSProperties}>
    <a className="shell-skip" href="#page-content">Skip to content</a>
    <aside onAnimationEnd={()=>setReopening(false)} id="desktop-sidebar" className="shell-sidebar" aria-label="Sidebar"><SidebarContents/><Link href="/new" className="shell-rail-expand" aria-label="Post task" title="Post task"><TaskryptIcon name="create"/></Link></aside>
    <div className="shell-resize-handle" role="separator" aria-label="Resize sidebar" aria-orientation="vertical" aria-controls="desktop-sidebar" aria-valuemin={0} aria-valuemax={maximumWidth} aria-valuenow={Math.min(sidebarWidth,maximumWidth)} aria-valuetext={sidebarWidth===0?"Hidden":`${Math.min(sidebarWidth,maximumWidth)} pixels`} tabIndex={sidebarWidth===0?-1:0} title="Drag to resize; drag left to hide. Use arrow keys, Home, or End."
      onPointerDown={event=>{if(event.button!==0)return;event.preventDefault();dragStart.current=widthRef.current;event.currentTarget.setPointerCapture(event.pointerId);setResizing(true);}}
      onPointerMove={event=>{if(event.currentTarget.hasPointerCapture(event.pointerId))resizeSidebar(event.clientX);}}
      onPointerUp={event=>{if(event.currentTarget.hasPointerCapture(event.pointerId)){event.currentTarget.releasePointerCapture(event.pointerId);setResizing(false);resizeSidebar(widthRef.current,true);if(widthRef.current===0)requestAnimationFrame(()=>reopenButton.current?.focus());}}}
      onPointerCancel={()=>{resizeSidebar(dragStart.current);setResizing(false);}}
      onKeyDown={event=>{if(!["ArrowLeft","ArrowRight","Home","End","Enter"].includes(event.key))return;event.preventDefault();if(event.key==="Home"||event.key==="Enter")collapseSidebar();else resizeSidebar(event.key==="End"?maximumWidth:Math.min(sidebarWidth,maximumWidth)+(event.key==="ArrowRight"?20:-20),true);}}
    />
    {sidebarWidth===0&&<button ref={reopenButton} className="shell-reopen" onClick={reopenSidebar} aria-label="Open sidebar" title="Open sidebar" aria-controls="desktop-sidebar"><TaskryptIcon name="expand"/></button>}
    <div className="shell-content">
      <HeaderUtilities/>
      <div id="page-content" tabIndex={-1} className="shell-page-content">{children}</div>
    </div>
    <ChatDock/>
  </div>;
}
