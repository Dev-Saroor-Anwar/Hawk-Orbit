"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The first lines of a team member's description. Pointing at it with a mouse opens the
 * whole text and moving away closes it; a tap, or the button, opens and closes it.
 *
 * With a mouse the open text lies over the page, so nothing below jumps when the pointer
 * passes by. On touch screens it opens in place and pushes the rest down.
 */
export function TeamDescription({ text, readMore, showLess }: { text: string; readMore: string; showLess: string }) {
  const box = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [closedHeight, setClosedHeight] = useState<number>();
  // A guess until the text has been measured, so the button rarely appears or goes late.
  const [isLong, setIsLong] = useState(text.length > 160);

  useEffect(() => {
    const element = words.current;
    if (!element || open) return;
    const measure = () => setIsLong(element.scrollHeight > element.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, text]);

  function show() {
    if (!isLong || open) return;
    setClosedHeight(box.current?.offsetHeight);
    setOpen(true);
  }

  return (
    <div
      ref={box}
      className="relative mt-3"
      // Keeps the text's place while the open panel lies over the page.
      style={{ minHeight: open ? closedHeight : undefined }}
      onPointerEnter={(event) => event.pointerType === "mouse" && show()}
      onPointerLeave={(event) => event.pointerType === "mouse" && setOpen(false)}
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      onClick={() => {
        // Selecting some of the text also ends in a click.
        if (window.getSelection()?.type === "Range") return;
        if (open) setOpen(false);
        else show();
      }}
    >
      <div
        className={
          open
            ? "[@media(hover:hover)]:absolute [@media(hover:hover)]:-inset-x-4 [@media(hover:hover)]:-top-3 [@media(hover:hover)]:z-10 [@media(hover:hover)]:animate-unfold [@media(hover:hover)]:rounded-2xl [@media(hover:hover)]:bg-paper [@media(hover:hover)]:px-4 [@media(hover:hover)]:pt-3 [@media(hover:hover)]:pb-2 [@media(hover:hover)]:shadow-card-hover"
            : ""
        }
      >
        <p
          ref={words}
          // English shown on a page in another language still breaks its words the English way.
          lang={/[\u0900-\u0dff]/.test(text) ? undefined : "en"}
          className={`text-justify leading-relaxed hyphens-auto whitespace-pre-line text-ink-muted ${open ? "" : "line-clamp-4"}`}
        >
          {text}
        </p>
        {isLong ? (
          <button
            type="button"
            aria-expanded={open}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-semibold text-sky-600 hover:text-navy-900"
          >
            {open ? showLess : readMore}
            <svg
              aria-hidden="true"
              viewBox="0 0 12 12"
              className={`size-3 fill-none stroke-current stroke-2 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            >
              <path d="M2 4.5 6 8.5 10 4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}
