"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import type * as React from "react";
import { OnboardingGate } from "@/components/onboarding/onboarding-gate";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { MobileTabBar } from "@/components/shell/mobile-tab-bar";
import { ShellProvider, useShell } from "@/components/shell/shell-context";
import { overlayClass } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * App shell (DESIGN.md "Shell"): sidebar 256px on `ground`; the work panel floats
 * 8px from the window (top, right, bottom) with radius 8 and the panel edge.
 * Hidden sidebar (desktop): the panel keeps the same 8px inset on the left too.
 * Phone/tablet (<768px): no sidebar column; the sections sit in a bottom tab bar and the
 * same sidebar (recent chats, MCP, account) opens as a drawer from the left.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ShellProvider>
      <ShellFrame>{children}</ShellFrame>
      <OnboardingGate />
    </ShellProvider>
  );
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const { collapsed, mobileOpen, setMobileOpen } = useShell();

  return (
    <div className="flex h-svh overflow-hidden bg-ground pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      {!collapsed && (
        <div className="hidden md:flex">
          <AppSidebar />
        </div>
      )}

      <main
        className={cn(
          "relative flex min-w-0 flex-1 flex-col overflow-hidden bg-panel",
          // Phone: the panel is the window (no float, no inset).
          "md:my-2 md:mr-2 md:rounded-lg md:shadow-panel",
          collapsed && "md:ml-2",
        )}
      >
        <div
          id="panel-scroll"
          className="flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          {children}
        </div>
        <MobileTabBar />
      </main>

      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay
            className={cn(
              overlayClass,
              "md:hidden data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 duration-200",
            )}
          />
          <DialogPrimitive.Content
            data-slot="nav-drawer-content"
            aria-describedby={undefined}
            className={cn(
              "fixed inset-y-0 left-0 z-50 flex max-w-[85vw] bg-ground shadow-modal outline-none md:hidden",
              "data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=open]:duration-320 data-[state=open]:ease-drawer",
              "data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=closed]:duration-200 data-[state=closed]:ease-snappy",
            )}
          >
            <DialogPrimitive.Title className="sr-only">
              Menu
            </DialogPrimitive.Title>
            <AppSidebar variant="drawer" />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
