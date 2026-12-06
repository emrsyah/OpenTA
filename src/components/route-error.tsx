"use client";

import { useEffect } from "react";
import { ArrowsClockwiseIcon, WarningCircleIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Shared route error boundary body (DESIGN.md "Kosong / gagal muat"): the empty-state
 * layout, two lines, one secondary "Coba lagi". Never a raw error message to the user.
 */
export function RouteError({
  error,
  reset,
  title = "Halaman ini gagal dimuat",
  description = "Koneksi atau server sedang bermasalah. Isianmu tidak hilang.",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
}) {
  useEffect(() => {
    console.error("Route error:", error);
  }, [error]);

  return (
    <div className="flex flex-1 items-start justify-center px-5 py-16 md:px-8">
      <EmptyState
        className="w-full max-w-110"
        icon={<WarningCircleIcon />}
        title={title}
        description={description}
        action={
          <Button variant="secondary" size="xs" onClick={reset}>
            <ArrowsClockwiseIcon />
            Coba lagi
          </Button>
        }
      />
    </div>
  );
}
