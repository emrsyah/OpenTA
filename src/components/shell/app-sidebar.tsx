"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useState } from "react";
import { toast } from "sonner";
import { GoogleSsoButton } from "@/components/auth/google-sso-button";
import { FeedbackDialog } from "@/components/feedback-dialog";
import {
  ChatCenteredTextIcon,
  DotsThreeIcon,
  SidebarSimpleIcon,
  SignOutIcon,
  TrashIcon,
  UserCircleIcon,
} from "@/components/icons";
import { SidebarQuota } from "@/components/quota/quota";
import { useShell } from "@/components/shell/shell-context";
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
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  initials,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useConversations } from "@/hooks/use-conversations";
import { authClient } from "@/lib/auth/client";
import { isNavActive, type NavItem, primaryNav, secondaryNav } from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * Sidebar from the Beranda screens: 256px on `ground`, padding 20/16, sections 20px apart.
 * Brand row → primary nav → recent chats (fills the free space, scrolls) → Integrasi MCP,
 * today's question quota + user row.
 */
export function AppSidebar({
  variant = "desktop",
}: {
  variant?: "desktop" | "drawer";
}) {
  const { toggleCollapsed } = useShell();
  const { data: session, isPending } = authClient.useSession();

  return (
    <nav
      aria-label="Navigasi utama"
      className="flex h-full w-64 shrink-0 flex-col gap-5 px-4 py-5"
    >
      <div className="flex items-center justify-between px-2 py-1">
        <Link
          href="/"
          className="focus-ring flex items-center gap-2 rounded-md"
          aria-label="OpenTA, ke Beranda"
        >
          <Image
            src="/brand/owl-logo-provisional.png"
            alt=""
            width={30}
            height={30}
            priority
            className="size-7.5 rounded-lg shadow-[0_0_0_0.5px_var(--ota-logo-edge)]"
          />
          <span className="text-[18px] leading-6 font-medium text-ink-12">
            OpenTA
          </span>
        </Link>
        {variant === "desktop" && (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapsed}
            aria-label="Sembunyikan sidebar"
            className="text-ink-9"
          >
            <SidebarSimpleIcon className="size-[17px]" />
          </Button>
        )}
      </div>

      <NavList items={primaryNav} />

      {isPending || session?.user ? (
        <RecentChats />
      ) : (
        <div className="flex-1" />
      )}

      <div className="flex flex-col gap-2">
        <NavList items={secondaryNav} />
        <SidebarQuota />
        <UserRow />
      </div>
    </nav>
  );
}

