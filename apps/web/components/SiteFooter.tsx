import { FooterSocials } from "./FooterSocials";
import Link from "next/link";
import { AnimatedTaskryptLogo } from "./AnimatedTaskryptLogo";

const columns = [
  { title:"Product", links:[["Explore tasks","/bounties"],["Post a task","/new"],["Help / FAQ","/docs"],["Activity","/activity"]] },
  { title:"Workspace", links:[["My tasks","/workspace?tab=My%20tasks"],["Messages","/messages"],["Saved","/workspace?tab=Saved"],["Profile","/workspace?tab=Profile"]] },
  { title:"Resources", links:[["Documentation","/docs"],["Escrow model","/docs"],["Network feed","/activity"],["Security","/security"]] },
  { title:"Company", links:[["Marketplace","/bounties"],["Builders","/bounties"],["Create","/new"],["Contact","/contact"]] }
] as const;

export function SiteFooter() { return <footer className="reference-footer"><div className="reference-footer-main"><div className="reference-footer-brand"><Link href="/" aria-label="Taskrypt home"><AnimatedTaskryptLogo /></Link><h3>Escrow-backed work,<br/>on-chain results.</h3><FooterSocials/></div>{columns.map(column => <div className="reference-footer-column" key={column.title}><strong>{column.title}</strong>{column.links.map(([label,href]) => <Link href={href} key={label}>{label}</Link>)}</div>)}</div><div className="reference-footer-bottom"><span>© <span className="font-mono">{new Date().getFullYear()}</span> Taskrypt.</span><div><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/security">Security</Link></div></div></footer>; }
