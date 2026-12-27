import { Suspense } from "react";

import { AdminShell } from "@/components/admin/admin-shell";
import { ShellSkeleton } from "@/components/admin/loading";

export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
