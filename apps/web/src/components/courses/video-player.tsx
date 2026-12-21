"use client";

import type { Video } from "@/lib/api";

/** Plays a lesson's video: an embedded YouTube, Vimeo or Google Drive player, or a plain video file. */
export function VideoPlayer({
  video,
  title,
  fallback,
  onEnded,
}: {
  video: Video;
  title: string;
  fallback: string;
  /** Called when a video file plays to the end. Embedded players don't report this. */
  onEnded?: () => void;
}) {
  return (
    <div className="aspect-video w-full overflow-hidden rounded-2xl bg-navy-950 shadow-photo">
      {video.provider === "file" ? (
        <video key={video.embed_url} src={video.embed_url} controls playsInline preload="metadata" onEnded={onEnded} className="size-full" aria-label={title}>
          {fallback}
        </video>
      ) : (
        <iframe
          key={video.embed_url}
          src={video.embed_url}
          title={title}
          className="size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
        />
      )}
    </div>
  );
}
