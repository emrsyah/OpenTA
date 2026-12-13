"use client";

import { Dialog as SheetPrimitive } from "radix-ui";
import type * as React from "react";
import { XIcon } from "@/components/icons";

import { cn } from "@/lib/utils";

/**
 * Board 05d side sheet: 420px from the right to see detail without leaving a list
 * (TA preview, matrix cell detail). Modal structure on the overlay surface, no dimming.
 * Header 16/16/12/20 · body 0/20/16 · footer hairline 12/20 (one primary at most).
 * Motion: in 320ms, out 200ms, solid the whole way. Phone: bottom sheet.
 */
function Sheet(props: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger(
  props: React.ComponentProps<typeof SheetPrimitive.Trigger>,
) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose(props: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal(
  props: React.ComponentProps<typeof SheetPrimitive.Portal>,
) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

/** Transparent: catches outside clicks without dimming the list behind it. */
function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn("fixed inset-0 z-50 max-md:bg-backdrop", className)}
      {...props}
    />
  );
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "right" | "left";
  showCloseButton?: boolean;
}) {
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          "fixed z-50 flex flex-col bg-raised text-ink-12 shadow-modal outline-none",
          "data-[state=open]:animate-in data-[state=closed]:animate-out ease-drawer data-[state=open]:duration-320 data-[state=closed]:duration-200",
          "md:inset-y-0 md:w-105",
          side === "right"
            ? "md:right-0 md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right"
            : "md:left-0 md:data-[state=open]:slide-in-from-left md:data-[state=closed]:slide-out-to-left",
          "max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[90dvh] max-md:rounded-t-[14px] max-md:data-[state=open]:slide-in-from-bottom max-md:data-[state=closed]:slide-out-to-bottom",
          "motion-reduce:data-[state=open]:fade-in-0 motion-reduce:data-[state=closed]:fade-out-0",
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close className="focus-ring absolute top-4 right-4 inline-flex size-7 items-center justify-center rounded-md text-ink-11 transition-[color,background-color,scale] duration-150 ease-snappy hover:bg-control-hover hover:text-ink-12 motion-safe:active:scale-[0.94]">
            <XIcon className="size-3" />
            <span className="sr-only">Tutup</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 pt-4 pr-14 pb-3 pl-5", className)}
      {...props}
    />
  );
}

function SheetBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-body"
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pb-4",
        className,
      )}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        "mt-auto flex items-center justify-end gap-2 border-t-[0.5px] border-line px-5 py-3",
        className,
      )}
      {...props}
    />
  );
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-card-title font-medium text-ink-12", className)}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-meta text-ink-10", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
};
