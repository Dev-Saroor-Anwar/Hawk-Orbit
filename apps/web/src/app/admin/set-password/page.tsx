import type { Metadata } from "next";

import { SetPassword } from "@/components/admin/set-password";

export const metadata: Metadata = { title: "Choose your password", referrer: "no-referrer" };

export default function AdminSetPasswordPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <SetPassword />
    </main>
  );
}
