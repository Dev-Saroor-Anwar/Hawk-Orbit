"""Turning the video links admins paste into something the website can play."""

import re
from urllib.parse import parse_qs, urlparse

from app.schemas.course import Video

_YOUTUBE_ID = re.compile(r"^[A-Za-z0-9_-]{6,20}$")
_VIDEO_FILE = re.compile(r"\.(mp4|webm|ogv|ogg|mov|m4v)$", re.IGNORECASE)


def _youtube_id(host: str, path: str, query: str) -> str | None:
    parts = [p for p in path.split("/") if p]
    if host == "youtu.be":
        candidate = parts[0] if parts else ""
    elif parts and parts[0] == "watch":
        candidate = parse_qs(query).get("v", [""])[0]
    elif len(parts) >= 2 and parts[0] in ("embed", "shorts", "live", "v"):
        candidate = parts[1]
    else:
        return None
    return candidate if _YOUTUBE_ID.match(candidate) else None


def parse_video_url(url: str) -> Video | None:
    """Work out how to play a link, or return None if it isn't a supported video link.

    Supported: YouTube (watch, youtu.be, shorts, embed), Vimeo, Google Drive file links,
    and direct links to video files (.mp4, .webm…) such as files in the R2 bucket.
    """
    url = url.strip()
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None
    host = parsed.netloc.lower().split(":")[0].removeprefix("www.").removeprefix("m.")
    parts = [p for p in parsed.path.split("/") if p]

    if host in ("youtube.com", "youtu.be", "youtube-nocookie.com", "music.youtube.com"):
        video_id = _youtube_id(host, parsed.path, parsed.query)
        if video_id is None:
            return None
        return Video(
            provider="youtube",
            embed_url=f"https://www.youtube-nocookie.com/embed/{video_id}?rel=0&modestbranding=1",
        )

    if host in ("vimeo.com", "player.vimeo.com"):
        numbers = [p for p in parts if p.isdigit()]
        if not numbers:
            return None
        video_id = numbers[0]
        # Unlisted Vimeo links carry a privacy hash after the id: vimeo.com/123/abc123.
        after = parts[parts.index(video_id) + 1 :]
        privacy = parse_qs(parsed.query).get("h", [""])[0] or (
            after[0] if after and re.fullmatch(r"[0-9a-f]{6,}", after[0]) else ""
        )
        embed = f"https://player.vimeo.com/video/{video_id}"
        return Video(provider="vimeo", embed_url=f"{embed}?h={privacy}" if privacy else embed)

    if host == "drive.google.com":
        file_id = None
        if len(parts) >= 3 and parts[0] == "file" and parts[1] == "d":
            file_id = parts[2]
        else:
            file_id = parse_qs(parsed.query).get("id", [None])[0]
        if not file_id or not re.fullmatch(r"[A-Za-z0-9_-]{10,}", file_id):
            return None
        return Video(
            provider="drive", embed_url=f"https://drive.google.com/file/d/{file_id}/preview"
        )

    if parsed.scheme == "https" and _VIDEO_FILE.search(parsed.path):
        return Video(provider="file", embed_url=url)

    return None
