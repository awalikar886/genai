export function ProductCardSkeleton() {
  return (
    <article className="archive-card skeleton-card" aria-hidden="true">
      <div className="skeleton-block skeleton-media" />
      <div className="archive-card-body" style={{ gap: 10 }}>
        <div className="skeleton-block skeleton-line" style={{ width: '48%', height: 10 }} />
        <div className="skeleton-block skeleton-line" style={{ width: '88%', height: 15 }} />
        <div className="skeleton-block skeleton-line" style={{ width: '56%', height: 14 }} />
        <div className="skeleton-block skeleton-btn" />
      </div>
    </article>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="archive-product-grid" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="page-shell" aria-busy="true" aria-label="Loading product details">
      <div className="skeleton-block skeleton-line" style={{ width: 220, height: 12, marginBottom: 24 }} />
      <div className="pdp-showroom-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="skeleton-block" style={{ height: 480, borderRadius: 18 }} />
          <div style={{ display: 'flex', gap: 10 }}>
            {[1, 2, 3, 4].map(n => (
              <div key={n} className="skeleton-block" style={{ width: 68, height: 68, borderRadius: 10 }} />
            ))}
          </div>
        </div>
        <div className="pdp-panel" style={{ gap: 16 }}>
          <div className="skeleton-block skeleton-line" style={{ width: '40%', height: 12 }} />
          <div className="skeleton-block skeleton-line" style={{ width: '85%', height: 32 }} />
          <div className="skeleton-block skeleton-line" style={{ width: '55%', height: 14 }} />
          <div className="skeleton-block skeleton-line" style={{ width: '45%', height: 28 }} />
          <div className="skeleton-block" style={{ width: '100%', height: 54, borderRadius: 12 }} />
          <div className="skeleton-block skeleton-line" style={{ width: '95%', height: 14 }} />
          <div className="skeleton-block skeleton-line" style={{ width: '78%', height: 14 }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
            {[1, 2, 3, 4, 5, 6].map(n => (
              <div key={n} className="skeleton-block" style={{ height: 40, borderRadius: 9999 }} />
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 8 }}>
            <div className="skeleton-block" style={{ height: 48, borderRadius: 9999 }} />
            <div className="skeleton-block" style={{ height: 48, borderRadius: 9999 }} />
          </div>
        </div>
      </div>
    </div>
  );
}
