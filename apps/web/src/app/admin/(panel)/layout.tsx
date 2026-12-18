import { Suspense } from "react";

import { AdminShell } from "@/components/admin/admin-shell";

function Loading() {
  return (
    <main className="flex flex-1 items-center justify-center p-8" aria-busy="true">
      <p className="text-ink-muted">Loading…</p>
    </main>
  );
}

export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<Loading />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
