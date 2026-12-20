# Hawk Orbit

Official website of **Hawk Orbit**, an education initiative that makes practical education, digital skills and learning opportunities accessible to people who deserve them but cannot afford them.

> Opportunities should reach those who deserve them, not just those who can afford them.

## What's in this repo

| Path | What it is | Stack |
| --- | --- | --- |
| `apps/web` | Public website and admin panel for managing programmes, gallery, updates and enquiries | Next.js (App Router), TypeScript, Tailwind CSS, pnpm |
| `apps/api` | Backend API, admin authentication, image uploads and form handling | Python 3.13, FastAPI, SQLAlchemy, Alembic, uv |
| `docker-compose.yml` | Local PostgreSQL database | PostgreSQL 17 |

## Requirements

- Node.js 22 or newer
- pnpm 10 (`corepack enable` sets it up)
- uv (https://docs.astral.sh/uv/)
- Docker, for the local database

## Getting started

```bash
# 1. Install dependencies
pnpm install
cd apps/api && uv sync && cd ../..

# 2. Create local env files
cp apps/web/.env.example apps/web/.env.local
cp apps/api/.env.example apps/api/.env

# 3. Start the database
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
| `pnpm db:up` / `pnpm db:down` | Start or stop the local database |
| `pnpm db:migrate` | Apply database migrations |
| `pnpm admin:create --email … --name …` | Create an admin, or reset their password |

## Website sections

Home, About Us, Our Work, Programmes, Gallery, Get Involved and Contact, plus an admin panel to add programmes, upload and categorise photos, publish updates, edit homepage content, update impact statistics and manage enquiries.

## Admin panel

Sign in at `/admin`. Admins can manage:

- **Applications**: everyone who applied from the Get Involved page as a student, volunteer, mentor or partner, with their answers. Filter by type, mark as read, reply by email or delete.
- **Site images**: the fixed image spots on the website, such as the three homepage hero images and the Founding Batch 2026 images. Each spot shows its shape, takes an upload or a photo picked from the gallery, and has its own alt text. A new upload opens an editor set to the spot's shape so it can be cropped and rotated before saving, and a saved image can be cropped or rotated later. Empty spots show the branded placeholder.
- **Gallery**: upload a batch of photos at once with a shared category, programme and date, then add captions, alt text and descriptions one by one. Photos can be hidden, or featured on the homepage. A photo's image can be rotated, cropped (free or to a fixed shape) or replaced without losing its details. Categories can be added, renamed and deleted; the eight from the website brief are created by the first gallery migration.
- **Albums**: group gallery photos into albums, such as one for each day of a programme. Each album has a title, an optional date and description, and a cover photo. Photos can be uploaded straight into an album or added from the gallery. Albums show at the top of the Gallery page, each with its own page.
- **Team members**: name, optional position, description, photo, display order, and whether they show on the site.

Uploaded images are checked, resized and saved as WebP under `apps/api/uploads/`. Gallery photos get a full-size copy (up to 2000px) and a thumbnail (640px).

## Application emails

Each button on the Get Involved page opens a short form for that kind of application. Submitted applications are saved in the admin panel and emailed to `APPLICATIONS_EMAIL`, with the applicant as the reply-to address, so pressing Reply answers them directly.

Email can go out through **Brevo** (used first when its key is set) or any **SMTP** server. Set these in `apps/api/.env`:

- `APPLICATIONS_EMAIL`: the inbox that receives applications.
- `MAIL_FROM`: the sender address. With Brevo it must be a verified sender in your Brevo account (Senders, Domains & Dedicated IPs > Senders). `MAIL_FROM_NAME` sets the sender name.
- Brevo: `BREVO_API_KEY`, created under SMTP & API > API Keys.
- Or SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`. For Gmail, turn on 2-step verification, create an app password at https://myaccount.google.com/apppasswords and use `smtp.gmail.com` on port 587.

If neither is set, applications are still saved and shown in the admin panel, just not emailed.

## SEO

- Every public page has its own title, description, canonical link and social share tags (`src/lib/seo.ts`).
- `/sitemap.xml` lists every page and each published gallery album. `/robots.txt` points to it and keeps `/admin` out of search engines.
- A share image is generated at `/opengraph-image`. Album pages use their cover photo instead.
- Structured data (JSON-LD) describes Hawk Orbit as an educational organisation on every page, the Digital Skills Foundation Programme as a course, and albums as image galleries with breadcrumbs.

**Before going live**, set `NEXT_PUBLIC_SITE_URL` to the real address (for example `https://hawkorbit.org`). Canonical links, the sitemap and share tags are built from it. Then submit `/sitemap.xml` in Google Search Console.

## Backend layout

```
apps/api/app/
├── main.py           # creates the FastAPI app and mounts the routes
├── config.py         # settings read from the environment (.env)
├── constants.py      # fixed values: field lengths, image rules, token algorithm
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
