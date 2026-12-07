<div align="center">

# DownVid Studio v3 — MP3 Converter & MP4 Video Downloader

**A fast, modern, zero-storage web application to download YouTube, TikTok, Instagram, and Facebook videos & reels as MP4, MP3, or both together — with live percentage progress, original filenames, and automatic server-side file deletion.**

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20yt--dlp-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript%20%2B%20Tailwind-4f46e5?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Docker](https://img.shields.io/badge/Container-Docker%20%2B%20FFmpeg-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Render](https://img.shields.io/badge/Deploy-Render%20Blueprint-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://render.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-0ea5e9?style=for-the-badge)](./LICENSE)

**Designed & Developed by [Vexel IT by Kavizz](https://www.vexelit.xyz) & [Kavindu Bogahawatte](https://www.kavindubogahawatte.dev)**

</div>

---

## Overview

**DownVid Studio v3** is a production-ready, full-stack media downloader engineered for speed, clarity, and privacy. Users paste any supported video or reel link, inspect every available video resolution and audio bitrate, choose **MP4**, **MP3**, or **MP4 + MP3 Both**, watch real-time progress (`0%` → `100%`), and receive files named after the exact linked video title — while the server automatically deletes temporary files the moment delivery finishes.

---

## Key Features

| Feature | Description |
| :--- | :--- |
| **4 Supported Platforms** | **YouTube** (Videos & Shorts), **TikTok** (Videos & Clips), **Instagram** (Reels & Videos), and **Facebook** (Reels & Watch). |
| **Dynamic Quality Inspector** | Fetches all real available resolutions (`4K UHD`, `2K QHD`, `1080p Full HD`, `720p HD`, `480p SD`, `360p`) with estimated file sizes, plus MP3 bitrates (`320`, `256`, `192`, `128 kbps`). |
| **MP4, MP3, or Both Together** | Download MP4 video, MP3 audio, or **both MP4 & MP3 together** in a single flow (downloads video once and extracts MP3 locally via FFmpeg). |
| **Exact Original Filenames** | Automatically sanitizes and applies the linked video's title (`<Video Title>.mp4` / `<Video Title>.mp3`) with full UTF-8 `Content-Disposition` support. |
| **Real-Time Live Percentage** | Combines backend `yt-dlp` + FFmpeg progress via Server-Sent Events (SSE with automatic polling fallback) and browser `ReadableStream` byte-transfer tracking (`0%` → `100%`). |
| **Zero-Storage Auto-Deletion** | Immediately deletes each temporary file on the server in the streaming `finally` block once saved to the user's device, backed by a 60-second TTL sweeper. |
| **60/120fps Light-Theme UI** | Crisp, modern light-theme React interface engineered for instant zero-lag scrolling, responsive mobile navigation, and clean visual hierarchy. |
| **Render + Docker + CI/CD** | Multi-stage `Dockerfile` (Node 22 + Python 3.12 + FFmpeg), `render.yaml` Blueprint, `docker-compose.yml`, and GitHub Actions CI/CD workflow. |

---

## Architecture & Flow

```mermaid
flowchart LR
    U[User Browser<br/>React + Tailwind Light UI] -->|1. POST /api/analyze| API[FastAPI Backend<br/>yt-dlp + FFmpeg]
    API -->|2. Title, Thumbnail & Qualities| U
    U -->|3. POST /api/download<br/>MP4 / MP3 / Both| API
    API -->|4. Live SSE / Polling Progress %| U
    API -->|5. Stream File with Original Title| U
    API -->|6. Instant Auto-Delete on Server| TMP[(Ephemeral Temp Dir<br/>Wiped Immediately)]
```

---

## Tech Stack

- **Frontend**: React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3, Lucide Icons
- **Backend**: Python 3.12+, FastAPI, Uvicorn, Pydantic v2, `yt-dlp`, FFmpeg
- **Infrastructure**: Multi-stage Docker, Docker Compose, Render Blueprint (`render.yaml`), GitHub Actions CI/CD

---

## Project Structure

```text
Mp3-Convertor-and-Mp4-Video-Downloader/
├── .github/
│   └── workflows/
│       └── ci-cd.yml            # CI/CD: pytest, tsc/vite build, Docker verify, Render hook
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, SSE progress, auto-delete streaming, SPA serving
│   │   ├── downloader.py        # yt-dlp metadata/download engine, FFmpeg MP3 extractor, TTL cleanup
│   │   ├── schemas.py           # Pydantic v2 API models
│   │   └── utils.py             # URL normalization, platform detection, filename sanitization
│   ├── tests/
│   │   └── test_api.py          # Pytest suite (platform detection, headers, auto-deletion)
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.tsx       # Sticky light-theme navigation bar
│   │   │   ├── Hero.tsx         # Hero banner & supported platform badges
│   │   │   ├── Logo.tsx         # DownVid Studio SVG logo mark
│   │   │   ├── PlatformIcons.tsx# YouTube, TikTok, Instagram, Facebook icons & themes
│   │   │   ├── ProgressCard.tsx # Live radial + linear percentage card & per-file status
│   │   │   ├── Sections.tsx     # How It Works, Features, and About sections
│   │   │   └── Footer.tsx       # Professional footer with Vexel IT by Kavizz credit
│   │   ├── api.ts               # API client, SSE + polling fallback, ReadableStream saver
│   │   ├── App.tsx              # Main downloader workflow & state orchestration
│   │   ├── studio.css           # Lightweight 60/120fps theme styles
│   │   └── types.ts             # Shared TypeScript interfaces
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── Dockerfile                   # Multi-stage production container for Render
├── docker-compose.yml           # One-command local container setup
├── render.yaml                  # Render Blueprint configuration
├── LICENSE                      # MIT License (Kavindu Bogahawatte & Vexel IT)
└── README.md
```

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check returning service status, `ffmpeg_available`, and `active_jobs`. |
| `POST` | `/api/analyze` | Inspects a media URL (`{ "url": "..." }`) and returns title, thumbnail, duration, and available qualities. |
| `POST` | `/api/download` | Starts a background job (`{ "url", "mode": "mp4" \| "mp3" \| "both", "video_height", "audio_bitrate" }`). |
| `GET` | `/api/jobs/{job_id}` | Polls current job status, percentage, speed, ETA, and ready files. |
| `GET` | `/api/jobs/{job_id}/events` | Streams real-time Server-Sent Events (SSE) progress updates. |
| `GET` | `/api/jobs/{job_id}/file/{kind}` | Streams the `mp4` or `mp3` file with original title filename, then **immediately deletes** it from the server. |

---

## Running Locally

### Option 1: Docker Compose (Recommended)
```bash
docker compose up --build
```
Open **`http://localhost:8000`**.

### Option 2: Manual Setup

#### 1. Backend
> Requires Python 3.11+ and `ffmpeg` available in your system `PATH`.
```bash
cd backend
python -m venv .venv

# Windows
.\.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

#### 2. Frontend (Development or Production Build)
```bash
cd frontend
npm install

# Development mode (proxies /api to port 8000)
npm run dev

# Or build static production bundle served directly by FastAPI
npm run build
```

#### 3. Run Automated Tests
```bash
cd backend
pytest -v
```

---

## Deploying to Render

1. Open the [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
2. Connect this GitHub repository (`kavizzz03/Mp3-Convertor-and-Mp4-Video-Downloader`).
3. Render automatically detects [`render.yaml`](./render.yaml) and builds the multi-stage [`Dockerfile`](./Dockerfile) with **Node 22**, **Python 3.12**, **`yt-dlp`**, and **`ffmpeg`** pre-installed.
4. *(Optional)* Add `RENDER_DEPLOY_HOOK_URL` in **GitHub Repository Settings → Secrets and variables → Actions** to trigger Render deploys directly from the CI/CD pipeline on every push to `main`.

### Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `8000` | HTTP port bound by Uvicorn (automatically set by Render). |
| `JOB_TTL_SECONDS` | `900` | Safety TTL (seconds) for sweeping any abandoned temp files. |
| `CORS_ORIGINS` | `*` | Allowed CORS origins (comma-separated). |
| `LOG_LEVEL` | `INFO` | Logging verbosity (`INFO`, `DEBUG`, `WARNING`). |
| `YTDLP_COOKIES_B64` | *(optional)* | Base64-encoded Netscape cookies file if needed for restricted videos. |

---

## Ownership, Credits & License

This entire project — including its architecture, backend media engine, frontend UI/UX design, Docker & CI/CD infrastructure, and branding — is **Designed, Developed, and Jointly Owned by**:

- **Kavindu Bogahawatte** — [kavindubogahawatte.dev](https://www.kavindubogahawatte.dev)
- **Vexel IT by Kavizz** — [vexelit.xyz](https://www.vexelit.xyz)

Licensed under the **MIT License** — see the [`LICENSE`](./LICENSE) file for full details.
