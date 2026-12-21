import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EditCourse } from "@/components/admin/courses/edit-course";

export const metadata: Metadata = { title: "Edit course" };

async function EditFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const courseId = Number(id);
  if (!Number.isInteger(courseId) || courseId <= 0) notFound();
  return <EditCourse id={courseId} />;
}

export default function EditCoursePage({ params }: PageProps<"/admin/courses/[id]">) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-4xl text-ink-muted">Loading…</p>}>
      <EditFromParams params={params} />
    </Suspense>
  );
}
