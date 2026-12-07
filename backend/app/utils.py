"""Utility helpers for URL validation, platform detection, and safe filenames."""

from __future__ import annotations

import re
import unicodedata
from urllib.parse import quote, urlparse

SUPPORTED_PLATFORMS: dict[str, tuple[str, ...]] = {
    "youtube": ("youtube.com", "youtu.be", "youtube-nocookie.com"),
    "tiktok": ("tiktok.com", "vm.tiktok.com", "vt.tiktok.com"),
    "instagram": ("instagram.com", "instagr.am"),
    "facebook": ("facebook.com", "fb.watch", "fb.com", "m.facebook.com", "web.facebook.com"),
}


def normalize_url(url: str) -> str:
    """Normalize a user-provided URL, adding https:// if scheme is omitted."""
    cleaned = (url or "").strip()
    if cleaned and not cleaned.startswith(("http://", "https://")):
        if "." in cleaned.split("/")[0]:
            cleaned = f"https://{cleaned}"
    return cleaned


def detect_platform(url: str) -> str | None:
    """Return canonical platform key if the URL belongs to a supported site."""
    if not url or not isinstance(url, str):
        return None
    cleaned = normalize_url(url)
    if not cleaned.startswith(("http://", "https://")):
        return None

    parsed = urlparse(cleaned)
    host = (parsed.hostname or "").lower()
    if not host:
        return None

    for platform, domains in SUPPORTED_PLATFORMS.items():
        for domain in domains:
            if host == domain or host.endswith(f".{domain}"):
                return platform
    return None


def sanitize_filename(title: str, max_length: int = 100, max_bytes: int = 160) -> str:
    """Sanitize a video title into a clean, cross-platform safe filename stem.

    Enforces both character length and UTF-8 byte length so multi-byte scripts
    (e.g. Sinhala, Tamil, CJK, emojis) never exceed Linux/macOS/Windows limits.
    """
    if not title or not title.strip():
        return "downloaded_media"

    # Normalize Unicode while keeping readable characters
    normalized = unicodedata.normalize("NFKC", title).strip()
    # Replace characters illegal on Windows/macOS/Linux filesystems
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', " ", normalized)
    # Collapse repeated whitespace and dots at ends
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ._-")
    if not cleaned:
        return "downloaded_media"

    if len(cleaned) > max_length:
        cleaned = cleaned[:max_length].rstrip(" ._-")

    # Truncate cleanly on UTF-8 character boundaries to stay within max_bytes
    encoded = cleaned.encode("utf-8")
    if len(encoded) > max_bytes:
        cleaned = encoded[:max_bytes].decode("utf-8", errors="ignore").rstrip(" ._-")

    return cleaned or "downloaded_media"


def build_content_disposition(filename: str) -> str:
    """Build RFC 5987 Content-Disposition header supporting Unicode filenames."""
    # ASCII fallback
    ascii_fallback = (
        unicodedata.normalize("NFKD", filename)
        .encode("ascii", "ignore")
        .decode("ascii")
        .replace('"', "")
        .strip()
    )
    if not ascii_fallback or ascii_fallback.startswith("."):
        ext = filename.rsplit(".", 1)[-1] if "." in filename else "bin"
        ascii_fallback = f"download.{ext}"

    utf8_encoded = quote(filename, safe="")
    return f"attachment; filename=\"{ascii_fallback}\"; filename*=UTF-8''{utf8_encoded}"


def format_duration(seconds: int | float | None) -> str:
    """Format seconds into MM:SS or HH:MM:SS."""
    if seconds is None or seconds < 0:
        return "0:00"
    total = int(seconds)
    hours, rem = divmod(total, 3600)
    minutes, secs = divmod(rem, 60)
    if hours > 0:
        return f"{hours}:{minutes:02d}:{secs:02d}"
    return f"{minutes}:{secs:02d}"


def format_filesize(size_bytes: int | float | None) -> str | None:
    """Format bytes into human-readable size string."""
    if not size_bytes or size_bytes <= 0:
        return None
    units = ["B", "KB", "MB", "GB"]
    size = float(size_bytes)
    for unit in units:
        if size < 1024 or unit == units[-1]:
            return f"{size:.1f} {unit}" if unit != "B" else f"{int(size)} B"
        size /= 1024
    return None
