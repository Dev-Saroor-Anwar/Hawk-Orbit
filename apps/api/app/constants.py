"""Fixed values shared across the API. Values that change per environment live in config.py."""

# Admin sessions
JWT_ALGORITHM = "HS256"
MIN_PASSWORD_LENGTH = 10
# After this many wrong passwords in a row, one address can't sign in to that email for a
# while. Others still can, so a stranger's guesses don't lock an admin out.
ADMIN_LOGIN_MAX_FAILURES = 5
# But an email that is guessed from many addresses is blocked for all of them.
ADMIN_LOGIN_EMAIL_MAX_FAILURES = 50
ADMIN_LOGIN_LOCK_SECONDS = 15 * 60
# What an admin may do. Each role may also do everything the ones after it may.
# owner: admin accounts and the activity log. manager: students, payments, applications.
# editor: what the website shows, without anyone's personal details.
OWNER, MANAGER, EDITOR = "owner", "manager", "editor"
ADMIN_ROLES = (OWNER, MANAGER, EDITOR)
ADMIN_ROLE_MAX_LENGTH = 20
# The link an owner gives a new admin, or one who forgot their password.
ADMIN_PASSWORD_TOKEN_TYPE = "admin-password"
ADMIN_PASSWORD_LINK_HOURS = 72
# Two-step sign-in: how long the code may take after the password, and the code itself
# (the standard that authenticator apps follow).
TWO_STEP_TOKEN_TYPE = "admin-two-step"
TWO_STEP_MINUTES = 10
TOTP_DIGITS = 6
TOTP_PERIOD_SECONDS = 30
RECOVERY_CODE_COUNT = 8
# The activity log.
ACTIVITY_DETAIL_MAX_LENGTH = 300
ACTIVITY_KEEP_DAYS = 3 * 365
# And one address may try this often in that time, whichever emails it tries.
ADMIN_LOGIN_ADDRESS_LIMIT = 30

# Field lengths, kept in step with the database columns
EMAIL_MAX_LENGTH = 255
NAME_MAX_LENGTH = 120
POSITION_MAX_LENGTH = 120
DESCRIPTION_MAX_LENGTH = 2000
FILE_PATH_MAX_LENGTH = 255

# Request bodies. Forms and JSON are small; only signed-in admins send files.
BODY_MAX_BYTES = 1024 * 1024

# Uploaded images
ALLOWED_IMAGE_FORMATS = frozenset({"JPEG", "PNG", "WEBP"})
DEFAULT_IMAGE_MAX_SIZE = 1200
IMAGE_WEBP_QUALITY = 82
# Opening a picture takes about 4 bytes for each pixel, whatever the size of the file, and
# a small server has 512 MB in all. A JPEG with more than IMAGE_MAX_PIXELS is read at a half
# or a quarter of its size, which is still more than the site shows.
IMAGE_MAX_PIXELS = 25_000_000
JPEG_MAX_PIXELS = 50_500_000

# Team members
TEAM_PHOTO_FOLDER = "team"
TEAM_PHOTO_MAX_SIZE = 800

# Gallery
CATEGORY_NAME_MAX_LENGTH = 80
CATEGORY_SLUG_MAX_LENGTH = 90
CAPTION_MAX_LENGTH = 200
ALT_TEXT_MAX_LENGTH = 250
PROGRAMME_MAX_LENGTH = 120
GALLERY_PHOTO_FOLDER = "gallery"
GALLERY_PHOTO_MAX_SIZE = 2000
GALLERY_THUMB_MAX_SIZE = 640
GALLERY_PAGE_MAX = 500
ALBUM_TITLE_MAX_LENGTH = 120
# Smallest side, in pixels, a cropped gallery photo may have.
CROP_MIN_SIZE = 100
ALBUM_SLUG_MAX_LENGTH = 130

# Site images: fixed image spots on the website that admins fill from the panel.
SITE_IMAGE_FOLDER = "site"
SITE_IMAGE_MAX_SIZE = 2000
SITE_IMAGE_KEY_MAX_LENGTH = 60

# key: (page, section, label, aspect ratio hint shown in the admin panel)
SITE_IMAGE_SLOTS: dict[str, tuple[str, str, str, str]] = {
    "home_hero_main": ("Homepage", "Hero", "Large image", "4:5 portrait"),
    "home_hero_top": ("Homepage", "Hero", "Small image, top", "1:1 square"),
    "home_hero_bottom": ("Homepage", "Hero", "Small image, bottom", "1:1 square"),
    "home_batch_main": ("Homepage", "Founding Batch 2026", "Tall image", "3:4 portrait"),
    "home_batch_top": ("Homepage", "Founding Batch 2026", "Small image, top", "4:3 landscape"),
    "home_batch_bottom": (
        "Homepage",
        "Founding Batch 2026",
        "Small image, bottom",
        "4:3 landscape",
    ),
}

