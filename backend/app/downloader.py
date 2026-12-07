"""Core media analysis, downloading, FFmpeg conversion, and auto-cleanup service."""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal

import yt_dlp

from .schemas import (
    AudioQualityOption,
    DownloadFileItem,
    JobStatusResponse,
    QualityOption,
    VideoInfoResponse,
)
from .utils import detect_platform, format_duration, format_filesize, normalize_url, sanitize_filename

logger = logging.getLogger("vexel.downloader")

AUDIO_QUALITIES: list[AudioQualityOption] = [
    AudioQualityOption(bitrate=320, label="320 kbps MP3", badge="Studio"),
    AudioQualityOption(bitrate=256, label="256 kbps MP3", badge="High"),
    AudioQualityOption(bitrate=192, label="192 kbps MP3", badge="Balanced"),
    AudioQualityOption(bitrate=128, label="128 kbps MP3", badge="Compact"),
]


def _quality_badge(height: int) -> str | None:
    if height >= 2160:
        return "4K UHD"
    if height >= 1440:
        return "2K QHD"
    if height >= 1080:
        return "Full HD"
    if height >= 720:
        return "HD"
    if height >= 480:
        return "SD"
    return None


def _normalize_netscape_cookies(raw_text: str) -> str | None:
    """Normalize Netscape or JSON-exported cookies into strict Netscape HTTP Cookie File format.

    Handles:
      - UTF-8 BOM & Windows CRLF line endings
      - JSON cookie exports (e.g., Cookie-Editor / EditThisCookie) -> Netscape TSV
      - Missing '# Netscape HTTP Cookie File' header line
      - Spaces replacing tabs during copy-paste into Render Secret Files / Env Vars
    """
    text = raw_text.lstrip("\ufeff").strip()
    if not text:
        return None

    # 1. Auto-convert JSON cookie exports to Netscape format
    if text.startswith("[") or text.startswith("{"):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, dict) and isinstance(parsed.get("cookies"), list):
                parsed = parsed["cookies"]
            if isinstance(parsed, list):
                lines = ["# Netscape HTTP Cookie File", "# Converted from JSON export", ""]
                valid_count = 0
                for item in parsed:
                    if not isinstance(item, dict):
                        continue
                    domain = str(item.get("domain") or "").strip()
                    name = str(item.get("name") or "").strip()
                    value = str(item.get("value") or "")
                    if not domain or not name:
                        continue
                    include_sub = "TRUE" if domain.startswith(".") else "FALSE"
                    path = str(item.get("path") or "/")
                    secure = "TRUE" if item.get("secure") else "FALSE"
                    exp_raw = item.get("expirationDate") or item.get("expiry") or item.get("expires") or 0
                    try:
                        expiry = str(max(0, int(float(exp_raw))))
                    except (TypeError, ValueError):
                        expiry = "0"
                    lines.append(f"{domain}\t{include_sub}\t{path}\t{secure}\t{expiry}\t{name}\t{value}")
                    valid_count += 1
                if valid_count > 0:
                    return "\n".join(lines) + "\n"
        except json.JSONDecodeError:
            pass

    # 2. Normalize Netscape text format
    out_lines = ["# Netscape HTTP Cookie File"]
    valid_entries = 0
    for raw_line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith("#"):
            # Preserve #HttpOnly_ cookie rows, skip duplicate comment headers
            if line.startswith("#HttpOnly_"):
                parts = line.split("\t")
                if len(parts) < 7:
                    parts = re.split(r"\s+", line, maxsplit=6)
                if len(parts) == 7:
                    out_lines.append("\t".join(parts))
                    valid_entries += 1
            continue

        parts = line.split("\t")
        if len(parts) < 7:
            parts = re.split(r"\s+", line, maxsplit=6)
        if len(parts) == 7:
            out_lines.append("\t".join(parts))
            valid_entries += 1

    # 3. Support raw browser "Cookie: name=value; name2=value2" header strings
    if "=" in text and ";" in text and "\n" not in text:
        header_body = text[7:].strip() if text.lower().startswith("cookie:") else text
        header_lines = ["# Netscape HTTP Cookie File"]
        header_count = 0
        for pair in header_body.split(";"):
            if "=" not in pair:
                continue
            name, value = pair.split("=", 1)
            name = name.strip()
            value = value.strip()
            if name:
                header_lines.append(f".youtube.com\tTRUE\t/\tTRUE\t2147483647\t{name}\t{value}")
                header_count += 1
        if header_count > 0:
            return "\n".join(header_lines) + "\n"

    if valid_entries == 0:
        return None
    return "\n".join(out_lines) + "\n"


