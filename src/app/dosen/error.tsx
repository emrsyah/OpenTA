"use client";

import { RouteError } from "@/components/route-error";

export default function DosenError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      {...props}
      title="Daftar dosen gagal dimuat"
      description="Koneksi terputus. Isian filtermu tetap tersimpan."
    />
  );
}
