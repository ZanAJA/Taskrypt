import type { Profile } from "./workspace-types";

function field(value:unknown,limit:number,label:string) {
  if(typeof value!=="string" || value.length>limit) throw new Error(`${label} must be ${limit} characters or fewer.`);
  return value.trim();
}
export function updateProfile(me:Profile,body:Record<string,unknown>):Profile {
  const name=field(body.name,80,"Name");
  if(!name)throw new Error("Enter your display name.");
  const email=field(body.email ?? me.email ?? "",254,"Email");
  if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error("Enter a valid email address.");
  const portfolio=field(body.portfolio ?? me.portfolio,2000,"Portfolio URL");
  if(portfolio) {
    let parsed:URL;
    try { parsed=new URL(portfolio); } catch { throw new Error("Enter a valid HTTPS portfolio URL."); }
    if(parsed.protocol!=="https:" && parsed.protocol!=="ipfs:")throw new Error("Use an HTTPS or IPFS portfolio URL.");
  }
  const avatar=field(body.avatar ?? me.avatar ?? "",48000,"Profile photo");
  if(avatar && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar))throw new Error("Choose a JPG, PNG, or WebP profile photo.");
  return {...me,name,email,portfolio,avatar,
    headline:field(body.headline ?? me.headline ?? "",100,"Headline"),
    location:field(body.location ?? me.location ?? "",100,"Location"),
    bio:field(body.bio ?? me.bio,800,"Bio"),
    skills:field(body.skills ?? me.skills.join(", "),240,"Skills").split(",").map(s=>s.trim()).filter(Boolean).slice(0,12),
  };
}

/** Only these fields may be shared with other workspace participants. */
export function publicProfile(profile:Profile):Omit<Profile,"email"> {
  const {id,name,bio,skills,portfolio,wallet,joined,headline,location,avatar}=profile;
  return {id,name,bio,skills,portfolio,wallet,joined,headline,location,avatar};
}
