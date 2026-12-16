import { notFound } from "next/navigation";
import { TopBar } from "@/components/shell/top-bar";
import { GenuiReplay } from "./replay";

/**
 * Dev only: a generated answer page (OpenUI Lang) over a fixed paper set, replayed as if
 * streamed, with no catalog or model. For visual and interaction checks of the blocks.
 */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <TopBar />
      <GenuiReplay />
    </>
  );
}
