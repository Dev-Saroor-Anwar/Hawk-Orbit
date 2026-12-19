"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { mediaUrl } from "@/lib/api";

import { PrimaryButton, SecondaryButton } from "./ui";

const MAX_MB = 8;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MIN_FRACTION = 0.05;

type Rect = { x: number; y: number; w: number; h: number };
type Drag = { mode: "move" | "nw" | "ne" | "sw" | "se"; startX: number; startY: number; start: Rect };

const ASPECTS: { label: string; value: number | null }[] = [
  { label: "Free", value: null },
  { label: "Square (1:1)", value: 1 },
  { label: "Landscape (4:3)", value: 4 / 3 },
  { label: "Landscape (3:2)", value: 3 / 2 },
  { label: "Wide (16:9)", value: 16 / 9 },
  { label: "Portrait (4:5)", value: 4 / 5 },
  { label: "Portrait (3:4)", value: 3 / 4 },
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The largest centred crop with the given width:height ratio, in fractions of the image. */
function centredRect(aspect: number | null, imageRatio: number, scale = 0.9): Rect {
  if (aspect === null) return { x: (1 - scale) / 2, y: (1 - scale) / 2, w: scale, h: scale };
  // Width and height as fractions: w * imageRatio / h = aspect.
  let w = scale;
  let h = (w * imageRatio) / aspect;
  if (h > scale) {
    h = scale;
    w = (h * aspect) / imageRatio;
  }
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

/** Parses a shape like "4:5 portrait" into a width:height ratio. */
export function parseAspect(text: string): number | null {
  const match = /^(\d+):(\d+)/.exec(text);
  return match ? Number(match[1]) / Number(match[2]) : null;
}

/**
 * Rotate, crop or replace an image. ``onSave`` gets form fields for the API: an optional
 * ``photo`` file, ``rotate`` (clockwise degrees) and the crop as fractions of the turned image.
 */
export function ImageEditor({
  imageUrl,
  initialFile = null,
  defaultAspect = null,
  startCropping = false,
  title = "Edit image",
  onSave,
  onClose,
}: {
  imageUrl: string | null;
  initialFile?: File | null;
  defaultAspect?: number | null;
  startCropping?: boolean;
  title?: string;
  onSave: (data: FormData) => Promise<void>;
  onClose: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [file, setFile] = useState<File | null>(initialFile);
  const [rotate, setRotate] = useState(0);
  const [aspect, setAspect] = useState<number | null>(defaultAspect);
  const cropStarted = useRef(!startCropping);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the current image, or the chosen replacement.
  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : mediaUrl(imageUrl);
    if (!url) return;
    const image = new Image();
    image.onload = () => {
      setSource(image);
      // Open with a crop in the spot's shape, the first time only.
      if (!cropStarted.current) {
        cropStarted.current = true;
        setCrop(centredRect(defaultAspect, image.naturalWidth / image.naturalHeight, 1));
      }
    };
    image.onerror = () => setError("Could not load the image.");
    image.src = url;
    return () => {
      if (file) URL.revokeObjectURL(url);
    };
  }, [file, imageUrl, defaultAspect]);

  const turned = rotate % 180 !== 0;
  const width = source ? (turned ? source.naturalHeight : source.naturalWidth) : 0;
  const height = source ? (turned ? source.naturalWidth : source.naturalHeight) : 0;
  const imageRatio = width && height ? width / height : 1;

  // Draw the turned image for the preview.
  useEffect(() => {
    const target = canvas.current;
    if (!source || !target) return;
    const scale = Math.min(1, 1600 / Math.max(width, height));
    target.width = Math.round(width * scale);
    target.height = Math.round(height * scale);
    const context = target.getContext("2d");
    if (!context) return;
    context.save();
    context.translate(target.width / 2, target.height / 2);
    context.rotate((rotate * Math.PI) / 180);
    const w = source.naturalWidth * scale;
    const h = source.naturalHeight * scale;
    context.drawImage(source, -w / 2, -h / 2, w, h);
    context.restore();
  }, [source, rotate, width, height]);

  function turn(by: number) {
    setRotate((current) => (current + by + 360) % 360);
    // The crop is relative to the turned image, so start it again.
    setCrop((current) => (current ? centredRect(aspect, height / width) : null));
  }

  function chooseAspect(value: number | null) {
    setAspect(value);
    setCrop(centredRect(value, imageRatio));
  }

  function onPointerDown(event: PointerEvent<HTMLElement>, mode: Drag["mode"]) {
    if (!crop) return;
    event.preventDefault();
    event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag.current = { mode, startX: event.clientX, startY: event.clientY, start: crop };
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    const box = frame.current?.getBoundingClientRect();
    if (!current || !box) return;
    const dx = (event.clientX - current.startX) / box.width;
    const dy = (event.clientY - current.startY) / box.height;
    const s = current.start;
    if (current.mode === "move") {
      setCrop({ ...s, x: clamp(s.x + dx, 0, 1 - s.w), y: clamp(s.y + dy, 0, 1 - s.h) });
      return;
    }
    const west = current.mode.includes("w");
    const north = current.mode.includes("n");
    // The corner opposite the handle stays put.
    const fixedX = west ? s.x + s.w : s.x;
    const fixedY = north ? s.y + s.h : s.y;
    let w = clamp(west ? s.w - dx : s.w + dx, MIN_FRACTION, west ? fixedX : 1 - fixedX);
    let h = clamp(north ? s.h - dy : s.h + dy, MIN_FRACTION, north ? fixedY : 1 - fixedY);
    if (aspect !== null) {
      const hForW = (w * imageRatio) / aspect;
      if (hForW <= (north ? fixedY : 1 - fixedY)) h = hForW;
      else w = (h * aspect) / imageRatio;
    }
    setCrop({ x: west ? fixedX - w : fixedX, y: north ? fixedY - h : fixedY, w, h });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!crop) return;
    const step = 0.01;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    if (event.shiftKey) {
      // Shift + arrows resize from the bottom-right corner.
      let w = clamp(crop.w + move[0], MIN_FRACTION, 1 - crop.x);
      let h = clamp(crop.h + move[1], MIN_FRACTION, 1 - crop.y);
      if (aspect !== null) {
        if (move[0] !== 0) h = Math.min((w * imageRatio) / aspect, 1 - crop.y);
        else w = Math.min((h * aspect) / imageRatio, 1 - crop.x);
      }
      setCrop({ ...crop, w, h });
    } else {
      setCrop({ ...crop, x: clamp(crop.x + move[0], 0, 1 - crop.w), y: clamp(crop.y + move[1], 0, 1 - crop.h) });
    }
  }

  function chooseFile(chosen: File | undefined) {
    if (!chosen) return;
    if (!ACCEPTED.includes(chosen.type)) return setError("Choose a JPG, PNG or WebP image.");
    if (chosen.size > MAX_MB * 1024 * 1024) return setError(`The image must be smaller than ${MAX_MB} MB.`);
    setError(null);
    setSource(null);
    setRotate(0);
    setCrop(null);
    setFile(chosen);
  }

  function reset() {
    setSource(null);
    setFile(initialFile);
    setRotate(0);
    setCrop(null);
    setAspect(defaultAspect);
    setError(null);
    cropStarted.current = !startCropping;
  }

  const cropping = crop !== null && !(crop.x <= 0.001 && crop.y <= 0.001 && crop.w >= 0.999 && crop.h >= 0.999);
  const changed = file !== null || rotate !== 0 || cropping;
  const outSize = crop ? `${Math.round(crop.w * width)} × ${Math.round(crop.h * height)} px` : `${width} × ${height} px`;

  async function save() {
    const data = new FormData();
    if (file) data.set("photo", file);
    if (rotate) data.set("rotate", String(rotate));
    if (crop && cropping) {
      data.set("crop_x", crop.x.toFixed(5));
      data.set("crop_y", crop.y.toFixed(5));
      data.set("crop_width", crop.w.toFixed(5));
      data.set("crop_height", crop.h.toFixed(5));
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the image.");
      setSaving(false);
    }
  }

  const handle = "absolute size-5 rounded-full border-2 border-white bg-sky-500 shadow touch-none";

  return (
    <section aria-labelledby="image-editor-heading" className="grid gap-5 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="image-editor-heading" className="font-display text-xl font-extrabold text-navy-900">
          {title}
        </h2>
        <p className="text-sm text-ink-muted" aria-live="polite">
          {source ? `Result: ${outSize}` : "Loading image…"}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <SecondaryButton type="button" onClick={() => turn(-90)} disabled={!source}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Rotate left
        </SecondaryButton>
        <SecondaryButton type="button" onClick={() => turn(90)} disabled={!source}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 12a9 9 0 1 1-3-6.7L21 8m0-5v5h-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Rotate right
        </SecondaryButton>
        {crop === null ? (
          <SecondaryButton type="button" onClick={() => chooseAspect(aspect)} disabled={!source}>
            Crop
          </SecondaryButton>
        ) : (
          <SecondaryButton type="button" onClick={() => setCrop(null)}>
            Don&apos;t crop
          </SecondaryButton>
        )}
        {crop !== null ? (
          <label className="grid gap-1 text-sm font-semibold text-ink">
            Shape
            <select
              value={aspect === null ? "" : String(aspect)}
              onChange={(event) => chooseAspect(event.target.value ? Number(event.target.value) : null)}
              className="min-h-11 rounded-lg border border-navy-900/20 bg-white px-3 font-normal"
            >
              {ASPECTS.map((option) => (
                <option key={option.label} value={option.value === null ? "" : String(option.value)}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-navy-900/20 bg-white px-5 text-sm font-semibold text-navy-900 hover:border-navy-900 focus-within:outline-2 focus-within:outline-sky-500">
          Replace image
          <input
            type="file"
            accept={ACCEPTED.join(",")}
            className="sr-only"
            onChange={(event) => {
              chooseFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
      </div>

      <div className="flex justify-center overflow-hidden rounded-xl bg-navy-950/5 p-4">
        <div ref={frame} className="relative inline-block max-w-full select-none">
          <canvas ref={canvas} className="block h-auto max-h-[55vh] max-w-full" aria-label={file ? `Preview of ${file.name}` : "Preview of the photo"} role="img" />
          {crop ? (
            <div
              role="group"
              tabIndex={0}
              aria-label="Crop area. Drag to move, drag a corner to resize. Arrow keys move it, Shift and arrow keys resize it."
              onKeyDown={onKeyDown}
              onPointerDown={(event) => onPointerDown(event, "move")}
              onPointerMove={onPointerMove}
              onPointerUp={() => (drag.current = null)}
              className="absolute cursor-move touch-none outline-2 outline-white focus-visible:outline-sky-500"
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
                boxShadow: "0 0 0 9999px rgb(2 20 50 / 0.55)",
              }}
            >
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }, (_, i) => (
                  <span key={i} className="border border-white/30" />
                ))}
              </div>
              {(["nw", "ne", "sw", "se"] as const).map((corner) => (
                <span
                  key={corner}
                  aria-hidden="true"
                  onPointerDown={(event) => onPointerDown(event, corner)}
                  onPointerMove={onPointerMove}
                  onPointerUp={() => (drag.current = null)}
                  className={`${handle} ${corner.includes("n") ? "-top-2.5" : "-bottom-2.5"} ${corner.includes("w") ? "-left-2.5" : "-right-2.5"} ${corner === "nw" || corner === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize"}`}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {file ? <p className="text-sm text-ink-muted">New image: {file.name}. Its description and other details stay the same.</p> : null}

      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <PrimaryButton type="button" onClick={save} disabled={!changed || saving}>
          {saving ? "Saving…" : "Save image"}
        </PrimaryButton>
        {changed ? (
          <SecondaryButton type="button" onClick={reset} disabled={saving}>
            Start over
          </SecondaryButton>
        ) : null}
        <button type="button" onClick={onClose} disabled={saving} className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-ink-muted hover:text-navy-900">
          Close
        </button>
      </div>
    </section>
  );
}
