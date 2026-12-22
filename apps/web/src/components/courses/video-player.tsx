"use client";

import { API_URL, type Video } from "@/lib/api";

/** Plays a lesson's video: an embedded YouTube, Vimeo or Google Drive player, or a video file (linked, or uploaded to the site). */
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
  const isFile = video.provider === "file" || video.provider === "upload";
  // Uploaded videos are served by the API, from a link that works for a few hours.
  const src = video.provider === "upload" ? `${API_URL}${video.embed_url}` : video.embed_url;
  return (
    <div className="aspect-video w-full overflow-hidden rounded-2xl bg-navy-950 shadow-photo">
      {isFile ? (
        <video
          key={src}
          src={src}
          controls
          playsInline
          preload="metadata"
          onEnded={onEnded}
          className="size-full"
          aria-label={title}
          controlsList={video.provider === "upload" ? "nodownload" : undefined}
          onContextMenu={video.provider === "upload" ? (event) => event.preventDefault() : undefined}
        >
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