def _collect_merged_cookie_lines() -> tuple[list[str], list[str]]:
    """Collect and merge cookies from ALL configured Render Secret Files & env vars.

    Supports keeping YouTube, Instagram, Facebook, and TikTok cookies in separate
    Render Secret Files (e.g., /etc/secrets/youtube_cookies.txt + /etc/secrets/instagram_cookies.txt)
    or in one combined /etc/secrets/cookies.txt without one ever overwriting the other.
    """
    raw_sources: list[tuple[str, str]] = []
    seen_paths: set[str] = set()

    candidates: list[str] = []
    for env_path_var in ("COOKIES_FILE", "YOUTUBE_COOKIES_FILE", "INSTAGRAM_COOKIES_FILE"):
        val = os.getenv(env_path_var)
        if val:
            candidates.append(val)

    candidates.extend([
        "/etc/secrets/cookies.txt",
        "/etc/secrets/youtube_cookies.txt",
        "/etc/secrets/instagram_cookies.txt",
        "/app/backend/cookies.txt",
        "/app/cookies.txt",
    ])

    secrets_dir = Path("/etc/secrets")
    if secrets_dir.is_dir():
        for entry in sorted(secrets_dir.iterdir()):
            if entry.is_file():
                candidates.append(str(entry))

    for candidate in candidates:
        if not candidate:
            continue
        p = Path(candidate)
        if p.is_file():
            resolved = str(p.resolve())
            if resolved in seen_paths:
                continue
            seen_paths.add(resolved)
            try:
                text = p.read_text(encoding="utf-8", errors="ignore")
                if text.strip():
                    raw_sources.append((p.name, text))
            except OSError as exc:  # pragma: no cover - defensive
                logger.warning("Failed to read cookie file %s: %s", candidate, exc)

    for env_var in ("YTDLP_COOKIES", "YOUTUBE_COOKIES", "INSTAGRAM_COOKIES"):
        val = os.getenv(env_var)
        if val and val.strip():
            raw_sources.append((env_var, val))

    for b64_var in ("YTDLP_COOKIES_B64", "YOUTUBE_COOKIES_B64", "INSTAGRAM_COOKIES_B64"):
        val = os.getenv(b64_var)
        if val and val.strip():
            try:
                decoded = base64.b64decode(val.strip()).decode("utf-8", errors="ignore")
                if decoded.strip():
                    raw_sources.append((b64_var, decoded))
            except Exception as exc:  # pragma: no cover - defensive
                logger.warning("Failed to decode %s: %s", b64_var, exc)

    merged_rows: list[str] = []
    seen_row_keys: set[tuple[str, str]] = set()
    used_sources: list[str] = []

    for source_name, raw_text in raw_sources:
        normalized = _normalize_netscape_cookies(raw_text)
        if not normalized:
            logger.warning("Cookie source '%s' could not be parsed; skipping.", source_name)
            continue
        added_from_source = 0
        for line in normalized.splitlines():
            if not line or (line.startswith("#") and not line.startswith("#HttpOnly_")):
                continue
            parts = line.split("\t")
            if len(parts) != 7:
                continue
            key = (parts[0].lower(), parts[5])
            if key not in seen_row_keys:
                seen_row_keys.add(key)
                merged_rows.append(line)
                added_from_source += 1
        if added_from_source > 0:
            used_sources.append(source_name)

    return merged_rows, used_sources


