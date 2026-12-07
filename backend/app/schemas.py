"""Pydantic schemas for the Vexel Media Downloader API."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=2048)


class QualityOption(BaseModel):
    id: str
    label: str
    height: int
    fps: int | None = None
    ext: str = "mp4"
    filesize: int | None = None
    filesize_text: str | None = None
    has_audio: bool = True
    badge: str | None = None


class AudioQualityOption(BaseModel):
    bitrate: int
    label: str
    badge: str | None = None


class VideoInfoResponse(BaseModel):
    url: str
    platform: str
    title: str
    safe_filename: str
    uploader: str | None = None
    duration: int | None = None
    duration_text: str
    thumbnail: str | None = None
    view_count: int | None = None
    video_qualities: list[QualityOption]
    audio_qualities: list[AudioQualityOption]


class DownloadStartRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=2048)
    mode: Literal["mp4", "mp3", "both"] = "mp4"
    video_height: int | None = Field(default=None, ge=144, le=4320)
    audio_bitrate: int = Field(default=192, ge=64, le=320)


class DownloadFileItem(BaseModel):
    kind: Literal["mp4", "mp3"]
    filename: str
    size_bytes: int
    download_url: str
    downloaded: bool = False


class JobStatusResponse(BaseModel):
    job_id: str
    status: Literal["queued", "downloading", "converting", "ready", "completed", "error"]
    progress: float = Field(ge=0.0, le=100.0)
    stage: str
    detail: str | None = None
    speed: str | None = None
    eta: str | None = None
    title: str | None = None
    platform: str | None = None
    mode: Literal["mp4", "mp3", "both"]
    files: list[DownloadFileItem] = Field(default_factory=list)
    error: str | None = None
    server_cleaned: bool = False
