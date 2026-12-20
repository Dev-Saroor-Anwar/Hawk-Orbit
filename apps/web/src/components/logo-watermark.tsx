import Image from "next/image";

/** A large, faint Hawk Orbit logo behind a section. White on dark backgrounds. */
export function LogoWatermark({ on = "light", className = "" }: { on?: "light" | "dark"; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute select-none motion-safe:animate-drift ${className}`}>
      <Image
        src="/brand/hawk-orbit-logo.png"
        alt=""
        width={640}
        height={312}
        className={`h-auto w-full ${on === "dark" ? "opacity-[0.07] brightness-0 invert" : "opacity-[0.06]"}`}
      />
    </div>
  );
}
