// A made-up API for the browser tests. PUT /control changes how it behaves:
//   down: every answer is a 503      slow: wait this many milliseconds first
//   signedIn: who /me answers for    empty: every list is empty
//   role: what the signed-in admin may do
import { createServer } from "node:http";

const normal = { down: false, slow: 0, signedIn: false, empty: false, role: "owner" };
let control = { ...normal };

const when = "2026-12-01T10:00:00Z";
const access = { expires_at: null, active: true, can_renew: false, renewal_price_inr: 0, access_months: 0 };
const course = {
  id: 1, title: "Computer basics", slug: "computer-basics", summary: "Learn to use a computer with confidence.",
  instructor: "A. Teacher", level: "Beginner", language: "English", cover_url: "/pictures/course.svg", price_inr: 0,
  access_months: 0, renewal_price_inr: 0, category: { id: 1, name: "Skills", slug: "skills" }, lesson_count: 5,
  total_minutes: 90, is_published: true, sort_order: 0, updated_at: when,
};
const lessons = Array.from({ length: 5 }, (_, index) => ({
  id: index + 1, title: `Lecture ${index + 1}`, description: "", duration_minutes: 18, is_preview: false, video: null, is_done: false,
}));
const progress = { lessons_done: 0, lesson_count: 5, completed_at: null, certificate: null };
const photos = Array.from({ length: 9 }, (_, index) => ({
  id: index + 1, image_url: "/pictures/photo.svg", thumb_url: "/pictures/photo.svg", width: 1200, height: 900, thumb_width: 600,
  thumb_height: 450, caption: `Photo ${index + 1}`, description: "", alt_text: "", programme: null, taken_on: null, category: null,
  album: null, is_featured: false, is_published: true, sort_order: 0, created_at: when,
}));
const album = {
  id: 1, title: "Day one", slug: "day-one", description: "Our first day.", event_date: "2026-11-01", cover_photo_id: null,
  cover: photos[0], photo_count: 9, is_published: true, sort_order: 0,
};
const team = [
  { id: 1, name: "A. Teacher", position: "Mentor", description: "Teaches.", photo_url: null, sort_order: 0, is_published: true, updated_at: when },
  {
    id: 2, name: "B. Trainer", position: "Lead Trainer", photo_url: null, sort_order: 1, is_published: true, updated_at: when,
    description: `${"This trainer has worked in digital marketing for years and shares that knowledge in practical sessions. ".repeat(4)}\r\n\r\n${"Learners try every tool themselves and build skills they can use at work. ".repeat(4)}The end.`,
  },
];
const payment = {
  id: 1, receipt_number: "HO-0001", student_id: 1, paid_without_account: false, student_name: "Test Student", student_email: "student@example.com", course_title: course.title,
  course_slug: course.slug, kind: "purchase", amount_inr: 499, status: "paid", method: "upi", failure_reason: null,
  razorpay_order_id: "order_x", razorpay_payment_id: "pay_x", created_at: when, paid_at: when, refunded_at: null, refunded_inr: 0,
};
const student = {
  id: 1, name: "Test Student", email: "student@example.com", email_confirmed: true, status: "active", joined_at: when, course_count: 1, certificate_count: 0,
};
const admin = { id: 1, name: "Test Admin", email: "admin@example.com", two_step_enabled: false };
const insights = {
  days: 30, total_views: 120, total_visitors: 40, views_today: 4, visitors_today: 2, all_time_views: 900,
  daily: Array.from({ length: 30 }, (_, index) => ({ day: `2026-11-${String(index + 1).padStart(2, "0")}`, views: index, visitors: index })),
  top_pages: [{ path: "/", views: 60 }],
};

