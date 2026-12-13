"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import type * as React from "react";
import { XIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Board 05d modal: for a focused task. 620px (460 for a confirm, see alert-dialog), radius 8,
 * raised + ring + drop over the backdrop (30% light / 90% dark).
 * Structure: DialogHeader (20/20/16, title 16/24, close 28) · DialogBody (0/20/20) ·
 * DialogFooter (hairline, 12/20, Cancel left, confirm right, one primary).
 * Motion: in 240ms (16px rise, 4px blur, fade), out 200ms. Phone: bottom sheet, top corners 14.
 */
function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger(
  props: React.ComponentProps<typeof DialogPrimitive.Trigger>,
) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal(
  props: React.ComponentProps<typeof DialogPrimitive.Portal>,
) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose(
  props: React.ComponentProps<typeof DialogPrimitive.Close>,
) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

const overlayClass =
  "fixed inset-0 z-50 bg-backdrop data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-240 data-[state=closed]:duration-200 ease-snappy";

/** Shared modal surface + motion; also used by AlertDialog. */
const modalSurfaceClass = cn(
  "fixed z-50 flex flex-col bg-raised text-ink-12 shadow-modal outline-none",
  // Desktop: centred.
  "md:top-1/2 md:left-1/2 md:max-h-[calc(100dvh-4rem)] md:w-[calc(100%-2rem)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg",
  "md:data-[state=open]:animate-in md:data-[state=closed]:animate-out md:data-[state=open]:fade-in-0 md:data-[state=closed]:fade-out-0 md:data-[state=open]:slide-in-from-bottom-4 md:data-[state=open]:blur-in-4",
  "md:duration-240 md:data-[state=closed]:duration-200 md:ease-snappy",
  // Phone: bottom sheet, solid the whole way, up 320ms / down 200ms.
  "max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[90dvh] max-md:rounded-t-[14px]",
  "max-md:data-[state=open]:animate-in max-md:data-[state=closed]:animate-out max-md:data-[state=open]:slide-in-from-bottom max-md:data-[state=closed]:slide-out-to-bottom",
  "max-md:duration-320 max-md:data-[state=closed]:duration-200 max-md:ease-drawer",
);

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(overlayClass, className)}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  size = "default",
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  /** `wide`: the 900px, radius 12 onboarding modal; full screen on a phone. */
  size?: "default" | "confirm" | "wide";
  showCloseButton?: boolean;
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-size={size}
        className={cn(
          modalSurfaceClass,
          size === "confirm" && "md:max-w-115",
          size === "default" && "md:max-w-155",
          size === "wide" &&
            "md:max-w-225 md:rounded-xl max-md:top-0 max-md:max-h-none max-md:rounded-none",
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="focus-ring absolute top-4 right-4 inline-flex size-7 items-center justify-center rounded-md text-ink-11 transition-[color,background-color,scale] duration-150 ease-snappy hover:bg-control-hover hover:text-ink-12 motion-safe:active:scale-[0.94] max-md:hidden"
          >
            <XIcon className="size-3" />
            <span className="sr-only">Tutup</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-0.5 px-5 pt-5 pb-4 pr-14", className)}
      {...props}
    />
  );
}

function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pb-5",
        className,
      )}
      {...props}
    />
  );
}

/** Cancel left, confirm right. On a phone actions stack full width, confirm on top. */
function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex items-center justify-between gap-3 border-t-[0.5px] border-line px-5 py-3",
        "max-md:flex-col-reverse max-md:items-stretch max-md:gap-2 max-md:[&_button]:h-11",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-card-title font-medium text-ink-12", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-meta text-ink-10", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  modalSurfaceClass,
  overlayClass,
};