def get_cookie_diagnostics() -> dict[str, object]:
    """Return safe, non-sensitive cookie status for /api/health."""
    rows, sources = _collect_merged_cookie_lines()
    domains = set()
    yt_cookie_names = set()
    for row in rows:
        parts = row.split("\t")
        if len(parts) == 7:
            domain = parts[0].lower().removeprefix("#httponly_")
            domains.add(domain)
            if "youtube.com" in domain or "google.com" in domain:
                yt_cookie_names.add(parts[5])

    has_yt = any("youtube.com" in d or "google.com" in d for d in domains)
    has_yt_auth = bool(
        yt_cookie_names
        & {"SID", "HSID", "SSID", "LOGIN_INFO", "__Secure-1PSID", "__Secure-3PSID", "SAPISID"}
    )
    has_ig = any("instagram.com" in d for d in domains)
    return {
        "cookies_configured": len(rows) > 0,
        "youtube_cookies": has_yt,
        "youtube_signed_in_cookies": has_yt_auth,
        "instagram_cookies": has_ig,
        "cookie_count": len(rows),
        "cookie_sources": sources,
    }


def _get_cookie_file() -> str | None:
    """Write merged, normalized Netscape cookies to a writable temp file for yt-dlp."""
    rows, _sources = _collect_merged_cookie_lines()
    if not rows:
        return None

    writable_target = Path(tempfile.gettempdir()) / "vexel_ytdlp_cookies.txt"
    content = "# Netscape HTTP Cookie File\n" + "\n".join(rows) + "\n"
    try:
        writable_target.write_text(content, encoding="utf-8")
        return str(writable_target)
    except OSError as exc:  # pragma: no cover - defensive
        logger.warning("Failed to write normalized cookie file: %s", exc)
        return None


def _base_ydl_opts(platform: str | None = None) -> dict[str, Any]:
    opts: dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "nocheckcertificate": True,
        "geo_bypass": True,
        "socket_timeout": 30,
        "retries": 3,
        "fragment_retries": 3,
    }
    if platform == "youtube":
        # Let yt-dlp's default cookie-compatible client strategy (with Node 22 EJS)
        # run without forcing 'tv' or a mismatched User-Agent header.
        pass
    else:
        # Keep TikTok, Facebook, and Instagram headers unchanged
        opts["http_headers"] = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/131.0.0.0 Safari/537.36"
            )
        }
    node_bin = shutil.which("node")
    if node_bin:
        opts["js_runtimes"] = {"node": {"path": node_bin}}
    cookie_file = _get_cookie_file()
    if cookie_file:
        opts["cookiefile"] = cookie_file
    return opts


def _extract_video_qualities(info: dict[str, Any]) -> list[QualityOption]:
    """Build a deduplicated, sorted list of available MP4 video qualities."""
    formats = info.get("formats") or []
    best_audio_size = 0
    for fmt in formats:
        if fmt.get("vcodec") == "none" and fmt.get("acodec") not in (None, "none"):
            size = fmt.get("filesize") or fmt.get("filesize_approx") or 0
            if size > best_audio_size:
                best_audio_size = int(size)

    by_height: dict[int, dict[str, Any]] = {}
    for fmt in formats:
        vcodec = fmt.get("vcodec")
        if not vcodec or vcodec == "none":
            continue
        height = fmt.get("height")
        if not height or not isinstance(height, (int, float)):
            continue
        height = int(height)
        if height < 144:
            continue

        ext = (fmt.get("ext") or "mp4").lower()
        fps = fmt.get("fps")
        fps_int = int(round(fps)) if isinstance(fps, (int, float)) and fps > 0 else None
        has_audio = fmt.get("acodec") not in (None, "none")
        raw_size = fmt.get("filesize") or fmt.get("filesize_approx")
        total_size = int(raw_size) if raw_size else None
        if total_size and not has_audio and best_audio_size:
            total_size += best_audio_size

        tbr = fmt.get("tbr") or 0
        # Prefer mp4 / h264 streams, then higher bitrate
        score = (1 if ext == "mp4" else 0, 1 if "avc" in str(vcodec).lower() else 0, tbr)

        existing = by_height.get(height)
        if existing is None or score > existing["_score"]:
            by_height[height] = {
                "_score": score,
                "height": height,
                "fps": fps_int,
                "filesize": total_size,
                "has_audio": True,  # yt-dlp merges audio automatically when needed
            }

    options: list[QualityOption] = []
    for height in sorted(by_height.keys(), reverse=True):
        item = by_height[height]
        fps_suffix = f" {item['fps']}fps" if item["fps"] and item["fps"] >= 50 else ""
        options.append(
            QualityOption(
                id=f"{height}p",
                label=f"{height}p{fps_suffix}",
                height=height,
                fps=item["fps"],
                ext="mp4",
                filesize=item["filesize"],
                filesize_text=format_filesize(item["filesize"]),
                has_audio=True,
                badge=_quality_badge(height),
            )
        )

    if not options:
        # Fallback for short-form reels/clips that don't expose height metadata
        fallback_size = info.get("filesize") or info.get("filesize_approx")
        options.append(
            QualityOption(
                id="best",
                label="Best Available",
                height=1080,
                fps=None,
                ext="mp4",
                filesize=int(fallback_size) if fallback_size else None,
                filesize_text=format_filesize(fallback_size),
                has_audio=True,
                badge="HD",
            )
        )

    return options


