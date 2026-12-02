/**
 * What the products page shows while the list loads. It has the same shape as the finished page
 * (breadcrumb, heading, filter column, and enough rows of cards to push the footer below the first
 * screen), so nothing jumps when the real content arrives.
 */
export function CatalogSkeleton() {
  const pulse = "animate-pulse rounded-lg bg-[#f0ece6] motion-reduce:animate-none";

  return (
    <div aria-busy="true" aria-label="Loading products">
      <div className={`h-9 w-56 ${pulse}`} />
      <div className={`mt-4 h-8 w-2/3 max-w-sm ${pulse}`} />

      <div className="mt-6 grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <div className={`h-11 lg:hidden ${pulse}`} />
        <div className="hidden space-y-4 lg:block">
          {[0, 1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className={`h-10 ${pulse}`} />
          ))}
        </div>

        <div>
          <div className={`h-9 w-full ${pulse}`} />
          <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
              <div key={item}>
                <div className={`aspect-[3/4] ${pulse}`} />
                <div className={`mt-3 h-4 w-5/6 ${pulse}`} />
                <div className={`mt-2 h-4 w-1/3 ${pulse}`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