const PUBLIC = {
  "/health": { status: "ok" },
  "/courses": [course],
  "/courses/categories": [{ ...course.category, description: "", sort_order: 0, course_count: 1 }],
  "/courses/computer-basics": { ...course, description: "All about computers.", lessons, payments_enabled: false },
  "/gallery/photos": photos,
  "/gallery/categories": [],
  "/gallery/albums": [album],
  "/gallery/albums/day-one": { ...album, photos },
  "/team": team,
  "/site-images": {},
};
const PRIVATE = {
  "/students/me": { id: 1, name: "Test Student", email: "student@example.com", confirm_email: true },
  "/learn/courses": [{ course, enrolled_at: when, progress, access }],
  "/learn/certificates": [],
  "/learn/payments": [payment],
  "/learn/payments/1": payment,
  "/learn/courses/computer-basics": { ...course, description: "", lessons, progress, access },
  "/learn/courses/computer-basics/status": { enrolled: true, progress, access },
  "/admin/overview": {
    visitors: { now: 40, before: 30 }, published_courses: 1, hidden_courses: 0, photo_count: 9, failed_jobs: 0, two_step_enabled: false,
    people: {
      received_inr: { now: 499, before: 0 }, new_students: { now: 1, before: 0 }, courses_joined: { now: 1, before: 0 }, student_count: 1,
      unread_applications: 2, applications_ending: 0, access_ending: 0, payments_without_account: 0, payments_mode: "live", email_ready: true,
      recent_payments: [payment], recent_students: [{ id: 1, name: "Test Student", joined_at: when }],
    },
  },
  "/admin/students": [student],
  "/admin/students/1": {
    ...student, parent_email: null, parent_confirmed_at: null, language: "en", courses: [], certificates: [], payments: [payment], application_count: 0,
  },
  "/admin/admins": [{ ...admin, role: "owner", is_active: true, created_at: when, last_sign_in_at: when }],
  "/admin/activity": [{ id: 1, created_at: when, admin_id: 1, admin_name: "Test Admin", action: "auth.login", label: "Signed in", detail: "" }],
  "/admin/visits": insights,
  "/admin/applications": [],
  "/admin/courses": [course],
  "/admin/courses/categories": [],
  "/admin/payments": [payment],
  "/admin/payments/summary": { received_inr: 499, refunded_inr: 0, paid_count: 1, refunded_count: 0 },
  "/admin/payments/settings": { mode: "test", webhook_configured: true, key_id_hint: null },
  "/admin/site-images": [],
  "/admin/gallery/photos": photos,
  "/admin/gallery/categories": [],
  "/admin/gallery/albums": [album],
  "/admin/team": team,
  "/admin/jobs": [],
};

// Answers to a POST. The others are 204, without a body.
const POSTS = {
  "/auth/login": { two_step_token: "password-was-right" },
  "/auth/login/code": admin,
  "/students/confirm-email": { email: "new@example.com" },
};

function answer(path) {
  if (control.down) return [503, { detail: "The server is having trouble." }];
  if (path === "/auth/me" && control.signedIn) return [200, { ...admin, role: control.role }];
  if (path in PUBLIC) return [200, PUBLIC[path]];
  if (path in PRIVATE) return control.signedIn ? [200, PRIVATE[path]] : [401, { detail: "Sign in first." }];
  return [404, { detail: "Not found" }];
}

createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (path === "/control") {
    let body = "";
    for await (const part of request) body += part;
    control = { ...normal, ...JSON.parse(body || "{}") };
    return response.writeHead(204).end();
  }
  if (path.startsWith("/pictures/")) {
    response.writeHead(200, { "Content-Type": "image/svg+xml" });
    return response.end('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="#9cf"/></svg>');
  }
  if (control.slow) await new Promise((resolve) => setTimeout(resolve, control.slow));
  if (request.method === "POST") {
    if (!(path in POSTS)) return response.writeHead(204).end();
    response.writeHead(200, { "Content-Type": "application/json" });
    return response.end(JSON.stringify(POSTS[path]));
  }
  const [status, body] = answer(path);
  const result = control.empty && Array.isArray(body) ? [] : body;
  response.writeHead(status, { "Content-Type": "application/json", "X-Total-Count": Array.isArray(result) ? result.length : 0 });
  response.end(JSON.stringify(result));
}).listen(Number(process.env.PORT));
