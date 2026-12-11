import Link from "next/link";
import { EditorialArtwork } from "@/components/EditorialArtwork";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { RatingBreakdown } from "@/components/RatingBreakdown";
import { get, all } from "@/lib/server/workspace-db";
import type { Profile, Review, WorkspaceTask } from "@/lib/workspace-types";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function BuilderProfile({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const profile = get<Profile>("profiles", id);
    if (!profile) notFound();
    const reviews = all<Review>("reviews").filter(r => r.recipient === id);
    const tasks = all<WorkspaceTask>("tasks").filter(t => t.builder === id && t.status === "Paid");
    return <main className="work-shell page-art-surface"><EditorialArtwork variant="orbit"/><span className="work-eyebrow">BUILDER PROFILE</span><div className="work-heading"><div className="profile-public-heading"><ProfileAvatar src={profile.avatar}/><div><h1>{profile.name}</h1>{profile.headline && <p>{profile.headline}</p>}{profile.location && <p className="text-sm text-ash">{profile.location}</p>}</div></div><Link className="work-button secondary" href="/workspace">Explore workspace</Link></div><div className="work-columns"><section className="work-panel"><h2>About the work</h2><p className="whitespace-pre-wrap">{profile.bio || "This builder hasn’t added a bio yet."}</p><div className="work-tabs">{profile.skills.map(s => <span className="work-status" key={s}>{s}</span>)}</div>{profile.portfolio && <a className="work-button secondary" href={profile.portfolio} target="_blank" rel="noreferrer">View portfolio</a>}<h2 className="mt-8">Collaboration reviews</h2>{reviews.length ? reviews.map(r => <article className="work-entry" key={r.id}><strong>{r.rating}/5</strong><p>{r.text}</p><Link href={`/workspace/${r.taskId}`}>View completed task</Link></article>) : <p>No completed-task reviews yet.</p>}</section><aside className="work-panel"><h2>Track record</h2><p><span className="font-mono">{tasks.length}</span> completed preview tasks</p><p>Joined <time className="font-mono">{new Date(profile.joined).toLocaleDateString()}</time></p><RatingBreakdown reviews={reviews}/>{profile.wallet && <a href={`https://sepolia.basescan.org/address/${profile.wallet}`} target="_blank" rel="noreferrer" className="work-button secondary">View public wallet history</a>}</aside></div></main>;
}
