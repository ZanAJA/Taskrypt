export default function Loading() {
  return (
    <main className="route-skeleton" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading page</span>
      <div className="route-skeleton-heading" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="route-skeleton-body" aria-hidden="true">
        {[0, 1, 2].map((row) => (
          <div key={row} />
        ))}
      </div>
    </main>
  );
}
