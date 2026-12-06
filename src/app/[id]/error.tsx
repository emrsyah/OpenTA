"use client";

import { RouteError } from "@/components/route-error";

export default function ChatError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      {...props}
      title="Percakapan ini gagal dimuat"
      description="Coba lagi, atau mulai pertanyaan baru dari Beranda."
    />
  );
}
