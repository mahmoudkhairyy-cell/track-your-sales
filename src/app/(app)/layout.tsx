import { HomeSkeleton } from "@/components/Skeleton";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";

export default function AppGroupLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="mx-auto min-h-[60vh] w-full max-w-6xl bg-[#fffaf5] p-4"><HomeSkeleton label="بيحمّل Track Your Sales" /></div>}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
