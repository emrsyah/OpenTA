"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DotsThreeIcon, TrashIcon } from "@/components/icons";
import { TopBar } from "@/components/shell/top-bar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Decision } from "@/db/schema/review";
import type { ReviewView } from "@/lib/review/projects";
import type { Tab } from "@/lib/review/shared";
import { savedAgo } from "./labels";
import { Matriks } from "./matriks";
import { Ringkasan } from "./ringkasan";
import { Saring } from "./saring";
import { Sintesis } from "./sintesis";
import { countsOf, useReview } from "./use-review";

export function ReviewWorkspace({
  initial,
  initialTab,
}: {
  initial: ReviewView;
  initialTab: Tab;
}) {
  const { review, screen, screenNote, retryScreen, decide } =
    useReview(initial);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [filter, setFilter] = useState<Decision>("pending");
  const counts = countsOf(review);
  const includedKey = review.items
    .filter((i) => i.decision === "include")
    .map((i) => i.paper.id)
    .join(",");

  // The tab lives in the URL so reload and back keep it, without a navigation.
  const selectTab = (next: Tab) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };

  // Matriks and Sintesis start empty: their way out is the queue still to decide.
  const openQueue = () => {
    setFilter("pending");
    selectTab("saring");
  };

  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <>
      <TopBar
        actions={
          <>
            <span className="text-meta text-ink-10 max-sm:hidden">
              {now ? `Tersimpan · ${savedAgo(review.updatedAt, now)}` : null}
            </span>
            <ProjectMenu id={review.id} title={review.title} />
          </>
        }
      >
        <Breadcrumb
          items={[
            { label: "Literatur review", href: "/literatur-review" },
            { label: review.title },
          ]}
        />
      </TopBar>

      <Tabs
        value={tab}
        onValueChange={(v) => selectTab(v as Tab)}
        className="min-h-0 flex-1"
      >
        <div className="px-5 md:px-6">
          <div className="flex w-full max-w-300 flex-col gap-1.5 pt-2">
            <h1 className="text-section font-medium text-ink-12 text-pretty">
              {review.question}
            </h1>
            <p className="text-meta text-ink-10">
              {counts.total} paper ditemukan dari katalog TA ·{" "}
              {review.criteria.length} kriteria
            </p>
            <TabsList className="mt-3">
              <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
              <TabsTrigger
                value="saring"
                count={counts.pending > 0 ? counts.pending : undefined}
              >
                Saring
              </TabsTrigger>
              <TabsTrigger
                value="matriks"
                count={counts.include > 0 ? counts.include : undefined}
              >
                Matriks
              </TabsTrigger>
              <TabsTrigger value="sintesis">Sintesis</TabsTrigger>
            </TabsList>
          </div>
        </div>

        <TabsContent
          value="ringkasan"
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <Ringkasan
            review={review}
            screen={screen}
            screenNote={screenNote}
            onRetry={retryScreen}
            onOpen={(next) => {
              if (next) setFilter(next);
              selectTab("saring");
            }}
            onTab={selectTab}
          />
        </TabsContent>
        <TabsContent value="saring" className="flex min-h-0 flex-1">
          <Saring
            review={review}
            screen={screen}
            screenNote={screenNote}
            onRetry={retryScreen}
            onDecide={decide}
            filter={filter}
            onFilter={setFilter}
          />
        </TabsContent>
        <TabsContent value="matriks" className="flex min-h-0 flex-1 flex-col">
          {tab === "matriks" && (
            <Matriks
              projectId={review.id}
              includedKey={includedKey}
              includedCount={counts.include}
              onOpenSaring={openQueue}
            />
          )}
        </TabsContent>
        <TabsContent
          value="sintesis"
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {tab === "sintesis" && (
            <Sintesis
              projectId={review.id}
              includedKey={includedKey}
              onOpenSaring={openQueue}
            />
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

function ProjectMenu({ id, title }: { id: number; title: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    setBusy(true);
    setFailed(false);
    const res = await fetch(`/api/review/${id}`, { method: "DELETE" }).catch(
      () => null,
    );
    if (res?.ok) {
      router.push("/literatur-review");
      router.refresh();
      return;
    }
    setBusy(false);
    setFailed(true);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Menu proyek">
            <DotsThreeIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            className="text-danger-ink"
            onSelect={() => setConfirm(true)}
          >
            <TrashIcon />
            Hapus proyek
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus proyek ini?</AlertDialogTitle>
            <AlertDialogDescription>
              “{title}” beserta kriteria dan semua keputusan saringnya akan
              dihapus. Tindakan ini tidak bisa dibatalkan.
              {failed && " Proyek belum terhapus, coba lagi."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void remove();
              }}
            >
              {busy ? "Menghapus…" : "Hapus proyek"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