def _extract_instagram_reel_fallback_url(url: str) -> str | None:
    """Convert an Instagram /p/<shortcode>/ URL to /reel/<shortcode>/ as fallback."""
    match = re.search(r"instagram\.com/(?:p|tv)/([A-Za-z0-9_-]+)", url)
    if match:
        return f"https://www.instagram.com/reel/{match.group(1)}/"
    return None


def _pick_first_video_entry(info: dict[str, Any]) -> dict[str, Any] | None:
    """For playlist/carousel responses (e.g. Instagram multi-slide posts), pick the first video."""
    if info.get("_type") != "playlist":
        return info
    entries = [e for e in (info.get("entries") or []) if isinstance(e, dict)]
    if not entries:
        return None
    for entry in entries:
        formats = entry.get("formats") or []
        has_video = any(
            fmt.get("vcodec") not in (None, "none") for fmt in formats
        ) or entry.get("vcodec") not in (None, "none")
        if has_video:
            return entry
    return entries[0]


def analyze_url_sync(url: str) -> VideoInfoResponse:
    """Synchronously inspect a media URL and return metadata & qualities."""
    normalized = normalize_url(url)
    platform = detect_platform(normalized)
    if not platform:
        raise ValueError(
            "Unsupported URL. Please enter a valid YouTube, TikTok, Instagram, or Facebook link."
        )

    opts = _base_ydl_opts(platform)
    opts["skip_download"] = True
    opts["check_formats"] = False
    opts["format"] = "bestvideo*+bestaudio/best"
    if platform == "instagram":
        # Allow inspecting multi-slide Instagram carousels so video slides aren't missed
        opts["noplaylist"] = False
        opts["playlistend"] = 10

    target_url = normalized
    info: dict[str, Any] | None = None
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(target_url, download=False)
    except yt_dlp.utils.DownloadError as exc:
        msg = str(exc)
        lower_msg = msg.lower()

        # Instagram /p/<id>/ posts that are actually reels or gated often work via /reel/<id>/
        if platform == "instagram" and "there is no video in this post" in lower_msg:
            reel_url = _extract_instagram_reel_fallback_url(normalized)
            if reel_url and reel_url != normalized:
                try:
                    with yt_dlp.YoutubeDL(opts) as ydl:
                        info = ydl.extract_info(reel_url, download=False)
                        target_url = reel_url
                except Exception:
                    info = None

        if info is None:
            if "confirm you" in lower_msg and "bot" in lower_msg:
                diag = get_cookie_diagnostics()
                if diag.get("youtube_signed_in_cookies"):
                    raise ValueError(
                        "YouTube rejected or expired the current cookies on this server IP. "
                        "Export fresh YouTube cookies from a new Incognito window (sign in to YouTube, "
                        "export cookies.txt, then immediately close the Incognito window) and update "
                        "your Render Secret File."
                    ) from exc
                raise ValueError(
                    "YouTube requires authentication from this server IP. "
                    "Add a signed-in YouTube cookies.txt Secret File (/etc/secrets/cookies.txt) "
                    "in Render to enable YouTube downloads."
                ) from exc
            if platform == "instagram" and (
                "there is no video in this post" in lower_msg
                or "empty media response" in lower_msg
                or "login required" in lower_msg
            ):
                raise ValueError(
                    "No downloadable video was found in this Instagram post. "
                    "It may be a photo-only post, or Instagram may require Instagram cookies "
                    "in Render's cookies.txt when accessed from a cloud server."
                ) from exc
            if "Private video" in msg or "login" in lower_msg:
                raise ValueError("This video is private or requires login and cannot be accessed.") from exc
            if "Video unavailable" in msg:
                raise ValueError("This video is unavailable or has been removed.") from exc
            raise ValueError(f"Could not fetch video information: {msg.splitlines()[-1]}") from exc
    except Exception as exc:
        raise ValueError(f"Failed to analyze URL: {exc}") from exc

    if not info:
        raise ValueError("No media information could be extracted from this URL.")

    picked = _pick_first_video_entry(info)
    if not picked:
        raise ValueError("No downloadable media found at this URL.")
    info = picked

    # If carousel entry has its own direct webpage_url, use it for downloading
    resolved_url = info.get("webpage_url") or target_url
    title = info.get("title") or info.get("fulltitle") or f"{platform.title()} Video"
    safe_name = sanitize_filename(title)
    duration = info.get("duration")
    duration_int = int(duration) if isinstance(duration, (int, float)) else None
    uploader = info.get("uploader") or info.get("channel") or info.get("creator")
    thumbnail = info.get("thumbnail")
    if not thumbnail and info.get("thumbnails"):
        thumbnail = info["thumbnails"][-1].get("url")

    video_qualities = _extract_video_qualities(info)

    return VideoInfoResponse(
        url=resolved_url,
        platform=platform,
        title=title,
        safe_filename=safe_name,
        uploader=uploader,
        duration=duration_int,
        duration_text=format_duration(duration_int),
        thumbnail=thumbnail,
        view_count=info.get("view_count"),
        video_qualities=video_qualities,
        audio_qualities=AUDIO_QUALITIES,
    )


