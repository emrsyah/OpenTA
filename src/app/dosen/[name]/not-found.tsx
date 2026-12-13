import Link from "next/link";
import { UserIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function LecturerNotFound() {
  return (
    <EmptyState
      className="max-w-xl"
      icon={<UserIcon />}
      title="Dosen ini tidak ada di katalog"
      description="Namanya mungkin ditulis lain. Cari lewat topik atau nama di halaman Dosen pembimbing."
      action={
        <Button
          variant="secondary"
          size="xs"
          className="max-md:min-h-11"
          asChild
        >
          <Link href="/dosen">Cari dosen</Link>
        </Button>
      }
    />
  );
}
