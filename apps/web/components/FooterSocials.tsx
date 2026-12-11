import { Github, Instagram, Linkedin } from "lucide-react";

const socials=[
  {name:"Instagram",url:"https://www.instagram.com/zan_noorr/",icon:<Instagram size={18} aria-hidden="true"/>},
  {name:"LinkedIn",url:"https://www.linkedin.com/in/aldin-izyan-noor-a52b79318/",icon:<Linkedin size={18} aria-hidden="true"/>},
  {name:"GitHub",url:"https://github.com/ZanAJA",icon:<Github size={18} aria-hidden="true"/>}
];
export function FooterSocials(){return <div className="footer-socials" aria-label="Taskrypt social profiles">{socials.map(s=>s.url?.startsWith("https://")?<a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${s.name} (opens in a new tab)`}>{s.icon}</a>:<span key={s.name} className="footer-social-pending" title={`${s.name} profile link coming soon`} aria-label={`${s.name}: link coming soon`}>{s.icon}</span>)}</div>;}
