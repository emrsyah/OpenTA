import type { Metadata } from "next";
import { Suspense } from "react";
import { KoleksiPage } from "@/components/koleksi/koleksi-page";

export const metadata: Metadata = { title: "Koleksi" };

export default function Page() {
  return (
    // useSearchParams (?k=) needs a boundary; the page draws its own skeleton.
    <Suspense>
      <KoleksiPage />
    </Suspense>
  );
}
