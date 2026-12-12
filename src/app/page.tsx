import type { Metadata } from "next";
import { Suspense } from "react";
import { HomePage } from "./home-client";

export const metadata: Metadata = {
  title: "OpenTA: cari referensi TA Telkom University",
  description:
    "Tanya katalog TA alumni Telkom University dan dapatkan jawaban bersitasi, dosen pembimbing yang cocok, dan celah riset.",
};

export default function Home() {
  return (
    <Suspense>
      <HomePage />
    </Suspense>
  );
}
