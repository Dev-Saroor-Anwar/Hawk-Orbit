import type { Metadata } from "next";

import { MyAccount } from "@/components/admin/my-account";

export const metadata: Metadata = { title: "My account" };

export default function AdminMyAccountPage() {
  return <MyAccount />;
}
