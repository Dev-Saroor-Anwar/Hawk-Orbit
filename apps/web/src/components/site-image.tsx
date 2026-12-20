import { mediaUrl, type SiteImage as SiteImageData } from "@/lib/api";

import { PhotoPlaceholder } from "./photo-placeholder";

/**
 * Shows the image chosen in the admin panel for a fixed spot, or a labelled
 * placeholder until one is set.
 */
export function SiteImage({
  image,
  label,
  className = "",
  tone,
  priority = false,
}: {
  image: SiteImageData | undefined;
  label: string;
  className?: string;
  tone?: "sky" | "navy" | "sand";
  priority?: boolean;
}) {
  if (!image) return <PhotoPlaceholder label={label} tone={tone} className={className} />;

  return (
    <div className={`overflow-hidden rounded-2xl bg-sky-100 shadow-photo ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={mediaUrl(image.url) ?? ""}
        alt={image.alt_text || label}
        width={image.width}
        height={image.height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className="size-full object-cover"
      />
    </div>
  );
}
