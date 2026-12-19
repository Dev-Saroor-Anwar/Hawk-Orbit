"use client";

import { useEffect, useRef } from "react";

import { adminApi } from "@/lib/admin-api";
import type { SiteImageSlot } from "@/lib/api";

import { ImageEditor, parseAspect } from "../image-editor";

/** The image editor in a dialog, set to the spot's shape. */
export function SiteImageEditorDialog({
  slot,
  file,
  onSaved,
  onClose,
}: {
  slot: SiteImageSlot;
  file: File | null;
  onSaved: (slot: SiteImageSlot) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="image-editor-heading"
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(64rem,calc(100%-2rem))] overflow-y-auto rounded-2xl bg-transparent p-0 backdrop:bg-navy-950/60"
    >
      <ImageEditor
        imageUrl={slot.image?.url ?? null}
        initialFile={file}
        defaultAspect={parseAspect(slot.aspect)}
        startCropping
        title={`${file ? "Fit the new image" : "Edit image"}: ${slot.label}`}
        onClose={() => dialog.current?.close()}
        onSave={async (data) => {
          onSaved(await adminApi.setSiteImage(slot.key, data));
          dialog.current?.close();
        }}
      />
    </dialog>
  );
}
