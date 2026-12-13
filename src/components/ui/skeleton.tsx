import { cn } from "@/lib/utils";

/**
 * Board 05e (usulan): only when the shape of the content is known (list rows, cards).
 * Well bars the same size as the real content so nothing jumps when data arrives.
 * A slow opacity pulse; static under reduced motion.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn(
        "animate-pulse rounded-full bg-well motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
