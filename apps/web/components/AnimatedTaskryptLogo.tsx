"use client";

import { useId, type CSSProperties } from "react";

const folds = [
  "M23 9C27 1 37 2 41 11L47 25C38 16 31 13 26 24L18 42L8 43Z",
  "M8 43L18 25C14 40 19 49 33 49L46 53C30 65 0 59 8 43Z",
  "M41 11L57 43C64 59 46 63 33 55L20 48C37 53 48 51 45 40L35 20Z",
];

/** A translucent folded body contains a few luminous streams. */
export function AnimatedTaskryptLogo() {
  const id = "taskrypt-" + useId().replace(/:/g, "");
  return <span className="taskrypt-logo">
    <svg className="taskrypt-logo-icon taskrypt-stream-icon" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <clipPath id={id + "-silhouette"}>{folds.map(d=><path key={d} d={d}/>)}</clipPath>
        <linearGradient id={id + "-body"} x1="25" y1="6" x2="35" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c4ffe8"/><stop offset=".16" stopColor="#49edb0"/><stop offset=".43" stopColor="#147b59"/><stop offset=".7" stopColor="#062e24"/><stop offset="1" stopColor="#d875af"/>
        </linearGradient>
        <linearGradient id={id + "-fold"} x1="51" y1="53" x2="30" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c0ffe5"/><stop offset=".28" stopColor="#49d9a2"/><stop offset=".64" stopColor="#07513c"/><stop offset="1" stopColor="#071a14"/>
        </linearGradient>
        <linearGradient id={id + "-pink"} x1="8" y1="44" x2="37" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffb3dc"/><stop offset=".32" stopColor="#db70ad"/><stop offset="1" stopColor="#164c39"/>
        </linearGradient>
      </defs>
      <g opacity=".94">{folds.map((d,index)=><path key={d} d={d} fill={"url(#" + id + (index===1?"-pink)":index===2?"-fold)":"-body)")}/>)}</g>
      <g clipPath={"url(#" + id + "-silhouette)"}>
        {Array.from({length:7},(_,index)=>{
          const scale=.82+index*.045;
          return <path key={index}
            d="M32 7C36 7 39 15 44 25L55 46C61 59 44 57 32 54C20 59 3 58 9 45L22 19C26 10 28 7 32 7Z"
            transform={"translate(" + 32*(1-scale) + " " + 33*(1-scale) + ") scale(" + scale + ")"}
            pathLength="180" className="taskrypt-flow-strand"
            stroke={index===2?"#ffa1d2":index%3===0?"#d9fff0":"#64ffc0"}
            opacity={index%2===0?.8:.4} strokeWidth={index%3===0?1.4:.8} strokeLinecap="round"
            strokeDasharray="10 42 2 36"
            style={{"--strand-duration":(4.5+index*.3)+"s","--strand-delay":(-index*.7)+"s"} as CSSProperties}/>;
        })}
      </g>
      <g fill="none" strokeLinecap="round">
        <path d="M24 10C28 4 35 5 39 12M49 38C55 50 49 55 41 54" stroke="#dcfff0" strokeOpacity=".75" strokeWidth="1.15"/>
        <path d="M10 44C6 54 19 59 29 56" stroke="#ffbadf" strokeOpacity=".55" strokeWidth=".8"/>
        <path d="M26 22L18 40M36 22L44 40" stroke="#baffdf" strokeOpacity=".22" strokeWidth=".7"/>
      </g>
    </svg>
    <span className="shell-brand-name">Taskrypt<span className="taskrypt-logo-period">.</span></span>
  </span>;
}
