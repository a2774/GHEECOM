import { Skeleton } from "@/components/ui/skeleton";

/** Same size as the real top bar, so nothing jumps when the session check finishes. */
export function AdminTopBarSkeleton() {
  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-gray-200 bg-gray-50/95 px-4 sm:h-16 sm:px-6 lg:px-8">
      <div className="flex items-center gap-2.5">
        <Skeleton className="h-4 w-40 rounded" />
      </div>
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-40 rounded-xl" />
        <Skeleton className="hidden sm:block h-8 w-16 rounded-xl" />
        <Skeleton className="h-6 w-14 rounded-full" />
      </div>
    </header>
  );
}

export function AdminPanelSkeleton() {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 1. Header with Title & Action Buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/70 pb-5">
        <div className="space-y-2">
          <Skeleton className="h-8 w-60 rounded-xl" />
          <Skeleton className="h-4 w-96 max-w-full rounded-md" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </div>

      {/* 2. Primary KPI Cards Grid (Matches PushMyRank / Admin Style) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="size-4 rounded-full" />
            </div>
            <Skeleton className="h-8 w-28 rounded-lg" />
            <Skeleton className="h-3 w-36 rounded" />
          </div>
        ))}
      </div>

      {/* 3. Secondary Section / Table & Cards Container */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40 rounded-lg" />
          <Skeleton className="h-4 w-24 rounded-md" />
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <Skeleton className="h-4 w-36 rounded" />
            <Skeleton className="h-4 w-20 rounded" />
          </div>

          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between py-2.5 border-b border-slate-100/80 last:border-0"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-xl shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-48 rounded" />
                  <Skeleton className="h-3 w-32 rounded" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminSidebarSkeleton() {
  return (
    <aside className="sticky top-0 z-20 hidden h-screen shrink-0 select-none overflow-hidden border-r border-gray-200 bg-gray-50 lg:flex lg:w-72 lg:flex-col">
      <div className="flex shrink-0 items-center gap-2.5 px-4 pt-5 pb-4">
        <div className="size-9 shrink-0 animate-pulse rounded-xl bg-gray-200" />
        <div className="min-w-0 space-y-1.5">
          <div className="h-4 w-32 animate-pulse rounded bg-gray-200" />
          <div className="h-3 w-20 animate-pulse rounded bg-gray-200/70" />
        </div>
      </div>

      <div className="flex-1 space-y-1.5 overflow-hidden px-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <div key={i} className="h-9 animate-pulse rounded-lg bg-gray-200/60" />
        ))}
      </div>

      <div className="shrink-0 space-y-2 border-t border-gray-200 p-3">
        <div className="h-9 animate-pulse rounded-lg bg-gray-200/60" />
        <div className="h-11 animate-pulse rounded-lg bg-gray-200/60" />
      </div>
    </aside>
  );
}
