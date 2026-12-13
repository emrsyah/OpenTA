import Link from "next/link";
import { FileMagnifyingGlassIcon } from "@/components/icons";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function PaperNotFound() {
  return (
    <>
      <TopBar>
        <Breadcrumb
          items={[
            { label: "Jelajah", href: "/jelajah" },
            { label: "Tidak ditemukan" },
          ]}
        />
      </TopBar>
      <div className="flex flex-1 items-start justify-center px-5 py-16 md:px-8">
        <EmptyState
          className="w-full max-w-110"
          icon={<FileMagnifyingGlassIcon />}
          title="TA ini tidak ada di katalog"
          description="Tautannya mungkin salah ketik atau datanya sudah dihapus dari katalog."
          action={
            <Button asChild variant="secondary" size="xs">
              <Link href="/jelajah">Kembali ke Jelajah</Link>
            </Button>
          }
        />
      </div>
    </>
  );
}
