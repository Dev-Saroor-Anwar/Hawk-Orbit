"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";

import { Container } from "@/components/container";
import { Outage } from "@/components/outage";
import { defaultLocale, hasLocale } from "@/i18n/config";

/** Shown inside the site's header and footer when a page can't be put together, usually because the API is down. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { lang } = useParams<{ lang?: string }>();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <Container className="py-20">
      <Outage locale={lang && hasLocale(lang) ? lang : defaultLocale} heading="h1" onRetry={retry} />
    </Container>
  );
}
