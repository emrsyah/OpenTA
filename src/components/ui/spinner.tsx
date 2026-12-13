import { CircleNotchIcon, type IconProps } from "@/components/icons";

import { cn } from "@/lib/utils";

/**
 * Board 05e: 14–16px spinner for work without a count, next to a word ("Mengisi…").
 * In a button the label swaps in place: spinner + "Menyimpan…".
 */
function Spinner({ className, ...props }: IconProps) {
  return (
    <CircleNotchIcon
      role="status"
      aria-label="Memuat"
      className={cn(
        "size-3.5 animate-spin motion-reduce:animate-[spin_1.5s_linear_infinite]",
        className,
      )}
      {...props}
    />
  );
}

export { Spinner };
