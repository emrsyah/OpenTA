import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";

const ROWS = 6;

/** First load only: later filter changes keep the list on screen (dimmed) instead. */
export default function Loading() {
  return (
    <>
      <TopBar>
        <Breadcrumb items={[{ label: "Jelajah" }]} />
      </TopBar>
      <div
        className="@container flex-1 px-5 pt-4 pb-10 md:px-6 md:pt-6"
        role="status"
        aria-busy
        aria-label="Memuat katalog"
      >
        <div className="grid items-start gap-6 @min-[760px]:grid-cols-[232px_minmax(0,1fr)] @min-[1100px]:grid-cols-[232px_minmax(0,1fr)_400px]">
          <div className="hidden flex-col gap-6 pt-1 @min-[760px]:flex">
            {[4, 0, 6].map((n, g) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder groups
              <div key={g} className="flex flex-col gap-2.5">
                <Skeleton className="h-3 w-16" />
                {n === 0 ? (
                  <Skeleton className="h-11 w-full rounded-md" />
                ) : (
                  Array.from({ length: n }, (_, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
                    <Skeleton key={i} className="h-4 w-full" />
                  ))
                )}
              </div>
            ))}
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Skeleton className="h-10 w-full rounded-md" />
            <Skeleton className="h-4 w-36" />
            <div className="h-24 rounded-lg bg-raised shadow-raised" />
            <div className="flex flex-col gap-0.5">
              {Array.from({ length: ROWS }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
                <div key={i} className="flex flex-col gap-2 py-3">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <div className="flex gap-1.5">
                    <Skeleton className="h-6 w-24 rounded-md" />
                    <Skeleton className="h-6 w-20 rounded-md" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="hidden h-[calc(100svh-6rem)] rounded-lg bg-raised p-5 shadow-card @min-[1100px]:flex @min-[1100px]:flex-col @min-[1100px]:gap-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="mt-3 h-20 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </>
  );
}
