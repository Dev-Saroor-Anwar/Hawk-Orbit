"use client";

import { useEffect, useRef } from "react";

import { API_URL, type Video } from "@/lib/api";

import { openWatchRecord, type WatchRecord } from "./watch-record";

const SAVE_EVERY_SECONDS = 5;

/** A lecture uploaded to the site. Calls `onWatched` only once all of it has played. */
function TrackedVideo({
  src,
  title,
  fallback,
  lessonId,
  onWatched,
  onSkipped,
  onBroken,
}: {
  src: string;
  title: string;
  fallback: string;
  lessonId: number;
  onWatched: () => void;
  onSkipped: () => void;
  onBroken: () => void;
}) {
  const record = useRef<WatchRecord | null>(null);
  // Where the video last was while playing on, or null just after a jump.
  const last = useRef<number | null>(null);
  const savedAt = useRef(0);

  useEffect(() => {
    record.current = openWatchRecord(lessonId);
    return () => record.current?.save();
  }, [lessonId]);

  function track(video: HTMLVideoElement) {
    if (video.seeking) return;
    const now = video.currentTime;
    if (last.current !== null && now > last.current) record.current?.add(last.current, now);
    last.current = now;
    if (Math.abs(now - savedAt.current) >= SAVE_EVERY_SECONDS) {
      record.current?.save();
      savedAt.current = now;
    }
  }

  return (
    <video
      src={src}
      controls
      playsInline
      preload="metadata"
      className="size-full"
      aria-label={title}
      controlsList="nodownload"
      onContextMenu={(event) => event.preventDefault()}
      onLoadedMetadata={(event) => {
        // Carry on from where they stopped.
        const video = event.currentTarget;
        const gap = Number.isFinite(video.duration) ? record.current?.firstGap(video.duration) : null;
        if (gap) video.currentTime = gap;
      }}
      onPlaying={(event) => (last.current ??= event.currentTarget.currentTime)}
      onTimeUpdate={(event) => track(event.currentTarget)}
      onSeeking={() => (last.current = null)}
      onPause={(event) => {
        track(event.currentTarget);
        record.current?.save();
      }}
      onEnded={(event) => {
        const video = event.currentTarget;
        track(video);
        const gap = record.current?.firstGap(Number.isFinite(video.duration) ? video.duration : video.currentTime) ?? null;
        if (gap === null) return onWatched();
        video.currentTime = gap;
        onSkipped();
      }}
      onError={onBroken}
    >
      {fallback}
    </video>
  );
}

/** Plays a lesson's video: an embedded YouTube, Vimeo or Google Drive player, or a video file (linked, or uploaded to the site). */
export function VideoPlayer({
  video,
  title,
  fallback,
  onEnded,
  tracking,
}: {
  video: Video;
  title: string;
  fallback: string;
  /** Called when a video file plays to the end. Embedded players don't report this. */
  onEnded?: () => void;
  /** For uploaded lectures in the course player, which count only once all of them has played. */
  tracking?: { lessonId: number; onSkipped: () => void; onBroken: () => void };
}) {
  const isFile = video.provider === "file" || video.provider === "upload";
  // Uploaded videos are served by the API, from a link that works for a few hours.
  const src = video.provider === "upload" ? `${API_URL}${video.embed_url}` : video.embed_url;
  return (
    <div className="aspect-video w-full overflow-hidden rounded-2xl bg-navy-950 shadow-photo">
      {video.provider === "upload" && tracking && onEnded ? (
        <TrackedVideo key={src} src={src} title={title} fallback={fallback} onWatched={onEnded} {...tracking} />
      ) : isFile ? (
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
