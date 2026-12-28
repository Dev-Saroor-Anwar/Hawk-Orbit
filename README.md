# Hawk Orbit

Official website of **Hawk Orbit**, an education initiative that makes practical education, digital skills and learning opportunities accessible to people who deserve them but cannot afford them.

> Opportunities should reach those who deserve them, not just those who can afford them.

## What's in this repo

| Path | What it is | Stack |
| --- | --- | --- |
| `apps/web` | Public website and admin panel for managing programmes, gallery, updates and enquiries | Next.js (App Router), TypeScript, Tailwind CSS, pnpm |
| `apps/api` | Backend API, admin authentication, image uploads and form handling | Python 3.13, FastAPI, SQLAlchemy, Alembic, uv |
| `docker-compose.yml` | Local PostgreSQL database and Redis | PostgreSQL 17, Redis 8 |
| `docker-compose.scale.yml`, `infra` | Several copies of the API behind a load balancer, to try out locally | nginx |
| `render.yaml` | The API's hosting on Render | Render Blueprint |

## Requirements

- Node.js 22 or newer
- pnpm 10 (`corepack enable` sets it up)
- uv (https://docs.astral.sh/uv/)
- Docker, for the local database and Redis

## Getting started

```bash
# 1. Install dependencies
pnpm install
cd apps/api && uv sync && cd ../..

# 2. Create local env files
cp apps/web/.env.example apps/web/.env.local
cp apps/api/.env.example apps/api/.env

# 3. Start the database and Redis
pnpm db:up

# 4. Create the database tables
pnpm db:migrate

# 5. Create your admin account (you will be asked for a password)
pnpm admin:create --email you@example.com --name "Your Name"

# 6. Run the backend (http://localhost:8000, docs at /docs)
pnpm dev:api

# 7. Run the website in another terminal (http://localhost:3000)
#    The admin panel is at http://localhost:3000/admin
pnpm dev:web
```

## Useful scripts

| Command | Does |
| --- | --- |
| `pnpm dev:web` | Start the Next.js dev server |
| `pnpm dev:api` | Start the FastAPI dev server with reload |
| `pnpm build:web` | Production build of the website |
| `pnpm lint:web` | Lint the website |
| `pnpm lint:api` | Lint and format-check the API with Ruff |
| `pnpm test:api` | Run the API tests with pytest |
| `pnpm test:web` | Build the website and run its browser tests against a made-up API (once: `pnpm --filter @hawk-orbit/web exec playwright install chromium`) |
| `pnpm check:web-secrets` | Build the website and check that no server secret reaches the browser |
| `pnpm db:up` / `pnpm db:down` | Start or stop the local database and Redis |
| `pnpm db:migrate` | Apply database migrations |
| `pnpm admin:create --email … --name …` | Create an admin, or reset their password |

## Website sections

Home, About Us, Our Work, Programmes, Gallery, Get Involved and Contact, plus an admin panel to add programmes, upload and categorise photos, publish updates, edit homepage content, update impact statistics and manage enquiries.

## Languages

The public website is available in English, Hindi, Tamil, Malayalam and Kannada. A language menu in the header switches between them and stays on the same page.

- English pages keep their plain addresses (`/about`); the others live under `/hi`, `/ta`, `/ml` and `/kn` (`/hi/about`). `src/proxy.ts` serves English from the `[lang]` route without showing `/en`.
- All wording lives in `apps/web/src/content/<language>/` (`en`, `hi`, `ta`, `ml`, `kn`). Each file has the same shape as its English twin, and the type checker fails the build if a text is missing. Change every language when you edit the wording.
- To add a language, add it to `src/i18n/config.ts`, `src/content/` and, for its letters, `src/lib/fonts.ts`; and to `SiteLanguage` and the student emails in the API (`app/schemas/course.py`, `app/services/learning.py`, `app/services/parent_codes.py`).
- Tamil, Malayalam and Kannada words are long, so `globals.css` gives those languages smaller headings and lets very long words wrap.
- Choosing a language from the menu is remembered for a year in the `ho_language` cookie, and the home page then opens in it. Every other address opens as it is, so shared links keep their language.
- Text added in the admin panel (team members, albums, captions) shows as it was typed, in every language.
- Applications and contact messages sent from a page that isn't English reach the team with English questions and choices, plus the language (such as `Language: Tamil`), so the team knows which language the person uses.

## Admin panel

Sign in at `/admin`. It opens on an overview of what needs attention, the main numbers and the latest payments. Admins can manage:

- **Students**: everyone with an account, with search, their courses, payments and certificates. Managers can correct a name or email (also on the certificates), block an account or delete it.
- **Courses**: course categories, and courses with a title, summary, description, instructor, level, language, price and cover image. Each course has ordered video lectures, given as a YouTube, Vimeo or Google Drive link or a direct link to an .mp4 or .webm file (for example one in the R2 bucket). Lectures can be free previews or hidden. New courses stay hidden until "Show on the website" is ticked. Each course lists its students, their progress and their certificate IDs.
- **Payments**: every Razorpay purchase of a paid course, with totals, filters by status and course, search, a CSV download, and full refunds (optionally removing the student's access). A banner shows whether Razorpay is off, in test mode or live. Course pages also let admins give a student access by hand, for cash or bank payments, or remove it.
- **Applications**: everyone who applied from the Get Involved page as a student, volunteer, mentor or partner, with their answers. Filter by type, mark as read, reply by email or delete.
- **Site images**: the fixed image spots on the website, such as the three homepage hero images and the Founding Batch 2026 images. Each spot shows its shape, takes an upload or a photo picked from the gallery, and has its own alt text. A new upload opens an editor set to the spot's shape so it can be cropped and rotated before saving, and a saved image can be cropped or rotated later. Empty spots show the branded placeholder.
- **Gallery**: upload a batch of photos at once with a shared category, programme and date, then add captions, alt text and descriptions one by one. Photos can be hidden, or featured on the homepage. A photo's image can be rotated, cropped (free or to a fixed shape) or replaced without losing its details. Categories can be added, renamed and deleted; the eight from the website brief are created by the first gallery migration.
- **Albums**: group gallery photos into albums, such as one for each day of a programme. Each album has a title, an optional date and description, and a cover photo. Photos can be uploaded straight into an album or added from the gallery. Albums show at the top of the Gallery page, each with its own page.
- **Team members**: name, optional position, description, photo, display order, and whether they show on the site.

Uploaded images are checked, resized and saved as WebP under `apps/api/uploads/`. Gallery photos get a full-size copy (up to 2000px) and a thumbnail (640px).

### Roles

| Role | Can do |
| --- | --- |
| Editor | Courses, gallery, albums, team, site images, visits and background jobs |
| Manager | All of that, plus students, payments and applications |
| Owner | All of that, plus admin accounts and the activity log |

Admins who existed before roles were added are owners. An owner adds others under **Admin accounts** and gets a link, which works once, for the new admin to choose a password. There is always at least one owner.

Each admin changes their name and password and turns on two-step sign-in under **My account**. Two-step sign-in uses a free authenticator app and gives recovery codes for when the phone is lost. Without those either, another owner can turn it off, or run `pnpm admin:create` again for that email, which sets a new password and turns two-step sign-in off. Add `--role owner|manager|editor` to set the role as well.

Two-step sign-in depends on `SECRET_KEY`: changing the key stops every admin's codes from working, and they need the command above.

The **Activity log** lists who signed in and what each admin changed, for three years. Students and applicants appear in it only as a number.

## Courses, certificates and payments

Anyone can open `/courses` and each course page without an account, and watch the lectures marked as free previews. Joining or buying a course asks the visitor to sign in or create a free student account at `/account`, which also lists their courses and certificates.

Enrolled students watch lectures at `/courses/<course>/learn` and mark each one as watched (a video file marks itself when it ends). When every visible lecture is watched, a certificate is issued with an ID such as `HO-AB2CD-EF3GH`. It lives at `/certificates/<ID>`, where anyone can check it is genuine, download it as a one-page A4 PDF, or print it. Its QR code opens that page, so set `NEXT_PUBLIC_SITE_URL` before issuing real certificates. A certificate shows the student's name, the course title, what the student learned, the issue date and the ID, all kept as they were when it was issued, even if the course is changed or deleted later. "What students learn" is a field on the course form (up to 200 characters); if it is empty, the short summary is printed.

### Lecture videos

Each lecture plays either a video file uploaded in the admin panel or a link (YouTube, Vimeo, Google Drive, or a direct `.mp4`/`.webm` link). Uploaded files (MP4, MOV or WebM, up to `MAX_VIDEO_UPLOAD_MB`, 1024 by default) are private:

- Locally they are saved in `apps/api/private-uploads/`, which the API never serves as public files.
- The learn page gives each student whose access is current a link with a token. It stops working after 6 hours, or as soon as their access ends or is refunded. Students whose access has ended, and visitors, get no link. Free preview lectures have a public link, like before.
- In production, with `MEDIA_STORAGE=s3`, uploads go to `S3_PRIVATE_BUCKET`: a second bucket (for example in Cloudflare R2) with public access turned **off**, using the same `S3_*` keys. Students are sent on to a signed link to the file, which expires after 2 hours, or when their access ends if that is sooner. Without that bucket, the admin panel asks for links instead of files.
- If the API sits behind a proxy or host with a request size limit, raise it to fit your largest video.

A student who has access can still save what plays in their browser with screen recording or download tools. Stopping that needs DRM, which this doesn't do.

### Access periods and renewals

A paid course gives **4 months** of access from the day it is bought. After that the lectures lock, but progress and certificates stay, and the student can renew for **₹50** to get another 4 months. Renewing is also open in the last 15 days, and then the new months are added to the end. Both numbers are set per course in the admin panel (0 months means no time limit). Free courses never expire. Access given by hand in the admin panel follows the same period. Renewals go through the same Razorpay checkout and show as "Renewal" in Payments.

### Students under 18

Sign-up asks whether the student is under 18. If so, they give a parent's or guardian's email, and the API emails that address a 6-digit code. The account can't be used until the student enters the code, which they do once. A code works for an hour and 5 tries, and one address gets at most 3 an hour. Sign-ups nobody confirms are deleted after 7 days. This needs email set up; without it, students under 18 can't sign up. Accounts made before this was added are not asked.

An email code shows that someone with that inbox agreed. It doesn't prove who they are.

### Student accounts and what is kept

Under **My details**, students change their name, email and password, and delete their account. A new email counts once they open the link sent to it, and new students are asked to confirm theirs the same way. Both need email set up.

Deleting an account, by the student or an admin, removes the person's details, progress and certificates. Payment records stay, because the law requires them, without the account.

Once a day the API also deletes what the Privacy Policy says is kept for 12 months, such as old applications. Applications of people marked as **taking part** stay. Copies already emailed to `APPLICATIONS_EMAIL` are in that inbox, and have to be deleted there by hand.

### Forgotten passwords

"Forgot password?" on the student sign-in page emails a link for choosing a new password, in the language the student is using. The link works once, for an hour, and using it signs the student out everywhere else. It needs email set up (see [Application emails](#application-emails)) and `SITE_URL` set to the website's address, which the link is built from. Without email, students are asked to get in touch.

### Refunds

The Refund & Cancellation Policy promises a full refund within 7 days of buying a course, even if the student has started watching, sent within 5 working days of agreeing to it. Renewals can't be refunded, except when something went wrong (charged twice, time never added) or the law requires it. Refunds are made by hand from Payments in the admin panel; the site doesn't check these rules for you. Refunding a renewal takes away only the time it added.

A refund made in the Razorpay dashboard reaches the site through the webhook. A part of the price shows as such in Payments and leaves the student's access alone; once all of it is returned, their access ends. To let them keep it, refund from the admin panel and untick the box.

### Payments

Paid courses are bought with **Razorpay**, following its recommended flow:

1. The API creates an order (or reuses the student's open one, so a second click never charges twice) and the site opens Razorpay Checkout.
2. When Checkout reports success, the API checks the payment signature, then asks Razorpay for the payment and enrols the student only if it is `captured` for that order and amount. Authorised payments are captured, for accounts that capture manually.
3. The student is emailed a receipt in the language they use the site in (through Brevo or SMTP, when set up) and can see and print every receipt under `/account`.
4. If the tab closes before the site hears back, the course page asks Razorpay about the student's open orders from the last 60 days the next time they open it, early renewals included, and the webhook catches it too. A payment reported twice counts once. Failed attempts are recorded and the student is told why.
5. Buyers in Instagram's or Facebook's in-app browser go through Razorpay's own page and are sent back to the API at `/payments/razorpay/callback`, which returns them to `SITE_URL`.

Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `apps/api/.env` (test keys start with `rzp_test_`, and keys from another project on the same Razorpay account work). Without them, paid courses show a "contact us" note instead of a Buy button. Once the API has a public address, add a webhook in the Razorpay dashboard pointing to `https://<your api address>/payments/razorpay/webhook` with the `payment.captured`, `payment.failed`, `order.paid` and `refund.processed` events, and put its secret in `RAZORPAY_WEBHOOK_SECRET`. Payments and refunds for orders this site didn't create are ignored, so sharing a Razorpay account with another site is safe. Test card numbers and UPI IDs are in Razorpay's test integration docs.

## Keys and secrets

- Every secret key lives on the API, in environment variables (`apps/api/.env` locally, the host's settings in production). `.env` files are ignored by Git and left out of the Docker image. `.env.example` lists every setting, with placeholders.
- The browser never gets a secret. Brevo, R2 and Razorpay's secret key are only used by the API. The one key the browser sees is Razorpay's key **id**, which Checkout needs and which can't move money by itself.
- Only settings that start with `NEXT_PUBLIC_` are built into the website's files. Never put a secret in one.
- CI scans every commit for keys (`.gitleaks.toml`) and builds the website with made-up secrets to prove that none reach the browser.

If a key leaks, make a new one at the provider, put it in the host's settings, and delete the old one. Removing it from Git isn't enough, because this repo is public.

## Protection against misuse

- **Large requests.** The API refuses bodies over 1 MB with a 413, before reading them. Only a signed-in admin may send more, up to `MAX_UPLOAD_MB` or `MAX_VIDEO_UPLOAD_MB`. Photos may have up to 25 megapixels, or 50 as a JPEG.
- **Wrong admin passwords.** Five in a row block one address from that email for 15 minutes. The admin can still sign in from elsewhere, until 50 wrong ones have come from all addresses together.
- **Headers.** `apps/web/next.config.ts` sends a Content-Security-Policy and other protective headers. To embed videos or load scripts from a new site, add it there.

## Redis: traffic limits, faster pages and the job queue

Redis is optional. Set `REDIS_URL` to turn it on. It does these jobs:

- **Traffic limits.** Wrong passwords, sign-ups, password resets, parents' codes, applications and contact messages are limited, as is the total number of requests from one IP address (`REQUESTS_PER_MINUTE`, 3000 by default) and from one signed-in person (`USER_REQUESTS_PER_MINUTE`, 600). Checkout, payment checks, exports and uploads have stricter limits per person and per address (`ACTION_…` and below in `constants.py`). A refused request gets a 429 with a `Retry-After` header. Redis keeps the counts when the API restarts and shares them between copies of the API. The limits for one address are generous, because a whole class can share one Wi-Fi. Emails and IP addresses are stored only as scrambled codes.
- **Whose address counts.** The API never simply believes an `X-Forwarded-For` header, because anyone can send one. It takes the visitor's address from the website when both have the same `API_PROXY_SECRET`, and otherwise from the entry that the host's own proxies added (`TRUSTED_PROXY_HOPS`).
- **Faster pages.** Answers that are read often are kept, so they don't need the database:

  | Answer | Kept for up to | Emptied by |
  | --- | --- | --- |
  | Team, site images | 1 hour | Any change in the admin panel |
  | Gallery photos, categories and albums | 30 minutes | Any change in the admin panel |
  | Courses and course categories | 5 minutes | Any change in the admin panel |
  | A student's own course list, with progress | 1 minute | The student joining, paying or finishing a lesson, or any admin change |
  | Visit statistics | 1 minute | Any change in the admin panel |

  A student's answer is stored under that student's ID, and only read after checking who is signed in. Passwords, payments and video links are never kept. The website also keeps its own copy of public pages for about a minute, as before.

- **Sign-in sessions.** The cookie is signed and names a session in Redis. Signing out deletes the session, so a copied cookie stops working on every copy of the API at once. While Redis is down, the signature and expiry date in the cookie are enough, so nobody is signed out. A new password ends all of that person's sessions, with or without Redis.
- **The job queue.** Hands out background jobs and times their retries, see [Background jobs](#background-jobs).

If Redis stops, the site keeps working: limits are counted in memory, and pages and jobs are read from the database until it is back. `/health` shows `"redis": "ok"`, `"down"` or `"off"`.

Nothing in Redis needs a backup. If it is emptied, everyone has to sign in again and pages are read from the database once.

## Running several copies

The API keeps nothing of its own that another copy would need: sign-ins, limits and the job queue are in Redis, files are in object storage (`MEDIA_STORAGE=s3`), and everything else is in the database. So any number of copies can run behind a load balancer.

- **Health checks.** `/health` says whether the copy runs and never touches the database. `/health/ready` answers 503 while the copy can't reach the database, so a load balancer sends visitors elsewhere.
- **Stopping.** On SIGTERM a copy takes no new requests, gives those at hand 10 seconds, saves the last page views, and gives its background jobs 15 seconds before another worker takes them over.
- **Migrations.** Copies that start together take turns, so each migration runs once. With `RUN_MIGRATIONS=false` a copy leaves them to the host's own step before each deploy.
- **Rushes.** Each copy checks one password at a time, because that takes 64 MB and a lot of processor time, and other requests go first. When the wait would pass about 10 seconds, or 40 are waiting, a sign-in gets a 503 with `Retry-After` at once. A request that can't get a database connection within `DB_POOL_WAIT_SECONDS` (5) gets a 503 with `Retry-After`. Keep `(DB_POOL_SIZE + DB_POOL_OVERFLOW) × copies and workers` under the database's connection limit.
- **Page views** are collected and saved every 5 seconds in one go. A crash can lose those last seconds.

Try it on your own computer: `docker compose -f docker-compose.scale.yml up --build --wait` starts two copies and two workers behind a load balancer on http://localhost:8080.

On Render, `render.yaml` describes the API. It uses the free plan, which runs one copy. The lines marked `SCALE` turn on two to five copies that grow with the processor load, for which Render needs a paid plan and a Pro workspace.

## Policies

The business name, email, phone and location in the footer, on the contact page and on the policy pages come from `legalName`, `email`, `phone` and `location` in `apps/web/src/content/en/site.ts` (the other languages translate `location` in their own `site.ts`). Empty values are not shown. They should match the KYC documents given to Razorpay.

The Privacy Policy, Terms & Conditions and Refund & Cancellation Policy (with shipping and delivery) are plain text in each language's folder in `apps/web/src/content/`: `privacy.ts`, `terms.ts` and `refunds.ts`. Change all languages together and update the date at the top of each file. Have them reviewed before relying on them legally.

## Background jobs

Work that would hold up a visitor or admin runs in the background: emails, gallery photo processing, the payments CSV file and deleting old files. The admin panel shows how it is going, and **Background jobs** lists what failed.

- **Queue and record.** Redis says which job is due and hides it from other workers while one works on it. The `jobs` table keeps each job, written in the same transaction as the payment or application it belongs to. So nothing is lost if Redis stops or forgets everything.
- **Retries.** A failed try is repeated after about 15 seconds, then 45, 135 and so on, up to an hour. After the last one (6 for an email) the job is listed as failed, where an admin can try it again or remove it. Each kind has a time limit.
- **Once only.** A receipt is queued once for each payment, and an upload sent twice with the same `Idempotency-Key` adds one photo. If the server dies between sending an email and noting it, the email may arrive twice; Brevo prevents that for a retry within 15 minutes.
- **Clean-up.** Finished jobs and their files are deleted after a day, failed ones after a week.

The API runs the jobs itself by default (`JOBS_IN_API=true`), which suits free hosting: it doesn't ask Redis or the database for work while there is none. To scale the work separately, set `JOBS_IN_API=false` on the API and start any number of workers with `apps/api/scripts/worker.sh` and the same settings, including `REDIS_URL`. `JOB_WORKERS` (2) is how many jobs one process does at a time. A stopping server lets its jobs finish for up to 15 seconds and hands the rest to another.

With `MEDIA_STORAGE=s3`, uploads and exports wait in `S3_PRIVATE_BUCKET`. Without that bucket, the admin panel falls back to processing them while the admin waits.

New kinds of job go in `app/services/job_handlers.py`.

## Application emails

Each button on the Get Involved page opens a short form for that kind of application. Submitted applications are saved in the admin panel and emailed to `APPLICATIONS_EMAIL`, with the applicant as the reply-to address, so pressing Reply answers them directly.

Email can go out through **Brevo** (used first when its key is set) or any **SMTP** server. Set these in `apps/api/.env`:

- `APPLICATIONS_EMAIL`: the inbox that receives applications.
- `MAIL_FROM`: the sender address. With Brevo it must be a verified sender in your Brevo account (Senders, Domains & Dedicated IPs > Senders). `MAIL_FROM_NAME` sets the sender name.
- Brevo: `BREVO_API_KEY`, created under SMTP & API > API Keys.
- Or SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`. For Gmail, turn on 2-step verification, create an app password at https://myaccount.google.com/apppasswords and use `smtp.gmail.com` on port 587.

If neither is set, applications are still saved and shown in the admin panel, just not emailed.

## SEO

- Every public page has its own title, description, canonical link and social share tags in every language, with `hreflang` links between the versions (`src/lib/seo.ts`).
- `/sitemap.xml` lists every page and each published gallery album in every language. `/robots.txt` points to it and keeps `/admin` out of search engines.
- A share image is generated at `/opengraph-image`. Album pages use their cover photo instead.
- Structured data (JSON-LD) describes Hawk Orbit as an educational organisation on every page, the Digital Skills Foundation Programme as a course, and albums as image galleries with breadcrumbs.

**Before going live**, set `NEXT_PUBLIC_SITE_URL` to the real address (for example `https://hawkorbit.org`). Canonical links, the sitemap and share tags are built from it. Then submit `/sitemap.xml` in Google Search Console.

## Deploying

A setup that fits the free and low tiers: the website on **Cloudflare Workers** or **Vercel**, the API and a **Postgres** database on **Railway** or **Render**, images in **Cloudflare R2**, and emails through **Brevo**.

### 1. Images: Cloudflare R2

1. Create a bucket, for example `hawk-orbit-media`.
2. Make it public: connect a custom domain such as `media.hawkorbit.org` (best), or turn on the `r2.dev` public URL.
3. Create an R2 API token with **Object Read & Write** on that bucket. Note the access key id, the secret and the S3 endpoint (`https://<account id>.r2.cloudflarestorage.com`).

### 1b. Or: Backblaze B2, with private buckets only

B2 needs no card for private buckets and stores the first 10 GB free. Downloads are free up to three times what's stored each month, and always free when they go through Cloudflare. So both buckets stay private, and the website's Worker serves their files (`apps/web/storage-proxy.ts`):

- `/storage/media/<key>`: photos. The Worker signs each request with a read-only key for the media bucket.
- `/storage/lectures/<bucket>/<key>?X-Amz-…`: lecture videos. The API signs a link for a student whose access is current, pointing at the website, and the Worker passes it to B2 unchanged. Without a valid, unexpired signature B2 refuses it.

1. In B2, create two **private** buckets, for example `hawk-orbit-media` and `hawk-orbit-videos`. Note the S3 endpoint (`https://s3.<region>.backblazeb2.com`) and its region (`us-west-004`, for example).
2. Create application keys. B2's dashboard limits a key to one bucket or to all of them, so give each bucket its own:
   - `hawk-orbit-api-media`: **Read and Write** on `hawk-orbit-media`, for the API.
   - `hawk-orbit-api-videos`: **Read and Write** on `hawk-orbit-videos`, for the API.
   - `hawk-orbit-website`: **Read Only** on `hawk-orbit-media`, for the website.

   If the account holds nothing else, one API key with access to all buckets works too: leave `S3_PRIVATE_ACCESS_KEY_ID` out.
3. On the API: `S3_ENDPOINT_URL` = the endpoint (`render.yaml` holds this project's), the media key as `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`, and the videos key as `S3_PRIVATE_ACCESS_KEY_ID` and `S3_PRIVATE_SECRET_ACCESS_KEY`. `render.yaml` already holds the bucket names (`S3_BUCKET`, `S3_PRIVATE_BUCKET`). From a Backblaze endpoint and `SITE_URL` the API works out `S3_REGION`, `S3_PUBLIC_URL=https://<website>/storage/media` and `S3_PRIVATE_DELIVERY_URL=https://<website>/storage/lectures`; set any of them to use another value.
4. On the Worker, as runtime variables: `MEDIA_READ_KEY_ID`, and `MEDIA_READ_KEY_SECRET` as an encrypted secret. `STORAGE_REGION` is read from the endpoint, and `MEDIA_BUCKET` and `LECTURE_BUCKET` default to `hawk-orbit-media` and `hawk-orbit-videos`; set them only for other names. `STORAGE_ENDPOINT` is in `wrangler.jsonc`.
5. In B2 **Caps & Alerts**, set the daily caps for storage, downloads and transactions to $0, so nothing past the free allowance can be charged.

The R2 setup above needs none of this: leave `S3_PRIVATE_DELIVERY_URL` and the Worker's storage variables empty.

### 2. API and database: Railway or Render

1. Create a Postgres database, then a service from this repo with **root directory `apps/api`**. It builds from `apps/api/Dockerfile`, which runs `scripts/start.sh`: database migrations, then the API on `$PORT`.
2. Set these variables on the API service:

   | Variable | Value |
   | --- | --- |
   | `ENVIRONMENT` | `production` |
   | `DATABASE_URL` | The database's connection URL, pasted as it is. `postgres://` and `postgresql://` are converted for the API. |
   | `REDIS_URL` | The connection URL of a Redis database added next to Postgres. Optional but recommended, see [Redis](#redis-traffic-limits-faster-pages-and-the-job-queue). |
   | `SECRET_KEY` | A long random value: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
   | `CORS_ORIGINS` | `["https://hawkorbit.org"]`, the website's address. When left out, `SITE_URL` is used. |
   | `COOKIE_SECURE` | `true` |
   | `COOKIE_SAMESITE` | `lax` if the website and API share a domain (`hawkorbit.org` and `api.hawkorbit.org`), otherwise `none` |
   | `MEDIA_STORAGE` | `s3` |
   | `S3_ENDPOINT_URL`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `S3_PUBLIC_URL` | From step 1 |
   | `API_PROXY_SECRET` | A long random value, when the website forwards API requests. Set the same value on the website |
   | `TRUSTED_PROXY_HOPS` | How many proxies the host puts in front of the API: `3` on Render |
   | `SITE_URL` | `https://hawkorbit.org`, the website's address. Receipts and password reset links are built from it. |
   | `BREVO_API_KEY`, `MAIL_FROM`, `APPLICATIONS_EMAIL` | See [Application emails](#application-emails) |

   The API refuses to start with unsafe settings, such as the default `SECRET_KEY`, a `SITE_URL` or `DATABASE_URL` on localhost, or Razorpay keys without the webhook secret, and names the setting to fix in the Render logs. Its own documentation at `/docs` is off in production.
3. Create the first admin from the service's shell: `uv run python -m app.cli create-admin`.

### Free plan: Render and Neon

The API also runs on free plans: **Render**'s free web service (described in `render.yaml`) with a **Neon** free Postgres database. Paste Neon's connection string as `DATABASE_URL`, as Neon shows it: `sslmode` and `channel_binding` are handled. Use the direct connection, not the pooled one.

- Render's free service falls asleep after 15 minutes without a request and takes about a minute to wake. The Cloudflare Worker pings `API_ORIGIN/health` every 10 minutes (`triggers.crons` in `apps/web/wrangler.jsonc`, handled in `apps/web/custom-worker.ts`) to keep it awake. `/health` doesn't touch the database, so Neon can still sleep when nobody uses the site. Render gives each workspace 750 free hours a month, enough for one service that never sleeps.
- Render's free plan has no shell. Migrations run on every start, and the first admin is created with the **Create admin** workflow (see [First admin](#first-admin)), or from your own computer against the Neon database: in `apps/api`, run `DATABASE_URL=… uv run python -m app.cli create-admin --email … --name …`. It asks for the password, or takes it from `ADMIN_PASSWORD` when that is set.
- Without `REDIS_URL` the API keeps its counters in memory. A free Upstash Redis (`rediss://…`) works too.

### 3. Website: Cloudflare Workers (or Vercel)

**Cloudflare Workers** runs the site through `@opennextjs/cloudflare` (settings in `apps/web/wrangler.jsonc` and `apps/web/open-next.config.ts`).

1. Nothing to create for the cache: the site keeps its page and data cache in a Durable Object (`apps/web/cache-store.ts`), which deploying sets up. It is part of the free Workers plan and, unlike R2, needs no card.
2. **Workers & Pages** > **Create** > **Import a repository**, pick this repo, and set:
   - Root directory: `apps/web`
   - Build command: `pnpm install --frozen-lockfile && pnpm exec opennextjs-cloudflare build`
   - Deploy command: `pnpm exec opennextjs-cloudflare deploy`
3. Under the Worker's **Settings**, add these both as **build variables** and as **variables** (runtime):

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_API_URL` | `/api` |
   | `API_PROXY_SECRET` | The same value as on the API. Add it as an encrypted runtime **secret**, not as a build variable |
   | `API_ORIGIN` | The API's address, such as `https://hawk-orbit-api.up.railway.app` |
   | `NEXT_PUBLIC_SITE_URL` | The website's address, such as `https://hawk-orbit.<your-subdomain>.workers.dev` |

With `NEXT_PUBLIC_API_URL=/api`, the browser sends every API request to the website, and `app/api/[...path]/route.ts` forwards it to `API_ORIGIN`. Sign-in cookies then belong to the website's own address, so admins and students stay signed in even though the website and the API are on unrelated addresses. Use `COOKIE_SAMESITE=lax` on the API, and set `SITE_URL` to the website's address (`CORS_ORIGINS` follows it).

Limits on the Workers Free plan: each request gets 10 ms of CPU time, which a busy page can go over (visitors then see error 1102; the $5 Workers Paid plan lifts it to 30 s), and a request body can be at most 100 MB, so set `MAX_VIDEO_UPLOAD_MB=100` on the API, or use YouTube, Vimeo or Drive links for longer videos.

Try the Workers build locally with `pnpm --filter @hawk-orbit/web cf:preview`, with `API_ORIGIN` in `apps/web/.dev.vars`.

**Vercel** also works: import the repo with **root directory `apps/web`** and set `NEXT_PUBLIC_API_URL` to the API's address and `NEXT_PUBLIC_SITE_URL` to the website's address. To use the forwarding route there too, set `NEXT_PUBLIC_API_URL=/api` and `API_ORIGIN` as above.

### New versions, and going back by itself

`.github/workflows/deploy.yml` puts a new version live. It deploys nothing until you set it up and start it.

1. All checks of CI run on the commit.
2. The API is deployed on Render, and checked while the old website still uses it.
3. The website is deployed on Cloudflare, and both are checked: do pages open, does the API reach the database, is a wrong password refused?
4. Both are watched for 15 minutes. Three bad rounds in a row count as a failure. So do server errors on more than 5% of the API's answers, once it had at least 20 answers in 5 minutes (`/health/errors`).
5. If anything fails, the old website comes back first, then the old API, and both are checked again. The run ends red, and GitHub emails whoever started it.

Set it up once:

1. Deploy the API and the website by hand first, as described above. In Render set **Auto-Deploy** to **Off** (`render.yaml` does), and in Cloudflare disconnect the Git repository from the Worker, so nothing else deploys.
2. In GitHub, open **Settings** > **Environments**, create `production`, and allow only the `main` branch. Add yourself as a **required reviewer** if every deploy should wait for your click.
3. Add these to that environment:

   | Name | Kind | Value |
   | --- | --- | --- |
   | `RENDER_API_KEY` | Secret | Render > Account Settings > API Keys |
   | `CLOUDFLARE_API_TOKEN` | Secret | Cloudflare > My Profile > API Tokens, template **Edit Cloudflare Workers** |
   | `CLOUDFLARE_ACCOUNT_ID` | Variable | Cloudflare > Workers & Pages, on the right |
   | `RENDER_SERVICE_ID` | Variable | Starts with `srv-`, in the address of the service's page |
   | `API_URL` | Variable | The API's own address, such as `https://hawk-orbit-api.onrender.com` |
   | `SITE_URL` | Variable | The website's address |

4. Start it under **Actions** > **Deploy** > **Run workflow**. To deploy every merge to `main` instead, add the variable `DEPLOY_ON_MERGE` with the value `true` for the whole repository (**Settings** > **Secrets and variables** > **Actions** > **Variables**).

Check a live site at any time, without changing anything: `python3 scripts/smoke.py --site https://… --api https://…`.

**Database changes.** A rollback never takes the database back, so the version before has to work with the new database. Add columns and tables freely, with a `server_default` for required columns. To remove or rename something, use two deploys: first stop using it, then remove it in a later one. The tests refuse a migration that breaks this (`apps/api/tests/test_migrations.py`), and CI runs the version before on a database that the pull request migrated.

**When a rollback fails**, the run says `SOMEONE HAS TO LOOK AT THIS NOW`. Go back by hand: Render > the service > **Events** > **Rollback** on the last good deploy, and Cloudflare > the Worker > **Deployments** > **Rollback**. Cancelling a run in the middle also leaves things as they are, without a rollback.

**What it can't do.** Render's free plan keeps a build for 7 days, so going back to an older one means building it again, which takes a few minutes. Cloudflare can't go back past a version that changed the Worker's bindings or Durable Objects in `wrangler.jsonc`. Settings changed on Render or Cloudflare don't come back with a rollback.

### Backups

`.github/workflows/backup.yml` backs up the database every night at 03:00 India time, for free on GitHub's runners. It dumps the database, restores the dump into an empty throwaway database to prove it works, encrypts it with a passphrase (GPG, AES-256), and uploads it to a private bucket. It keeps the last 30 days and the first backup of each of the last 12 months. The logs show only table and row counts, because a public repository's logs are public.

Set it up once the site is live:

1. In Backblaze, create a private bucket `hawk-orbit-backups` and an application key with **Read and Write** on that bucket only.
2. Make a long passphrase (`python -c "import secrets; print(secrets.token_urlsafe(32))"`) and keep a copy offline, such as in a password manager. **Without it no backup can be restored.**
3. In GitHub, in the `production` environment (see below), add the secrets `BACKUP_DATABASE_URL` (Neon's direct connection string), `BACKUP_PASSPHRASE`, `BACKUP_KEY_ID` and `BACKUP_KEY_SECRET`, and, only for another Backblaze account than the one in `backup.yml`, the variable `BACKUP_S3_ENDPOINT` (`https://s3.<region>.backblazeb2.com`; the region is read from it). Don't add a required reviewer to that environment, or the nightly run waits for a click.
4. Add the repository variable `SITE_IS_LIVE` = `true` (**Settings** > **Secrets and variables** > **Actions** > **Variables**). It also turns on the hourly check below.
5. Run it once by hand: **Actions** > **Backup** > **Run workflow**.

To restore: download a backup from the bucket, then `gpg -d hawk-orbit-YYYY-MM-DD.dump.gpg > backup.dump` (it asks for the passphrase) and `pg_restore --no-owner --no-privileges --dbname "<empty database URL>" backup.dump`. Restore into a new Neon branch or database first, check it, and only then point the API at it.

Photos and lecture videos: in Backblaze, set each bucket's **Lifecycle Settings** to **Keep prior versions for 30 days**. A deleted or replaced file can then be brought back for 30 days, and after that it stops counting toward the free storage. Keep your own copy of lecture videos, since this doesn't protect against losing the Backblaze account. Set the backups bucket the same way, not to **Keep all versions**: B2 only hides a deleted file in that mode, so the old backups would keep filling the free storage.

### Alerts

`.github/workflows/monitor.yml` checks the live site every hour (GitHub may start it some minutes late), and a failed run makes GitHub email you. It fails when the website or the API doesn't answer or can't reach the database, when more than 5% of the API's answers are errors, when a background job gave up, or when a payment had to be recovered. For that last one, the API asks Razorpay about recent unpaid orders (`POST /internal/check`, which only answers with `MONITOR_TOKEN`) and records any payment it finds, which enrols the student and sends the receipt. The alert then says to check the Razorpay webhook.

1. Make a long random value and set it as `MONITOR_TOKEN` on the API and as the secret `MONITOR_TOKEN` in the `production` environment in GitHub. That environment also needs the variables `SITE_URL` and `API_URL`.
2. Set `SITE_IS_LIVE` as above.

GitHub emails whoever last changed the schedule in the workflow file, and pauses scheduled workflows in a repository with no activity for 60 days. It warns by email first, and one click under **Actions** turns them back on.

### First admin

Render's free plan has no shell, so `.github/workflows/create-admin.yml` runs `create-admin` against the live database. Running it again for the same email gives that admin a new password and turns two-step sign-in off: the way back in for a locked-out owner.

1. In GitHub, in the `production` environment, add the secrets `ADMIN_EMAIL`, `ADMIN_NAME` and `ADMIN_PASSWORD` (at least the length the sign-in page asks for). It also uses `BACKUP_DATABASE_URL` (see [Backups](#backups)).
2. **Actions** > **Create admin** > **Run workflow** on `main`.
3. Sign in at `/admin` and turn on two-step sign-in under **My account**.
4. Delete `ADMIN_PASSWORD` from GitHub. Secrets are hidden in the public logs, so nothing personal shows there.

### Wrong admin passwords

After 5 wrong passwords in a row for an email, sign-in for that email is blocked for 15 minutes, even with the right password. Admins who are already signed in are not affected. The count is kept in Redis (see [Redis](#redis-traffic-limits-faster-pages-and-the-job-queue)). Without Redis it is kept in the API's memory, so restarting the API clears it.

### Admin sign-in across domains

The admin panel signs in with a cookie set by the API. Browsers send it most reliably when the website and API share a domain, such as `hawkorbit.org` and `api.hawkorbit.org`; use `COOKIE_SAMESITE=lax` then. If they are on different domains, such as `hawk-orbit.vercel.app` and `hawk-orbit.up.railway.app`, use `COOKIE_SAMESITE=none` with `COOKIE_SECURE=true`. Some browsers with strict privacy settings, such as Safari, block those cross-site cookies, so a shared custom domain is the dependable choice.

## Backend layout

```
apps/api/app/
├── main.py           # creates the FastAPI app and mounts the routes
├── config.py         # settings read from the environment (.env)
├── constants.py      # fixed values: field lengths, image rules, token algorithm
├── redis_store.py    # the optional Redis connection
├── middleware.py     # overall traffic limit, and emptying the page cache after admin changes
├── database.py       # engine, session factory, Base and TimestampMixin
├── dependencies.py   # shared FastAPI dependencies (DB session, signed-in admin)
├── cli.py            # admin command line tools
├── models/           # SQLAlchemy tables, one file per model
├── schemas/          # Pydantic request and response shapes, one file per area
├── services/         # business logic (auth, team, media); routes call these
└── routes/           # HTTP endpoints only, kept thin
```

To add a new area (for example programmes): add a model in `models/` and export it from `models/__init__.py`, its schemas in `schemas/`, the logic in `services/`, the endpoints in `routes/`, then include the router in `routes/__init__.py` and create a migration with `uv run alembic revision --autogenerate`.

## Branches

- `main`: stable, release-ready code
- `develop`: day-to-day work; feature branches are opened from and merged back into `develop`
