import Image from "next/image";

export function ProfileAvatar({src,alt="Profile photo"}:{src?:string;alt?:string}) {
  return <div className="profile-avatar">{src ? <Image src={src} alt={alt} width={80} height={80} unoptimized/> : <svg viewBox="0 0 80 80" role="img" aria-label="Default profile photo"><rect width="80" height="80" fill="#282c2c"/><circle cx="40" cy="29" r="14" fill="#929899"/><path d="M12 80V70C12 53 24 47 40 47S68 53 68 70V80Z" fill="#929899"/></svg>}</div>;
}
