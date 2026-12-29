import Image from "next/image";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** A team member's photo, or their initials without one. Fills its parent, which sets the shape. */
export function TeamPhoto({ name, photo, sizes, className = "" }: { name: string; photo: string | null; sizes: string; className?: string }) {
  return photo ? (
    <Image src={photo} alt={name} fill unoptimized sizes={sizes} className={`object-cover ${className}`} />
  ) : (
    <div
      aria-hidden="true"
      className="flex h-full items-center justify-center font-display text-5xl font-extrabold text-navy-900/40"
    >
      {initials(name)}
    </div>
  );
}