# Applications sent from the Get Involved page, and messages from the Contact page.
# slug: label shown in emails and the admin panel
APPLICATION_KINDS: dict[str, str] = {
    "student": "Student",
    "volunteer": "Volunteer",
    "mentor": "Mentor",
    "partner": "Partner",
    "contact": "Contact message",
}
CONTACT_KIND = "contact"
APPLICATION_KIND_MAX_LENGTH = 20
PHONE_MAX_LENGTH = 30
MESSAGE_MAX_LENGTH = 3000
ANSWER_LABEL_MAX_LENGTH = 80
ANSWER_MAX_LENGTH = 500
ANSWERS_MAX_COUNT = 10
# Each visitor may send this many applications per window, to slow down spam.
# A whole class can share one Wi-Fi address, so the limit for an address is generous and
# the one for each email from it is small.
APPLICATION_RATE_LIMIT = 60
APPLICATION_EMAIL_RATE_LIMIT = 5
APPLICATION_RATE_WINDOW_SECONDS = 600

# The privacy policy promises that applications and messages are gone within 12 months.
# A little less, so one is never late because the server was off for some days.
APPLICATION_KEEP_DAYS = 358
# Orders nobody paid whose student deleted their account.
ABANDONED_ORDER_DAYS = 60
# How often old personal data is cleared, how long after a start, and how soon to try again
# if that failed.
CLEAR_OLD_DATA_START_SECONDS = 60
CLEAR_OLD_DATA_SECONDS = 24 * 60 * 60
CLEAR_OLD_DATA_RETRY_SECONDS = 60 * 60

# Page views. Each page load counts, refreshes included. Visitors are told apart by a
# hash of their IP address and browser that changes every day, so no cookie is set and
# nobody can be followed from one day to the next.
PAGE_PATH_MAX_LENGTH = 300
VISITOR_HASH_LENGTH = 32
INSIGHTS_MAX_DAYS = 365
INSIGHTS_TOP_PAGES = 8
BOT_MARKERS = ("bot", "crawl", "spider", "slurp", "preview", "headless", "lighthouse")

# Courses: categories, courses and their video lessons, managed in the admin panel.
COURSE_TITLE_MAX_LENGTH = 150
COURSE_SLUG_MAX_LENGTH = 160
COURSE_SUMMARY_MAX_LENGTH = 300
# Printed on the certificate, where there is room for about three lines.
COURSE_OUTCOME_MAX_LENGTH = 200
COURSE_LEVEL_MAX_LENGTH = 40
COURSE_LANGUAGE_MAX_LENGTH = 40
COURSE_DESCRIPTION_MAX_LENGTH = 10000
COURSE_COVER_FOLDER = "courses"
COURSE_COVER_MAX_SIZE = 1600
COURSE_PRICE_MAX_INR = 1_000_000
LESSON_TITLE_MAX_LENGTH = 150
VIDEO_URL_MAX_LENGTH = 500
LESSON_DURATION_MAX_MINUTES = 1000

# Student accounts, which keep track of lessons watched and certificates earned.
STUDENT_TOKEN_TYPE = "student"
ADMIN_TOKEN_TYPE = "admin"
CERTIFICATE_CODE_LENGTH = 10
# Letters and digits that can't be mistaken for each other when typed from a printout.
CERTIFICATE_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CERTIFICATE_CODE_PREFIX = "HO"
# Each visitor may try to sign in or sign up this many times per window.
# The limit for an address is generous, because a whole class can share one Wi-Fi. Sign-in
# tries for one email from that address are limited separately.
STUDENT_AUTH_RATE_LIMIT = 150
STUDENT_SIGN_IN_RATE_LIMIT = 10
# Tries for one email from all addresses together, against guessing from many places.
STUDENT_SIGN_IN_EMAIL_LIMIT = 40
PASSWORD_RESET_RATE_LIMIT = 10
STUDENT_AUTH_RATE_WINDOW_SECONDS = 600
# "Forgot password" links: how long one works, and how many one account can be sent an hour.
PASSWORD_RESET_TOKEN_TYPE = "password-reset"
PASSWORD_RESET_MINUTES = 60
PASSWORD_RESET_EMAILS_PER_HOUR = 3
# Students under 18 finish signing up with a code emailed to a parent or guardian.
PARENT_CODE_TOKEN_TYPE = "parent-code"
PARENT_CODE_LENGTH = 6
PARENT_CODE_MINUTES = 60
PARENT_CODE_MAX_TRIES = 5
PARENT_CODE_EMAILS_PER_HOUR = 3
# The link that proves a student's email address, at sign-up and when they change it.
CONFIRM_EMAIL_TOKEN_TYPE = "confirm-email"
CONFIRM_EMAIL_HOURS = 24
CONFIRM_EMAILS_PER_HOUR = 3
# Sign-ups a parent never confirmed are deleted after this many days.
UNCONFIRMED_SIGNUP_DAYS = 7

