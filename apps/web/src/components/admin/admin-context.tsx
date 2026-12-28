"use client";

import { createContext, useContext } from "react";

import type { Admin, AdminRole } from "@/lib/api";

/** From the one who may do most to the one who may do least. */
const order: AdminRole[] = ["owner", "manager", "editor"];

export const roleLabel: Record<AdminRole, string> = { owner: "Owner", manager: "Manager", editor: "Editor" };

export const roleHint: Record<AdminRole, string> = {
  owner: "Everything, including admin accounts and the activity log.",
  manager: "Everything except admin accounts and the activity log.",
  editor: "Courses, photos, albums, team members and site images. No students, applications or payments.",
};

/** Whether someone with ``role`` may do what ``needed`` may do. The API checks this too. */
export function roleAllows(role: AdminRole, needed: AdminRole): boolean {
  return order.indexOf(role) <= order.indexOf(needed);
}

type Value = { admin: Admin; setAdmin: (admin: Admin) => void };

export const AdminContext = createContext<Value | null>(null);

/** Who is signed in. For anything inside the admin panel. */
export function useAdmin(): Value {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdmin is for pages inside the admin panel.");
  return value;
}
