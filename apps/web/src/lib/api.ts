/**
 * The API address the browser uses. Either the API's own address, or "/api" when the
 * website forwards API requests itself (see app/api/[...path]/route.ts), which keeps the
 * sign-in cookies on the website's own address.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** Where server code reaches the API directly: API_ORIGIN when it is set, otherwise API_URL. */
export function serverApiUrl(): string {
  return (process.env.API_ORIGIN || API_URL).replace(/\/$/, "");
}

/** How long the website reuses what the API returned before asking again. */
export const API_REVALIDATE_SECONDS = 60;

/** API_URL as a full address, for links handed to other sites, such as Razorpay's callback. */
export function absoluteApiUrl(): string {
  return API_URL.startsWith("/") && typeof window !== "undefined" ? `${window.location.origin}${API_URL}` : API_URL;
}

export type TeamMember = {
  id: number;
  name: string;
  position: string | null;
  description: string;
  photo_url: string | null;
  sort_order: number;
  is_published: boolean;
  updated_at: string;
};

/** Turns a media path from the API ("/media/…") into a full URL. */
export function mediaUrl(path: string | null): string | null {
  if (!path) return null;
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}

export type GalleryCategory = {
  id: number;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  photo_count: number;
};

export type GalleryPhoto = {
  id: number;
  image_url: string;
  thumb_url: string;
  width: number;
  height: number;
  thumb_width: number;
  thumb_height: number;
  caption: string;
  description: string;
  alt_text: string;
  programme: string | null;
  taken_on: string | null;
  category: { id: number; name: string; slug: string } | null;
  album: { id: number; title: string; slug: string } | null;
  is_featured: boolean;
  is_published: boolean;
  sort_order: number;
  created_at: string;
};

export type GalleryAlbum = {
  id: number;
  title: string;
  slug: string;
  description: string;
  event_date: string | null;
  cover_photo_id: number | null;
  /** The chosen cover, or the album's first photo. */
  cover: GalleryPhoto | null;
  photo_count: number;
  is_published: boolean;
  sort_order: number;
};

export type GalleryAlbumDetail = GalleryAlbum & { photos: GalleryPhoto[] };

