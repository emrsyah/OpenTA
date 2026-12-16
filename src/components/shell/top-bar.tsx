"use client";

import type * as React from "react";
import { ListIcon, SidebarSimpleIcon } from "@/components/icons";
import { useShell } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Each page owns its top bar (Beranda screens: 64px, padding 0/24, actions on the right).
 * The leading slot holds the shell's own control: "open menu" on phone/tablet,
 * "show sidebar" on desktop when the sidebar is hidden. Sticks to the top of the panel,
 * with a hairline under it so content scrolling beneath has an edge.
 */
export function TopBar({
  children,
  actions,
  className,
}: {
  /** Left side: breadcrumb or page title. */
  children?: React.ReactNode;
  /** Right side: page actions (ghost, secondary, 36px icon buttons). */
  actions?: React.ReactNode;
  className?: string;
}) {
  const { collapsed, toggleCollapsed, setMobileOpen } = useShell();

  return (
    <header
      data-slot="top-bar"
      className={cn(
        "sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 border-b-[0.5px] border-line bg-panel px-5 md:px-6",
        className,
      )}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        className="-ml-2.5 text-ink-10 max-md:size-11 md:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Buka menu"
      >
        <ListIcon className="size-5" />
      </Button>
      {collapsed && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="-ml-1.5 hidden text-ink-10 md:inline-flex"
          onClick={toggleCollapsed}
          aria-label="Tampilkan sidebar"
        >
          <SidebarSimpleIcon className="size-[17px]" />
        </Button>
      )}
      <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
      {actions && (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      )}
    </header>
  );
}
