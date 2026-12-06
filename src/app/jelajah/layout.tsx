import { LegacyTopBar } from "@/components/shell/legacy-top-bar";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LegacyTopBar />
      {children}
    </>
  );
}
