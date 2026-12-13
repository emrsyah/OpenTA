"use client";

import { RouteError } from "@/components/route-error";
import { TopBar } from "@/components/shell/top-bar";

export default function DosenError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <TopBar>
        <span className="truncate text-body font-medium text-ink-12">
          Dosen pembimbing
        </span>
      </TopBar>
      <RouteError
        {...props}
        title="Halaman dosen gagal dimuat"
        description="Koneksi ke katalog terputus. Pencarianmu tetap di alamat halaman."
      />
    </>
  );
}
