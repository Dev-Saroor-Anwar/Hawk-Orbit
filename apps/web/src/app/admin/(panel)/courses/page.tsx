import type { Metadata } from "next";

import { CoursesAdmin } from "@/components/admin/courses/courses-admin";

export const metadata: Metadata = { title: "Courses" };

export default function CoursesPage() {
  return <CoursesAdmin />;
}
