import type { Review } from "@/lib/workspace-types";

const SCORES = [5, 4, 3, 2, 1] as const;

/**
 * Star distribution for a builder's reviews. Renders nothing without reviews,
 * so an empty profile keeps its own empty-state copy.
 */
export function RatingBreakdown({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;

  const counts = SCORES.map((score) => ({
    score,
    count: reviews.filter((review) => review.rating === score).length
  }));
  const average = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;

  return (
    <div className="viz-block">
      <p className="viz-block-label">Rating breakdown</p>
      <p className="viz-rating-average">
        <strong className="font-mono">{average.toFixed(1)}</strong>
        <span>
          out of 5 · {reviews.length} review{reviews.length === 1 ? "" : "s"}
        </span>
      </p>
      <ul className="viz-rating-rows">
        {counts.map(({ score, count }) => (
          <li key={score}>
            <span className="font-mono">{score}★</span>
            <span className="viz-ladder-track">
              <span
                className="viz-ladder-fill"
                style={{ width: `${(count / reviews.length) * 100}%` }}
              />
            </span>
            <span className="viz-rating-count font-mono">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
