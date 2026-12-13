import type { Metadata } from "next";
import { AkunPage } from "@/components/akun/akun-page";

export const metadata: Metadata = { title: "Akun" };

export default function Page() {
  return <AkunPage />;
}
