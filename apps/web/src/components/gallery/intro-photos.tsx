import { SiteImage } from "@/components/site-image";
import { photoAsSiteImage, type GalleryPhoto } from "@/lib/api";

/** How many photos the collage needs. Pages leave it out when the gallery has fewer. */
const COLLAGE_SIZE = 3;

/**
 * Three gallery photos for the top of a page, or null if there are too few. ``start``
 * picks where in the list to begin, so each page can show different ones.
 */
export function introPhotos(photos: GalleryPhoto[], photoFrom: string, start = 0) {
  if (photos.length < COLLAGE_SIZE) return null;
  const picked = Array.from({ length: COLLAGE_SIZE }, (_, index) => photos[(start + index) % photos.length]);
  // A wide photo loses least in the large spot.
  const large = picked.find((photo) => photo.width > photo.height) ?? picked[0];
  const [top, bottom] = picked.filter((photo) => photo !== large);
  const image = (photo: GalleryPhoto) => photoAsSiteImage(photo, photoFrom);
  return (
    <div className="grid h-72 grid-cols-[2fr_1fr] grid-rows-2 gap-4">
      <SiteImage image={image(large)} label="" className="row-span-2" />
      <SiteImage image={image(top)} label="" />
      <SiteImage image={image(bottom)} label="" />
    </div>
  );
}
