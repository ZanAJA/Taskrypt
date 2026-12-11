export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const configuredUrl = process.env.INDEXER_API_URL;
  if (!configuredUrl) return Response.json({ configured: false, applications: [] });

  const bounty = new URL(request.url).searchParams.get("bounty") || "";
  if (!/^\d{1,20}$/.test(bounty)) return Response.json({ error: "Invalid task ID." }, { status: 400 });

  try {
    const upstream = new URL("/applications", configuredUrl);
    upstream.searchParams.set("bounty", bounty);
    const response = await fetch(upstream, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("Indexer unavailable");
    const data = await response.json();
    if (!Array.isArray(data.applications)) throw new Error("Invalid response");
    return Response.json(
      { ...data, configured: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        configured: true,
        unavailable: true,
        applications: [],
        error: "Applicant list is temporarily unavailable.",
      },
      { status: 503 },
    );
  }
}
