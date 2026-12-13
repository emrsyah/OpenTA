import Link from "next/link";
import { UserIcon } from "@/components/icons";
import { TopBar } from "@/components/shell/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function LecturerNotFound() {
  return (
    <>
      <TopBar>
        <Breadcrumb
          items={[
            { label: "Dosen pembimbing", href: "/dosen" },
            { label: "Tidak ditemukan" },
          ]}
        />
      </TopBar>
      <div className="flex-1 px-5 pt-4 pb-10 md:px-8 md:pt-6">
        <div className="mx-auto w-full max-w-310">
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
        </div>
      </div>
    </>
  );
}
