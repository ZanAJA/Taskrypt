"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ProfileAvatar } from "./ProfileAvatar";
import type { Profile } from "@/lib/workspace-types";

function draftOf(profile:Profile) {
  return {name:profile.name,email:profile.email ?? "",headline:profile.headline ?? "",location:profile.location ?? "",bio:profile.bio,skills:profile.skills.join(", "),portfolio:profile.portfolio,avatar:profile.avatar ?? ""};
}

export function ProfileEditor({profile,send}:{profile:Profile;send:(body:Record<string,unknown>)=>Promise<unknown>}) {
  const [draft,setDraft]=useState(()=>draftOf(profile));
  const [saved,setSaved]=useState(()=>draftOf(profile));
  const [busy,setBusy]=useState(false);
  const [photoBusy,setPhotoBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState(false);
  const photoInput=useRef<HTMLInputElement>(null);
  const dirty=JSON.stringify(draft)!==JSON.stringify(saved);
  function change(key:keyof typeof draft,value:string) {setDraft(previous=>({...previous,[key]:value}));setSuccess(false);}
  async function uploadPhoto(file:File|undefined) {
    if(!file)return;
    setError("");
    if(!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size>5*1024*1024){setError("Choose a JPG, PNG, or WebP image under 5 MB.");return;}
    setPhotoBusy(true);
    const objectUrl=URL.createObjectURL(file);
    try {
      const image=new window.Image();image.src=objectUrl;await image.decode();
      const canvas=document.createElement("canvas");canvas.width=192;canvas.height=192;
      const context=canvas.getContext("2d");if(!context)throw new Error("Could not prepare your photo.");
      const side=Math.min(image.width,image.height);
      context.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,192,192);
      const avatar=canvas.toDataURL("image/webp",.8);
      if(avatar.length>48000)throw new Error("This image is too detailed. Choose a smaller photo.");
      change("avatar",avatar);
    } catch(error) {setError(error instanceof Error?error.message:"Could not read this image.");}
    finally {URL.revokeObjectURL(objectUrl);setPhotoBusy(false);if(photoInput.current)photoInput.current.value="";}
  }
  async function submit(event:FormEvent) {
    event.preventDefault();if(busy||photoBusy||!dirty)return;
    setBusy(true);setError("");setSuccess(false);
    try {await send({action:"profile",...draft});setSaved({...draft});setSuccess(true);}
    catch(error) {setError(error instanceof Error?error.message:"Could not save your profile. Try again.");}
    finally {setBusy(false);}
  }
  return <section className="work-panel profile-editor">
    <div className="profile-editor-heading"><div><h2>Personal details</h2><p>Your introduction to the people you work with.</p></div><Link href={`/builders/${profile.id}`}>View public profile</Link></div>
    <form className="work-form" onSubmit={submit}>
      <fieldset disabled={busy||photoBusy} className="profile-fields">
        <div className="profile-photo-row">
          <ProfileAvatar src={draft.avatar} alt="Your profile"/>
          <div><strong>Profile photo</strong><div className="profile-photo-actions"><button className="work-button secondary" type="button" onClick={()=>photoInput.current?.click()}>{photoBusy?"Preparing…":"Change photo"}</button>{draft.avatar&&<button type="button" onClick={()=>change("avatar","")}>Remove</button>}</div><p>JPG, PNG, or WebP. Up to 5 MB.</p><input ref={photoInput} hidden type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload profile photo" onChange={event=>void uploadPhoto(event.target.files?.[0])}/></div>
        </div>
        <div className="profile-field-grid">
          <label>Display name<input name="name" autoComplete="name" value={draft.name} onChange={e=>change("name",e.target.value)} maxLength={80} required/></label>
          <label>Email address<input name="email" type="email" autoComplete="email" value={draft.email} onChange={e=>change("email",e.target.value)} maxLength={254} placeholder="you@example.com"/><small>Private. This is a contact detail, not a sign-in method.</small></label>
          <label>Professional headline<input name="headline" value={draft.headline} onChange={e=>change("headline",e.target.value)} maxLength={100} placeholder="e.g. Frontend developer & product designer"/></label>
          <label>Location<input name="location" autoComplete="address-level2" value={draft.location} onChange={e=>change("location",e.target.value)} maxLength={100} placeholder="City, country or Remote"/></label>
        </div>
        <label>About you<textarea name="bio" value={draft.bio} onChange={e=>change("bio",e.target.value)} maxLength={800} rows={5} placeholder="Share what you do, your experience, and the work you enjoy."/><small className="profile-character-count">{draft.bio.length}/800</small></label>
        <label>Skills<input name="skills" value={draft.skills} onChange={e=>change("skills",e.target.value)} maxLength={240} placeholder="React, Solidity, Product design"/><small>Separate skills with commas. Up to 12 skills.</small></label>
        <label>Portfolio or website<input name="portfolio" type="url" value={draft.portfolio} onChange={e=>change("portfolio",e.target.value)} maxLength={2000} placeholder="https://your-portfolio.com" autoComplete="url"/></label>
      </fieldset>
      {error&&<p role="alert" className="profile-error">{error}</p>}
      <div className="profile-save-row"><p role="status">{success?"Profile saved.":dirty?"You have unsaved changes.":"Your profile is up to date."}</p><div><button className="work-button secondary" type="button" disabled={!dirty||busy||photoBusy} onClick={()=>{setDraft({...saved});setError("");setSuccess(false);}}>Discard changes</button><button className="work-button" disabled={!dirty||busy||photoBusy}>{busy?"Saving…":"Save changes"}</button></div></div>
    </form>
  </section>;
}
