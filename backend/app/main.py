"""FastAPI entry point for Vexel Media Downloader."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import shutil
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncGenerator

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from .downloader import DownloadManager, _get_cookie_file, analyze_url_sync, periodic_cleanup_loop
from .schemas import AnalyzeRequest, DownloadStartRequest, JobStatusResponse, VideoInfoResponse
from .utils import build_content_disposition

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("vexel.api")

JOB_TTL_SECONDS = int(os.getenv("JOB_TTL_SECONDS", "900"))
manager = DownloadManager(ttl_seconds=JOB_TTL_SECONDS)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    cleanup_task = asyncio.create_task(periodic_cleanup_loop(manager, interval_seconds=60))
    logger.info("Vexel Media Downloader API started (TTL=%ds)", JOB_TTL_SECONDS)
    try:
        yield
    finally:
        cleanup_task.cancel()
        try:
            await cleanup_task
        except asyncio.CancelledError:
            pass
        manager.sweep_expired_jobs()


app = FastAPI(
    title="Vexel Media Downloader API",
    description="Download YouTube, TikTok, Instagram, and Facebook videos in MP4 & MP3 with automatic server cleanup.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS configuration (supports both standalone frontend and unified Docker deployment)
cors_origins_env = os.getenv("CORS_ORIGINS", "*")
allow_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Length", "X-Vexel-Filename"],
)


@app.get("/api/health")
async def health_check() -> dict[str, object]:
    """Render health check endpoint."""
    return {
        "status": "ok",
        "service": "vexel-media-downloader",
        "ffmpeg_available": shutil.which("ffmpeg") is not None,
        "node_available": shutil.which("node") is not None,
        "cookies_configured": _get_cookie_file() is not None,
        "active_jobs": len(manager.jobs),
    }


@app.post("/api/analyze", response_model=VideoInfoResponse)
async def analyze_media(payload: AnalyzeRequest) -> VideoInfoResponse:
    """Analyze a media URL and return metadata and available video/audio qualities."""
    try:
        return await asyncio.to_thread(analyze_url_sync, payload.url)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Unexpected analyze error")
        raise HTTPException(status_code=500, detail="Unable to analyze this URL right now.") from exc


@app.post("/api/download", response_model=JobStatusResponse)
async def start_download(payload: DownloadStartRequest) -> JobStatusResponse:
    """Start a background download/conversion job (MP4, MP3, or Both)."""
    try:
        job = manager.start_job(
            url=payload.url,
            mode=payload.mode,
            video_height=payload.video_height,
            audio_bitrate=payload.audio_bitrate,
        )
        return job.to_response()
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/jobs/{job_id}", response_model=JobStatusResponse)
async def get_job_status(job_id: str) -> JobStatusResponse:
    """Poll current job progress and available download files."""
    job = manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Download job not found or already expired.")
    return job.to_response()


@app.get("/api/jobs/{job_id}/events")
async def stream_job_progress(job_id: str) -> StreamingResponse:
    """Stream real-time Server-Sent Events (SSE) for download percentage updates."""
    job = manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Download job not found.")

    async def event_generator() -> AsyncGenerator[str, None]:
        last_payload = ""
        while True:
            current = manager.get_job(job_id)
            if not current:
                break
            data = current.to_response().model_dump_json()
            if data != last_payload:
                yield f"data: {data}\n\n"
                last_payload = data
            if current.status in ("ready", "completed", "error"):
                break
            await asyncio.sleep(0.35)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/jobs/{job_id}/file/{kind}")
async def download_job_file(job_id: str, kind: str) -> StreamingResponse:
    """Stream the prepared file to the user's device, then automatically delete it from the server."""
    if kind not in ("mp4", "mp3"):
        raise HTTPException(status_code=400, detail="Invalid file type requested.")

    job = manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Download job not found or expired.")

    with job._lock:
        stored = job.files.get(kind)
        if not stored or not stored.path.exists():
            raise HTTPException(
                status_code=404,
                detail="File is no longer available on the server (already downloaded and cleaned up).",
            )
        file_path = stored.path
        filename = stored.filename
        size_bytes = file_path.stat().st_size

    media_type = "video/mp4" if kind == "mp4" else "audio/mpeg"

    def file_stream():
        try:
            with open(file_path, "rb") as handle:
                while chunk := handle.read(262_144):  # 256 KB chunks
                    yield chunk
        finally:
            # Automatically delete the file on the server side right after streaming finishes
            manager.mark_file_delivered_and_cleanup(job_id, kind)

    headers = {
        "Content-Disposition": build_content_disposition(filename),
        "Content-Length": str(size_bytes),
        "X-Vexel-Filename": json.dumps(filename),
        "Cache-Control": "no-store",
    }
    return StreamingResponse(file_stream(), media_type=media_type, headers=headers)


# Serve built React frontend in production (Docker / Render single-service deployment)
STATIC_DIR = Path(os.getenv("STATIC_DIR", Path(__file__).resolve().parents[2] / "frontend" / "dist"))

if STATIC_DIR.is_dir():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        candidate = STATIC_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(STATIC_DIR / "index.html")