/** "2026-03-14" → "14 March 2026". Dates are shown as entered, without time zones. */
export function formatDate(value: string | null, dateLocale = "en-GB"): string | null {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(dateLocale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Text that describes a photo for screen readers. */
/** A photo's alt text, or a description made from its category. `photoFrom` holds a {name} placeholder. */
export function photoAlt(photo: GalleryPhoto, photoFrom = "Photo from {name}"): string {
  return photo.alt_text || photo.caption || photoFrom.replace("{name}", photo.category?.name ?? "Hawk Orbit");
}

export type SiteImage = { url: string; width: number; height: number; alt_text: string };

/** A gallery photo in the shape a fixed image spot takes. */
export function photoAsSiteImage(photo: GalleryPhoto, photoFrom?: string): SiteImage {
  return { url: photo.image_url, width: photo.width, height: photo.height, alt_text: photoAlt(photo, photoFrom) };
}

/** Images for the website's fixed spots, by spot key. Missing keys show a placeholder. */
export type SiteImages = Partial<Record<SiteImageKey, SiteImage>>;

export type SiteImageKey =
  | "home_hero_main"
  | "home_hero_top"
  | "home_hero_bottom"
  | "home_batch_main"
  | "home_batch_top"
  | "home_batch_bottom";

export type SiteImageSlot = {
  key: SiteImageKey;
  page: string;
  section: string;
  label: string;
  aspect: string;
  image: SiteImage | null;
  updated_at: string | null;
};

export type Application = {
  id: number;
  kind: "student" | "volunteer" | "mentor" | "partner" | "contact";
  kind_label: string;
  name: string;
  email: string;
  phone: string | null;
  answers: Record<string, string>;
  message: string;
  is_read: boolean;
  /** Whether it was emailed to the team. False when email isn't set up or sending failed. */
  emailed: boolean;
  created_at: string;
};

export type VisitInsights = {
  days: number;
  total_views: number;
  total_visitors: number;
  views_today: number;
  visitors_today: number;
  all_time_views: number;
  daily: { day: string; views: number; visitors: number }[];
  top_pages: { path: string; views: number }[];
};

// Courses

export type CourseCategory = {
  id: number;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  course_count: number;
};

/** "upload" is a file uploaded to the site; its embed_url is a path on the API that only works for a few hours. */
export type Video = { provider: "youtube" | "vimeo" | "drive" | "file" | "upload"; embed_url: string };

export type Lesson = {
  id: number;
  title: string;
  description: string;
  duration_minutes: number;
  is_preview: boolean;
  /** Only filled for preview lessons, enrolled students and admins. */
  video: Video | null;
};

export type AdminLesson = Lesson & {
  video_url: string;
  /** A video file uploaded to the site, if the lesson has one. It plays instead of video_url. */
  video_file: { name: string; size_bytes: number } | null;
  is_published: boolean;
  sort_order: number;
};

export type Course = {
  id: number;
  title: string;
  slug: string;
  summary: string;
  instructor: string;
  level: string;
  language: string;
  cover_url: string | null;
  /** Whole rupees. 0 means free. */
  price_inr: number;
  /** Paid courses: months one purchase lasts (0 = no time limit), and the price to renew after that. */
  access_months: number;
  renewal_price_inr: number;
  category: { id: number; name: string; slug: string } | null;
  lesson_count: number;
  total_minutes: number;
  is_published: boolean;
  sort_order: number;
  updated_at: string;
};

export type CourseDetail = Course & { description: string; lessons: Lesson[]; payments_enabled: boolean };

export type AdminCourseDetail = Course & {
  description: string;
  /** What students learn, printed on the certificate. */
  outcome: string;
  category_id: number | null;
  lessons: AdminLesson[];
  enrollment_count: number;
  video_uploads_enabled: boolean;
  max_video_upload_mb: number;
};

export type CourseStudent = {
  student_id: number;
  name: string;
  email: string;
  enrolled_at: string;
  expires_at: string | null;
  lessons_done: number;
  completed_at: string | null;
  certificate_code: string | null;
};

export type PaymentStatus = "created" | "paid" | "failed" | "refunded";

export type Payment = {
  id: number;
  receipt_number: string;
  student_name: string;
  student_email: string;
  course_title: string;
  course_slug: string | null;
  kind: "purchase" | "renewal";
  amount_inr: number;
  status: PaymentStatus;
  method: string | null;
  failure_reason: string | null;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  created_at: string;
  paid_at: string | null;
  refunded_at: string | null;
  /** Less than amount_inr while the payment is only partly refunded. */
  refunded_inr: number;
};

export type PaymentSettings = { mode: "off" | "test" | "live"; webhook_configured: boolean; key_id_hint: string | null };

export type PaymentSummary = { received_inr: number; refunded_inr: number; paid_count: number; refunded_count: number };

export type PaymentCheck = { enrolled: boolean; status: "none" | "pending" | "paid" | "failed"; failure_reason: string | null };

export type Student = { id: number; name: string; email: string };

/** A sign-up or sign-in by a student under 18 that waits for the code sent to their parent. */
export type ParentCodeNeeded = { parent_email: string; parent_code_token: string };

export type Certificate = {
  code: string;
  student_name: string;
  course_title: string;
  /** What the student learned. Empty if the course had no text for it. */
  course_outcome: string;
  /** Null when the course has since been removed or hidden. */
  course_slug: string | null;
  issued_at: string;
};

export type Progress = {
  lessons_done: number;
  lesson_count: number;
  completed_at: string | null;
  certificate: Certificate | null;
};

/** How long a student can use a course. expires_at is null when access never ends. */
export type Access = {
  expires_at: string | null;
  active: boolean;
  can_renew: boolean;
  renewal_price_inr: number;
  access_months: number;
};

export type LearnCourse = Course & {
  description: string;
  /** Videos are left out once access has ended. */
  lessons: (Lesson & { is_done: boolean })[];
  progress: Progress;
  access: Access;
};

export type MyCourse = { course: Course; enrolled_at: string; progress: Progress; access: Access };

export type EnrollmentStatus = { enrolled: boolean; progress: Progress | null; access: Access | null };

export type Checkout = {
  key_id: string;
  kind: "purchase" | "renewal";
  order_id: string;
  amount_paise: number;
  currency: string;
  course_title: string;
  student_name: string;
  student_email: string;
};

/** "2h 15m" style length of a course or lesson. */
export function formatMinutes(minutes: number, labels = { hours: "h", minutes: "m" }): string {
  if (minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}${labels.minutes}`;
  return rest ? `${hours}${labels.hours} ${rest}${labels.minutes}` : `${hours}${labels.hours}`;
}

/** "₹1,499" */
export function formatPrice(rupees: number): string {
  return `₹${rupees.toLocaleString("en-IN")}`;
}

/** A timestamp from the API as a date: "21 December 2026". */
export function formatTimestamp(value: string, dateLocale = "en-GB"): string {
  return new Date(value).toLocaleDateString(dateLocale, { day: "numeric", month: "long", year: "numeric" });
}

/** Work the API does in the background, such as processing a photo. */
export type Job = {
  id: string;
  kind: string;
  label: string;
  status: "queued" | "running" | "done" | "failed";
  attempts: number;
  max_attempts: number;
  /** Why the last try failed. A queued job with an error will be tried again. */
  error: string | null;
  next_try_at: string | null;
  has_file: boolean;
  photo_id: number | null;
  created_at: string;
  finished_at: string | null;
};