@dataclass
class StoredFile:
    kind: Literal["mp4", "mp3"]
    filename: str
    path: Path
    size_bytes: int
    downloaded: bool = False


@dataclass
class DownloadJob:
    job_id: str
    url: str
    platform: str
    mode: Literal["mp4", "mp3", "both"]
    video_height: int | None
    audio_bitrate: int
    work_dir: Path
    created_at: float = field(default_factory=time.time)
    status: Literal["queued", "downloading", "converting", "ready", "completed", "error"] = "queued"
    progress: float = 0.0
    stage: str = "Queued"
    detail: str | None = "Preparing download..."
    speed: str | None = None
    eta: str | None = None
    title: str | None = None
    safe_filename: str = "downloaded_media"
    files: dict[str, StoredFile] = field(default_factory=dict)
    error: str | None = None
    server_cleaned: bool = False
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def to_response(self) -> JobStatusResponse:
        with self._lock:
            file_items = [
                DownloadFileItem(
                    kind=f.kind,
                    filename=f.filename,
                    size_bytes=f.size_bytes,
                    download_url=f"/api/jobs/{self.job_id}/file/{f.kind}",
                    downloaded=f.downloaded,
                )
                for f in self.files.values()
            ]
            return JobStatusResponse(
                job_id=self.job_id,
                status=self.status,
                progress=round(min(max(self.progress, 0.0), 100.0), 1),
                stage=self.stage,
                detail=self.detail,
                speed=self.speed,
                eta=self.eta,
                title=self.title,
                platform=self.platform,
                mode=self.mode,
                files=file_items,
                error=self.error,
                server_cleaned=self.server_cleaned,
            )


