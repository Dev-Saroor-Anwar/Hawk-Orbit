"""Fixed values shared across the API. Values that change per environment live in config.py."""

# Admin sessions
JWT_ALGORITHM = "HS256"
MIN_PASSWORD_LENGTH = 10

# Field lengths, kept in step with the database columns
EMAIL_MAX_LENGTH = 255
NAME_MAX_LENGTH = 120
POSITION_MAX_LENGTH = 120
DESCRIPTION_MAX_LENGTH = 2000
FILE_PATH_MAX_LENGTH = 255

# Uploaded images
ALLOWED_IMAGE_FORMATS = frozenset({"JPEG", "PNG", "WEBP"})
DEFAULT_IMAGE_MAX_SIZE = 1200
IMAGE_WEBP_QUALITY = 82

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

# Database constraint names, so Alembic migrations get predictable names
DB_NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}
