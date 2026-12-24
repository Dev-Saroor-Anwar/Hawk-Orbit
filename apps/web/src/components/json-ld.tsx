/** Structured data for search engines, as a JSON-LD script tag. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  // Escape "<" so text from the admin panel can't close the script tag.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
