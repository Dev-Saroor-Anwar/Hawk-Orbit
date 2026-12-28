import type { Metadata } from "next";

import { StudentList } from "@/components/admin/student-list";

export const metadata: Metadata = { title: "Students" };

export default function AdminStudentsPage() {
  return <StudentList />;
}
