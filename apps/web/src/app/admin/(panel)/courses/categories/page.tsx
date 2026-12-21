import type { Metadata } from "next";

import { CourseCategoriesAdmin } from "@/components/admin/courses/course-categories-admin";

export const metadata: Metadata = { title: "Course categories" };

export default function CourseCategoriesPage() {
  return <CourseCategoriesAdmin />;
}
