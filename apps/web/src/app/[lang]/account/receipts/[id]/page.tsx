import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/container";
import { ReceiptView } from "@/components/courses/receipt-view";
import { ReceiptSkeleton } from "@/components/page-skeletons";
import { contentFor } from "@/content";
import { getLocale } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { courseText } = contentFor(await getLocale());
  return { title: courseText.receipt.title, robots: { index: false, follow: false } };
}

async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const { courseText, site } = contentFor(locale);
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  return <ReceiptView id={id} locale={locale} t={courseText} site={{ name: site.name, email: site.email }} />;
}

export default async function ReceiptPage({ params }: PageProps<"/[lang]/account/receipts/[id]">) {
  const { courseText } = contentFor(await getLocale());
  return (
    <section className="bg-sky-50/60 print:bg-white">
      <Container className="py-12 sm:py-16 print:p-0">
        <Suspense fallback={<ReceiptSkeleton label={courseText.receipt.loading} />}>
          <Receipt params={params} />
        </Suspense>
      </Container>
    </section>
  );
}
