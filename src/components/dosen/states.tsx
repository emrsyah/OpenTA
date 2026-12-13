"use client";

/** Loading and failed states of the Dosen screens, in their final layout. */
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { WarningCircleIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { TAP } from "./bits";

export function LoadFailed({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <EmptyState
      className="max-w-xl"
      icon={<WarningCircleIcon />}
      title={title}
      description={description}
      action={
        <Button
          variant="secondary"
          size="xs"
          className={TAP}
          disabled={pending}
          onClick={() => start(() => router.refresh())}
        >
          {pending && <Spinner className="size-3" />}
          Coba lagi
        </Button>
      }
    />
  );
}

function CardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card">
      <div className="flex items-start gap-3">
        <Skeleton className="size-9 rounded-full" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-48 max-w-full" />
          <Skeleton className="h-3 w-32" />
        </div>
        <Skeleton className="h-9 w-20" />
      </div>
      <div className="flex gap-1.5">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-5 w-36" />
      </div>
      <Skeleton className="h-3 w-3/4" />
      <div className="flex flex-col gap-1.5">
        <Skeleton className="h-3 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-7 w-16" />
      </div>
    </div>
  );
}

export function FinderSkeleton() {
  return (
    <div
      role="status"
      aria-label="Memuat dosen"
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]"
    >
      <div className="flex min-w-0 flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card"
            >
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-col gap-1.5">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-72 max-w-full" />
        </div>
        <div className="flex flex-col gap-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
      <div className="hidden flex-col gap-4 lg:flex">
        <div className="flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card">
          <Skeleton className="h-4 w-32" />
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <div className="flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-label="Memuat profil"
      className="flex flex-col gap-6"
    >
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-64 max-w-full" />
          <Skeleton className="h-3 w-40" />
        </div>
      </div>
      <Skeleton className="h-24 w-full rounded-lg" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-40 rounded-lg" />
      </div>
      <Skeleton className="h-96 rounded-lg" />
    </div>
  );
}
