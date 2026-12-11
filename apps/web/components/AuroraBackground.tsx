/**
 * Ambient backdrop for `.aurora-shell` pages. Sits at z-index 0 behind the
 * `relative z-10` content sections, so every layer here is decorative only.
 */
export function AuroraBackground() {
  return (
    <div className="aurora-sky" aria-hidden="true">
      <span className="ambient-glow ambient-glow-mint" />
      <span className="ambient-glow ambient-glow-blue" />
      <span className="ambient-glow ambient-glow-pink" />
      <span className="ambient-grid" />
      <span className="ambient-scanline" />
      <span className="ambient-horizon" />
    </div>
  );
}
