export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const configuredUrl = process.env.INDEXER_API_URL;
  if (!configuredUrl) return Response.json({ configured: false, tasks: [], next: null });
  try {
    const incoming = new URL(request.url);
    const upstream = new URL("/tasks", configuredUrl);
    for (const key of ["status", "before", "search"]) {
      const value = incoming.searchParams.get(key);
      if (value) upstream.searchParams.set(key, value.slice(0, 200));
    }
    upstream.searchParams.set("limit", "12");
    const response = await fetch(upstream, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("Indexer unavailable");
    const data = await response.json();
    if (!Array.isArray(data.tasks)) throw new Error("Invalid indexer response");
    return Response.json({ ...data, configured: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The indexed marketplace is temporarily unavailable. Please try again." }, { status: 503 });
  }
}
