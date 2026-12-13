import { TopBar } from "@/components/shell/top-bar";

/**
 * Temporary bar for pages not yet rebuilt on the new design (section 4 of the TODO).
 * Not sticky: some of those pages pin their own header to the top. Remove per page
 * when its feature ships with a real top bar.
 */
export function LegacyTopBar() {
  return <TopBar className="relative" />;
}
