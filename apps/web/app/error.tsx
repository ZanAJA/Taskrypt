"use client";
import Link from "next/link";
export default function ErrorPage({reset}:{error:Error&{digest?:string};reset:()=>void}){return <main className="work-shell"><section className="work-panel" role="alert"><span className="work-eyebrow">SOMETHING WENT WRONG</span><h1>That view didn’t load.</h1><p>Your data has not been changed. Try the page again, or return to the marketplace.</p><div className="work-actions"><button className="work-button" onClick={reset}>Try again</button><Link className="work-button secondary" href="/bounties">Open marketplace</Link></div></section></main>;}
