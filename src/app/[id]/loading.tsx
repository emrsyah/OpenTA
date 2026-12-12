/** Conversation loading: the thread's shape (question bubble, answer card), no spinner text. */
export default function Loading() {
  return (
    <div className="flex flex-1 flex-col" role="status" aria-busy>
      <span className="sr-only">Memuat percakapan…</span>
      <div className="h-16 shrink-0" />
      <div className="mx-auto flex w-full max-w-190 flex-col gap-6 px-5 pt-4 md:px-0">
        <div className="h-11 w-2/3 max-w-117 self-end rounded-xl bg-well motion-safe:animate-pulse" />
        <div className="h-4 w-1/2 rounded-sm bg-well motion-safe:animate-pulse" />
        <div className="h-8 w-4/5 rounded-md bg-well motion-safe:animate-pulse" />
        <div className="h-40 rounded-lg bg-well motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
