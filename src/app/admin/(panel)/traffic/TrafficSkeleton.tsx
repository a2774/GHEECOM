import { Skeleton } from "@/components/ui/skeleton";

const card = "rounded-2xl border border-gray-200 bg-white";

/** The shape of the Traffic page while its numbers load. */
export function TrafficSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading traffic">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-48 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-10 w-full rounded-xl sm:w-96" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className={`${card} space-y-4 p-5`}>
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-9 rounded-lg" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className={`${card} p-6 xl:col-span-2`}>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-6 h-64 w-full" />
        </div>
        <div className={`${card} space-y-5 p-5`}>
          <Skeleton className="h-5 w-44" />
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-8 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
