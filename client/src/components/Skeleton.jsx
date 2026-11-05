// Grey placeholder shapes shown while data loads (instead of "Loading..." text).
export function SkeletonCard() {
  return (
    <div className="note skeleton-card" aria-hidden="true">
      <div className="skeleton line w60" />
      <div className="skeleton line" />
      <div className="skeleton line" />
      <div className="skeleton line w40" />
    </div>
  );
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="grid" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => <SkeletonCard key={i} />)}
    </div>
  );
}

export function SkeletonRows({ rows = 4 }) {
  return (
    <div className="skeleton-rows" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton line tall" />)}
    </div>
  );
}