function NavList({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const visible = items.filter((i) => i.ready);
  if (visible.length === 0) return null;

  return (
    <ul className="flex flex-col gap-0.5">
      {visible.map((item) => {
        const active = isNavActive(item, pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "focus-ring group/nav flex h-9 items-center pointer-coarse:h-11 gap-3 rounded-[10px] px-3 text-row font-medium transition-colors duration-150 ease-snappy",
                active
                  ? "bg-nav-active text-brand-ink"
                  : "text-ink-11 pointer-fine:hover:bg-nav-active/60 pointer-fine:hover:text-ink-12",
              )}
            >
              <item.icon
                weight="fill"
                className={cn(
                  "size-5 shrink-0",
                  active ? "text-brand" : "text-ink-9",
                )}
              />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function RecentChats() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    conversations,
    isLoading,
    hasMore,
    isLoadingMore,
    loadMore,
    removeConversation,
  } = useConversations();
  const [toDelete, setToDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const activeId = pathname.split("/")[1];

  const handleDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/conversations/${toDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(String(res.status));
      removeConversation(toDelete.id);
      if (activeId === toDelete.id) router.push("/");
      setToDelete(null);
    } catch (error) {
      console.error("Failed to delete conversation:", error);
      toast.error("Percakapan gagal dihapus, coba lagi");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section
      aria-labelledby="recent-heading"
      className="flex min-h-0 flex-1 flex-col"
    >
      <h2 id="recent-heading" className="px-3 text-meta font-medium text-ink-9">
        Percakapan terakhir
      </h2>
      <div className="no-scrollbar -mx-1 mt-1.5 min-h-0 flex-1 overflow-y-auto px-1">
        {isLoading && conversations.length === 0 ? (
          <div className="flex flex-col gap-3 px-3 py-2">
            <span className="sr-only">Memuat percakapan</span>
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-3 py-1 text-meta text-ink-10">
            Belum ada percakapan. Pertanyaanmu nanti muncul di sini.
          </p>
        ) : (
          <ul className="flex flex-col">
            {conversations.map((c) => {
              const active = activeId === c.id;
              return (
                <li key={c.id} className="group/row relative">
                  <Link
                    href={`/${c.id}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "focus-ring flex h-9 items-center rounded-lg pr-9 pl-3 text-body pointer-coarse:h-11 pointer-coarse:text-row transition-colors duration-150 ease-snappy",
                      active
                        ? "bg-nav-active text-ink-12"
                        : "text-ink-11 pointer-fine:hover:bg-nav-active/60 pointer-fine:hover:text-ink-12",
                    )}
                  >
                    {c.title === null ? (
                      <Skeleton className="h-3 w-3/4" />
                    ) : (
                      <span className="truncate">{c.title}</span>
                    )}
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-2xs"
                        aria-label={`Aksi untuk ${c.title ?? "percakapan"}`}
                        className={cn(
                          "absolute top-1.5 right-1.5 text-ink-10",
                          // Always reachable by touch and keyboard; on a mouse it appears on row hover.
                          "pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100",
                        )}
                      >
                        <DotsThreeIcon className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="min-w-44">
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() =>
                          setToDelete({ id: c.id, title: c.title ?? "" })
                        }
                      >
                        <TrashIcon />
                        Hapus percakapan
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        )}
        {hasMore && (
          <Button
            variant="ghost"
            size="xs"
            className="mt-1 w-full text-ink-10"
            onClick={loadMore}
            disabled={isLoadingMore}
          >
            {isLoadingMore ? (
              <>
                <Spinner /> Memuat…
              </>
            ) : (
              "Muat lagi"
            )}
          </Button>
        )}
      </div>

      <AlertDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus percakapan ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.title ? `“${toDelete.title}” ` : "Percakapan ini "}
              beserta jawabannya hilang dan tidak bisa dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
            >
              {isDeleting ? (
                <>
                  <Spinner /> Menghapus…
                </>
              ) : (
                "Hapus percakapan"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function UserRow() {
  const { data: session, isPending } = authClient.useSession();
  const { theme, setTheme } = useTheme();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  if (isPending) {
    return (
      <div className="flex items-center gap-2.5 border-t-[0.5px] border-line px-2 pt-3 pb-1">
        <Skeleton className="size-[34px] shrink-0" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    );
  }

  const user = session?.user;

  return (
    <div className="border-t-[0.5px] border-line pt-2">
      {user ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2 py-2.5 text-left transition-colors duration-150 ease-snappy pointer-fine:hover:bg-nav-active/60 data-[state=open]:bg-nav-active"
            >
              <Avatar className="size-[34px]">
                {user.image && <AvatarImage src={user.image} alt="" />}
                <AvatarFallback className="text-tag">
                  {initials(user.name || user.email || "?")}
                </AvatarFallback>
              </Avatar>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-body font-medium text-ink-12">
                  {user.name || "Akun"}
                </span>
                {user.email && (
                  <span className="truncate text-meta text-ink-10">
                    {user.email}
                  </span>
                )}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="start"
            className="w-(--radix-dropdown-menu-trigger-width)"
          >
            <DropdownMenuItem asChild>
              <Link href="/akun">
                <UserCircleIcon />
                Akun dan profil
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Tema</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={theme ?? "system"}
              onValueChange={setTheme}
            >
              <DropdownMenuRadioItem value="light">
                Terang
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">Gelap</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                Ikuti sistem
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setFeedbackOpen(true)}>
              <ChatCenteredTextIcon />
              Kirim masukan
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={async () => {
                await authClient.signOut();
                window.location.href = "/";
              }}
            >
              <SignOutIcon />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex flex-col gap-1 pt-1">
          <GoogleSsoButton />
          <Button
            variant="ghost"
            size="sm"
            className="justify-start text-ink-11"
            onClick={() => setFeedbackOpen(true)}
          >
            <ChatCenteredTextIcon />
            Kirim masukan
          </Button>
        </div>
      )}
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </div>
  );
}