class DownloadManager:
    """Manages concurrent download jobs, real-time progress, and automatic server cleanup."""

    def __init__(self, temp_root: Path | None = None, ttl_seconds: int = 900) -> None:
        self.temp_root = temp_root or Path(tempfile.gettempdir()) / "vexel_media_downloads"
        self.temp_root.mkdir(parents=True, exist_ok=True)
        self.ttl_seconds = ttl_seconds
        self.jobs: dict[str, DownloadJob] = {}
        self._lock = threading.Lock()

    def start_job(
        self,
        url: str,
        mode: Literal["mp4", "mp3", "both"],
        video_height: int | None,
        audio_bitrate: int,
    ) -> DownloadJob:
        normalized = normalize_url(url)
        platform = detect_platform(normalized)
        if not platform:
            raise ValueError(
                "Unsupported URL. Please enter a valid YouTube, TikTok, Instagram, or Facebook link."
            )

        job_id = uuid.uuid4().hex[:16]
        work_dir = self.temp_root / job_id
        work_dir.mkdir(parents=True, exist_ok=True)

        job = DownloadJob(
            job_id=job_id,
            url=normalized,
            platform=platform,
            mode=mode,
            video_height=video_height,
            audio_bitrate=audio_bitrate,
            work_dir=work_dir,
        )
        with self._lock:
            self.jobs[job_id] = job

        thread = threading.Thread(target=self._run_job, args=(job,), daemon=True)
        thread.start()
        return job

    def get_job(self, job_id: str) -> DownloadJob | None:
        with self._lock:
            return self.jobs.get(job_id)

    def _update(
        self,
        job: DownloadJob,
        *,
        status: Literal["queued", "downloading", "converting", "ready", "completed", "error"] | None = None,
        progress: float | None = None,
        stage: str | None = None,
        detail: str | None = None,
        speed: str | None = None,
        eta: str | None = None,
        error: str | None = None,
    ) -> None:
        with job._lock:
            if status is not None:
                job.status = status
            if progress is not None:
                # Never regress progress except on error
                job.progress = max(job.progress, progress) if status != "error" else progress
            if stage is not None:
                job.stage = stage
            if detail is not None:
                job.detail = detail
            if speed is not None:
                job.speed = speed
            if eta is not None:
                job.eta = eta
            if error is not None:
                job.error = error

    def _run_job(self, job: DownloadJob) -> None:
        try:
            self._update(
                job,
                status="downloading",
                progress=3.0,
                stage="Connecting",
                detail="Fetching stream metadata...",
            )

            # Inspect title first so final filename always matches linked video title
            probe_opts = _base_ydl_opts(job.platform)
            probe_opts["skip_download"] = True
            probe_opts["check_formats"] = False
            if job.platform == "instagram":
                probe_opts["noplaylist"] = False
                probe_opts["playlistend"] = 10
            with yt_dlp.YoutubeDL(probe_opts) as ydl:
                info = ydl.extract_info(job.url, download=False)
                if info:
                    picked = _pick_first_video_entry(info)
                    info = picked or info

            raw_title = (info or {}).get("title") or (info or {}).get("fulltitle") or f"{job.platform.title()} Video"
            safe_stem = sanitize_filename(raw_title)
            with job._lock:
                job.title = raw_title
                job.safe_filename = safe_stem

            if job.mode == "mp4":
                mp4_path = self._download_mp4(job, prog_start=5.0, prog_end=92.0)
                self._register_file(job, "mp4", f"{safe_stem}.mp4", mp4_path)
            elif job.mode == "mp3":
                mp3_path = self._download_mp3(job, prog_start=5.0, prog_end=92.0)
                self._register_file(job, "mp3", f"{safe_stem}.mp3", mp3_path)
            else:
                # Both MP4 + MP3: download MP4 once, then extract MP3 locally with FFmpeg
                mp4_path = self._download_mp4(job, prog_start=5.0, prog_end=72.0)
                self._register_file(job, "mp4", f"{safe_stem}.mp4", mp4_path)

                self._update(
                    job,
                    status="converting",
                    progress=76.0,
                    stage="Extracting MP3",
                    detail=f"Converting audio track to {job.audio_bitrate} kbps MP3...",
                    speed=None,
                    eta=None,
                )
                mp3_path = self._extract_mp3_from_video(job, mp4_path)
                self._register_file(job, "mp3", f"{safe_stem}.mp3", mp3_path)

            self._update(
                job,
                status="ready",
                progress=100.0,
                stage="Ready to Save",
                detail="Transferring file to your device...",
                speed=None,
                eta=None,
            )
        except Exception as exc:
            logger.exception("Job %s failed", job.job_id)
            err_msg = str(exc)
            if "ffmpeg" in err_msg.lower() and "not found" in err_msg.lower():
                err_msg = "FFmpeg is not installed on the server. Please install FFmpeg or deploy via Docker."
            self._update(
                job,
                status="error",
                stage="Failed",
                detail=err_msg,
                error=err_msg,
                speed=None,
                eta=None,
            )
            self.cleanup_job_files(job.job_id)

    def _make_progress_hook(self, job: DownloadJob, prog_start: float, prog_end: float, label: str):
        span = prog_end - prog_start

        def hook(d: dict[str, Any]) -> None:
            status = d.get("status")
            if status == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                downloaded = d.get("downloaded_bytes") or 0
                frac = (downloaded / total) if total > 0 else 0.0
                pct = prog_start + min(frac, 1.0) * (span * 0.88)

                speed_bps = d.get("speed")
                speed_str = f"{format_filesize(speed_bps)}/s" if speed_bps else None
                eta_sec = d.get("eta")
                eta_str = format_duration(eta_sec) if isinstance(eta_sec, (int, float)) else None

                detail = f"Downloading {label}"
                if total > 0:
                    detail = f"Downloading {label} ({format_filesize(downloaded)} / {format_filesize(total)})"

                self._update(
                    job,
                    status="downloading",
                    progress=pct,
                    stage=f"Downloading {label}",
                    detail=detail,
                    speed=speed_str,
                    eta=eta_str,
                )
            elif status == "finished":
                self._update(
                    job,
                    status="converting",
                    progress=prog_start + span * 0.92,
                    stage="Processing",
                    detail=f"Finalizing {label} with FFmpeg...",
                    speed=None,
                    eta=None,
                )

        return hook

    def _download_mp4(
        self, job: DownloadJob, prog_start: float, prog_end: float
    ) -> Path:
        # Use a short ASCII temp filename on server disk so multi-byte Unicode titles
        # (Sinhala, Tamil, CJK, emojis) never hit Linux's 255-byte filename limit.
        # The original video title is preserved in Content-Disposition when streaming.
        out_tmpl = str(job.work_dir / "media.%(ext)s")
        height = job.video_height
        if height:
            fmt_selector = (
                f"bestvideo[height<={height}][ext=mp4]+bestaudio[ext=m4a]/"
                f"bestvideo[height<={height}]+bestaudio/"
                f"best[height<={height}][ext=mp4]/best[height<={height}]/best"
            )
        else:
            fmt_selector = "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best"

        opts = _base_ydl_opts(job.platform)
        opts.update(
            {
                "format": fmt_selector,
                "outtmpl": out_tmpl,
                "merge_output_format": "mp4",
                "progress_hooks": [self._make_progress_hook(job, prog_start, prog_end, "MP4 Video")],
            }
        )

        with yt_dlp.YoutubeDL(opts) as ydl:
            ydl.download([job.url])

        mp4_path = self._find_output_file(job.work_dir, ".mp4")
        if not mp4_path:
            raise RuntimeError("MP4 file was not produced after download.")
        return mp4_path

    def _download_mp3(
        self, job: DownloadJob, prog_start: float, prog_end: float
    ) -> Path:
        out_tmpl = str(job.work_dir / "media.%(ext)s")
        opts = _base_ydl_opts(job.platform)
        opts.update(
            {
                "format": "bestaudio/best",
                "outtmpl": out_tmpl,
                "progress_hooks": [self._make_progress_hook(job, prog_start, prog_end, "MP3 Audio")],
                "postprocessors": [
                    {
                        "key": "FFmpegExtractAudio",
                        "preferredcodec": "mp3",
                        "preferredquality": str(job.audio_bitrate),
                    }
                ],
            }
        )

        with yt_dlp.YoutubeDL(opts) as ydl:
            ydl.download([job.url])

        mp3_path = self._find_output_file(job.work_dir, ".mp3")
        if not mp3_path:
            raise RuntimeError("MP3 file was not produced after conversion.")
        return mp3_path

    def _extract_mp3_from_video(self, job: DownloadJob, mp4_path: Path) -> Path:
        ffmpeg_bin = shutil.which("ffmpeg")
        if not ffmpeg_bin:
            raise RuntimeError("FFmpeg not found on server; cannot extract MP3 audio.")

        mp3_path = job.work_dir / "media.mp3"
        cmd = [
            ffmpeg_bin,
            "-y",
            "-i",
            str(mp4_path),
            "-vn",
            "-acodec",
            "libmp3lame",
            "-b:a",
            f"{job.audio_bitrate}k",
            str(mp3_path),
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if result.returncode != 0 or not mp3_path.exists():
            raise RuntimeError(f"FFmpeg MP3 extraction failed: {result.stderr[-300:]}")
        self._update(job, progress=95.0, stage="Finalizing", detail="MP4 & MP3 ready!")
        return mp3_path

    def _find_output_file(self, work_dir: Path, suffix: str) -> Path | None:
        matches = sorted(work_dir.glob(f"*{suffix}"), key=lambda p: p.stat().st_size, reverse=True)
        if matches:
            return matches[0]
        # Fallback: any non-part file
        candidates = [
            p for p in work_dir.iterdir() if p.is_file() and not p.name.endswith((".part", ".ytdl"))
        ]
        return candidates[0] if candidates else None

    def _register_file(
        self, job: DownloadJob, kind: Literal["mp4", "mp3"], filename: str, path: Path
    ) -> None:
        size = path.stat().st_size
        with job._lock:
            job.files[kind] = StoredFile(
                kind=kind,
                filename=filename,
                path=path,
                size_bytes=size,
                downloaded=False,
            )

    def mark_file_delivered_and_cleanup(self, job_id: str, kind: str) -> None:
        """Delete delivered file immediately; remove job folder once all files are delivered."""
        job = self.get_job(job_id)
        if not job:
            return

        with job._lock:
            stored = job.files.get(kind)
            if stored:
                stored.downloaded = True
                try:
                    if stored.path.exists():
                        stored.path.unlink()
                        logger.info("Auto-deleted server file: %s", stored.path.name)
                except OSError as exc:
                    logger.warning("Could not delete %s: %s", stored.path, exc)

            all_delivered = bool(job.files) and all(f.downloaded for f in job.files.values())
            if all_delivered:
                job.status = "completed"
                job.stage = "Completed"
                job.detail = "Saved to device & automatically deleted from server."
                job.server_cleaned = True

        if all_delivered:
            self.cleanup_job_files(job_id)

    def cleanup_job_files(self, job_id: str) -> None:
        """Remove a job's temporary directory from disk."""
        job = self.get_job(job_id)
        if not job:
            return
        if job.work_dir.exists():
            shutil.rmtree(job.work_dir, ignore_errors=True)
            logger.info("Cleaned up temporary directory for job %s", job_id)
        with job._lock:
            job.server_cleaned = True

    def sweep_expired_jobs(self) -> int:
        """Delete expired or abandoned job folders to keep Render disk usage near zero."""
        now = time.time()
        removed = 0
        with self._lock:
            expired_ids = [
                jid for jid, j in self.jobs.items() if (now - j.created_at) > self.ttl_seconds
            ]

        for jid in expired_ids:
            self.cleanup_job_files(jid)
            with self._lock:
                self.jobs.pop(jid, None)
            removed += 1

        # Also clean any stray directories in temp_root older than TTL
        if self.temp_root.exists():
            for entry in self.temp_root.iterdir():
                if entry.is_dir():
                    try:
                        age = now - entry.stat().st_mtime
                        if age > self.ttl_seconds and entry.name not in self.jobs:
                            shutil.rmtree(entry, ignore_errors=True)
                            removed += 1
                    except OSError:
                        pass
        return removed


async def periodic_cleanup_loop(manager: DownloadManager, interval_seconds: int = 60) -> None:
    """Background coroutine that periodically purges expired temp files."""
    while True:
        await asyncio.sleep(interval_seconds)
        try:
            count = manager.sweep_expired_jobs()
            if count:
                logger.info("Periodic cleanup removed %d expired job(s).", count)
        except Exception as exc:  # pragma: no cover
            logger.warning("Periodic cleanup error: %s", exc)
