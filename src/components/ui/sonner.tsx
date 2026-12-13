"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  CheckCircleIcon,
  CircleNotchIcon,
  InfoIcon,
  WarningCircleIcon,
} from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Board 05e (usulan) toast: only for a result the user can't see on screen (saved from a menu,
 * export finished). Never for copy. One at a time, bottom centre, a 36px pill:
 * status tint + its ink + edge from its own colour; neutral = raised overlay.
 * Icon 16 filled, text 14/500, optional ghost action ("Lihat", "Urungkan").
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position="bottom-center"
      visibleToasts={1}
      className="toaster group"
      icons={{
        success: <CheckCircleIcon weight="fill" className="size-4" />,
        info: <InfoIcon weight="fill" className="size-4" />,
        warning: <WarningCircleIcon weight="fill" className="size-4" />,
        error: <WarningCircleIcon weight="fill" className="size-4" />,
        loading: <CircleNotchIcon className="size-4 animate-spin" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          // Sonner adds `default` to every toast, so the type styles key off data-type here
          // instead (the attribute variant outranks the neutral base). Sonner's own CSS is
          // unlayered and pins the toast to left:0 of its 356px list, so centring needs `!`.
          toast: cn(
            "flex h-9 w-fit max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full pr-1.5 pl-3.5 text-body font-medium",
            "inset-x-0! mx-auto!",
            "bg-raised text-ink-12 shadow-menu",
            "data-[type=success]:status-edge data-[type=success]:bg-success-tint data-[type=success]:text-success-ink",
            "data-[type=warning]:status-edge data-[type=warning]:bg-warning-tint data-[type=warning]:text-warning-ink",
            "data-[type=error]:status-edge data-[type=error]:bg-danger-tint data-[type=error]:text-danger-ink",
          ),
          icon: "flex size-4 shrink-0 items-center justify-center",
          content: "min-w-0 flex-1 truncate pr-2",
          title: "truncate",
          description: "hidden",
          actionButton:
            "focus-ring h-[26px] shrink-0 rounded-full px-2.5 text-meta font-medium text-ink-12 transition-colors duration-150 ease-snappy hover:bg-control-hover",
          cancelButton:
            "focus-ring h-[26px] shrink-0 rounded-full px-2.5 text-meta font-medium text-ink-11 transition-colors duration-150 ease-snappy hover:bg-control-hover",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