# Every address may make REQUESTS_PER_MINUTE requests (config.py) per window.
FLOOD_WINDOW_SECONDS = 60
# Costly actions, for each signed-in person every ACTION_WINDOW_SECONDS. One address may do
# them ACTION_ADDRESS_FACTOR times as often, because a class can share one Wi-Fi.
ACTION_WINDOW_SECONDS = 600
ACTION_ADDRESS_FACTOR = 20
CHECKOUT_LIMIT = 15  # makes an order at Razorpay
PAYMENT_CHECK_LIMIT = 60  # asks Razorpay; the website does this every 5 seconds for a minute
EXPORT_LIMIT = 10  # reads every payment
UPLOAD_LIMIT = 600  # processes an image or stores a video; batches send many
# How long Redis keeps each kind of answer. Changes in the admin panel empty them at once,
# so for public pages this only bounds mistakes: shorter for what can cost someone money.
SITE_CACHE_SECONDS = 60 * 60  # the team and the fixed images, which rarely change
GALLERY_CACHE_SECONDS = 30 * 60
COURSE_CACHE_SECONDS = 5 * 60
# A student's own courses. Emptied when they enrol, finish a lesson or pay.
STUDENT_CACHE_SECONDS = 60
# Longer than STUDENT_CACHE_SECONDS, so an answer never outlives the edition it belongs to.
STUDENT_EDITION_SECONDS = 24 * 60 * 60
# Visit statistics are never emptied by new visits, so they run up to a minute behind.
INSIGHTS_CACHE_SECONDS = 60
# The photo list is only kept for the sizes the website asks for, so made-up queries can't
# fill Redis. Keep in step with getGalleryPhotos() in apps/web.
CACHED_PHOTO_LIMITS = frozenset({5, 16, GALLERY_PAGE_MAX})

# Long admin lists can be asked for one page at a time, with ``limit`` and ``offset``. The
# answer keeps its shape; how many there are in all is in these headers.
LIST_PAGE_MAX = 200
TOTAL_HEADER = "X-Total-Count"
UNREAD_HEADER = "X-Unread-Count"

# Background jobs. A failed try is repeated after about 15 seconds, then 45, 135 and so on.
JOB_RETRY_BASE_SECONDS = 15
JOB_RETRY_FACTOR = 3
JOB_RETRY_MAX_SECONDS = 3600
# A worker that says nothing for this long after a job should have ended is taken for dead.
JOB_LOCK_MARGIN_SECONDS = 30
# How long Redis hides a job that was taken. Longer than any job's own time limit.
JOB_LEASE_SECONDS = 360
# How long a stopping server waits for its jobs. Hosts usually kill it after 30 seconds.
JOB_STOP_SECONDS = 15
# For a worker process: how long one wait for news from Redis lasts, and how often it looks
# in the database while Redis is down.
JOB_LISTEN_SECONDS = 60
JOB_POLL_SECONDS = 5
# Finished jobs and their files are kept for a while, and cleaned up at most this often.
JOB_KEEP_DAYS = 1
JOB_FAILED_KEEP_DAYS = 7
JOB_TIDY_SECONDS = 3600
# How many jobs the admin panel can follow in one request.
JOB_IDS_MAX = 100
UPLOAD_FOLDER = "uploads"
EXPORT_FOLDER = "exports"

# Database constraint names, so Alembic migrations get predictable names
DB_NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

# Lecture videos uploaded to the site, and how long a playing link lasts.
LESSON_VIDEO_FOLDER = "videos"
LESSON_VIDEO_NAME_MAX_LENGTH = 255
VIDEO_TOKEN_TYPE = "video"
VIDEO_LINK_HOURS = 6
# The link to the file itself, which the bucket checks and can't be taken back.
VIDEO_FILE_LINK_HOURS = 2

# Paid courses: how long one purchase lasts and what renewing costs, unless the course
# says otherwise. A course with 0 months never expires.
COURSE_ACCESS_MONTHS_DEFAULT = 4
COURSE_ACCESS_MONTHS_MAX = 120
COURSE_RENEWAL_PRICE_DEFAULT_INR = 50
# Students can renew this many days before their access ends, as well as after.
RENEW_EARLY_DAYS = 15

# How many sign-ins may be under way at once, and how long the last of them may have to
# wait. A small server reaches the second limit much sooner.
PASSWORD_QUEUE_MAX = 40
PASSWORD_WAIT_MAX_SECONDS = 10
# How much sooner than a password check everything else gets the processor (nice, 0 to 19).
PASSWORD_NICENESS = 10

# How long "ready" is remembered, and how long the database may take to answer.
READY_CHECK_SECONDS = 5
READY_TIMEOUT_SECONDS = 5

# Page views are saved together, this often or once this many are waiting. When the
# database is down, at most the second number is kept in memory.
VISIT_SAVE_SECONDS = 5
VISIT_BATCH_SIZE = 500
VISIT_WAITING_MAX = 20_000

# Server errors are counted over this long, and mean something from this many answers.
ERROR_WINDOW_SECONDS = 300
ERROR_MIN_ANSWERS = 20
