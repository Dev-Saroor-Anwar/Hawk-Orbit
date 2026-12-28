import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FormSkeleton } from "@/components/admin/loading";
import { StudentDetail } from "@/components/admin/student-detail";

export const metadata: Metadata = { title: "Student" };

async function StudentFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const studentId = Number(id);
  if (!Number.isInteger(studentId) || studentId <= 0) notFound();
  return <StudentDetail id={studentId} />;
}

export default function AdminStudentPage({ params }: PageProps<"/admin/students/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton label="Loading student…" width="max-w-4xl" />}>
      <StudentFromParams params={params} />
    </Suspense>
  );
}
