import { notFound } from "next/navigation";
import { TopBar } from "@/components/shell/top-bar";
import { UiShowcase } from "./showcase";

/** Component directory for visual checks against pen boards 05a–05e. Dev only. */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <TopBar />
      <UiShowcase />
    </>
  );
}
