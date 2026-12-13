import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function CardSkeleton({
  lines,
  className,
}: {
  lines: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg bg-raised p-5 shadow-card",
        className,
      )}
    >
      <Skeleton className="h-4 w-28" />
      {Array.from({ length: lines }, (_, i) => `line-${i}`).map((id, i) => (
        <Skeleton
          key={id}
          className={i === lines - 1 ? "h-3.5 w-3/5" : "h-3.5 w-full"}
        />
      ))}
    </div>
  );
}

export default function Loading() {
  return (
    <>
      <TopBar>
        <Breadcrumb
          items={[{ label: "Jelajah", href: "/jelajah" }, { label: "Memuat…" }]}
        />
      </TopBar>
      <div
        className="mx-auto grid w-full max-w-290 gap-6 px-5 pt-2 pb-12 md:px-8 lg:grid-cols-[minmax(0,1fr)_340px]"
        role="status"
        aria-busy
        aria-label="Memuat detail TA"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-5.5 w-32" />
            <Skeleton className="h-7 w-full" />
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-48" />
            <div className="flex gap-2 pt-1">
              <Skeleton className="h-9 w-32 rounded-md" />
              <Skeleton className="h-9 w-24 rounded-md" />
            </div>
          </div>
          <div className="h-24 rounded-lg bg-raised shadow-card" />
          <CardSkeleton lines={7} />
        </div>
        <div className="flex flex-col gap-5">
          <CardSkeleton lines={3} />
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
        </div>
      </div>
    </>
  );
}
