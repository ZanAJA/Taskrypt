"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ProfileAvatar } from "./ProfileAvatar";
import { TEST_USERS, type TestUserId } from "@/lib/test-users";

export function AuthForm({mode,testAccountsEnabled=false}:{mode:"signin"|"signup";testAccountsEnabled?:boolean}) {
  const signup=mode==="signup";
  const showTestAccounts=!signup&&testAccountsEnabled;
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[show,setShow]=useState(false);
  const router=useRouter(),client=useQueryClient();
  async function complete(response:Response,destination:string) {
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to sign in.");
    await client.cancelQueries({queryKey:["workspace"]});
    client.setQueryData(["workspace"],data);
    router.replace(destination);router.refresh();
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(busy)return;setError("");
    const values=new FormData(event.currentTarget);
    if(signup&&values.get("password")!==values.get("confirm")){setError("Your passwords don’t match.");return;}
    setBusy(true);
    try {
      const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:mode,name:values.get("name"),email:values.get("email"),password:values.get("password")})});
      await complete(response,"/workspace");
    } catch(error){setError(error instanceof Error?error.message:"Unable to connect. Try again.");setBusy(false);}
  }
  async function enterTestAccount(user:TestUserId) {
    if(busy)return;setBusy(true);setError("");
    try {
      const response=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"test-signin",user})});
      await complete(response,"/messages");
    } catch(error){setError(error instanceof Error?error.message:"Unable to open the test account.");setBusy(false);}
  }
  return <main className="work-shell auth-page">
    <div className="auth-intro"><p className="auth-kicker">YOUR TASKRYPT ACCOUNT</p><h1>{signup?"Create your account.":"Welcome back."}</h1><p>{signup?"Keep your work, conversations, and profile together in one secure workspace.":"Sign in to continue your work and conversations."}</p><Link href="/bounties">Continue to marketplace</Link></div>
    <section className="work-panel auth-panel">
      <header className="auth-panel-header"><span>{signup?"GET STARTED":"ACCOUNT ACCESS"}</span><h2>{signup?"Create an account":"Sign in"}</h2><p>{signup?"Enter your details below to set up your workspace.":"Choose a test account or use your own credentials."}</p></header>
      {showTestAccounts?<section className="auth-test-accounts" aria-labelledby="test-account-heading"><div><span id="test-account-heading">Chat test accounts</span><small>Use a different account on each device.</small></div>{TEST_USERS.map(user=><button key={user.id} type="button" disabled={busy} onClick={()=>enterTestAccount(user.id)}><ProfileAvatar src={user.avatar} alt=""/><span><strong>{user.name}</strong><small>{user.role}</small></span><i aria-hidden="true">Continue</i></button>)}</section>:null}
      {showTestAccounts?<div className="auth-account-divider"><span>Sign in with your own account</span></div>:null}
      <form className="work-form" onSubmit={submit}>
        <fieldset disabled={busy} className="profile-fields">
          {signup&&<label>Full name<input name="name" autoComplete="name" maxLength={80} required/></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" required/></label>
          <label>Password<div className="auth-password"><input name="password" type={show?"text":"password"} autoComplete={signup?"new-password":"current-password"} minLength={signup?10:undefined} maxLength={128} required/><button type="button" aria-pressed={show} onClick={()=>setShow(!show)}>{show?"Hide":"Show"}</button></div>{signup&&<small>At least 10 characters. Spaces and symbols are welcome.</small>}</label>
          {signup&&<label>Confirm password<input name="confirm" type={show?"text":"password"} autoComplete="new-password" minLength={10} maxLength={128} required/></label>}
        </fieldset>
        {error&&<p role="alert" className="profile-error">{error}</p>}
        <button className="work-button" disabled={busy}>{busy?(signup?"Creating your account…":"Signing in…"):(signup?"Create account":"Sign in")}</button>
      </form>
      <p className="auth-switch">{signup?"Already have an account?":"New to Taskrypt?"} <Link href={signup?"/sign-in":"/sign-up"}>{signup?"Sign in":"Create an account"}</Link></p>
    </section>
  </main>;
}
