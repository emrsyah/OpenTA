"use client";

import { RouteError } from "@/components/route-error";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";

export default function JelajahError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <TopBar>
        <Breadcrumb items={[{ label: "Jelajah" }]} />
      </TopBar>
      <RouteError
        {...props}
        title="Katalog gagal dimuat"
        description="Koneksi ke katalog terputus. Pencarian dan filtermu tetap ada di alamat halaman."
      />
    </>
  );
}
