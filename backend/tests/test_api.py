"""Unit and API tests for Vexel Media Downloader backend."""

from __future__ import annotations

from pathlib import Path
from fastapi.testclient import TestClient

from app.downloader import DownloadJob, StoredFile, _normalize_netscape_cookies, get_cookie_diagnostics
from app.main import app, manager
from app.utils import build_content_disposition, detect_platform, sanitize_filename

client = TestClient(app)


def test_detect_platform_supported():
    assert detect_platform("https://www.youtube.com/watch?v=dQw4w9WgXcQ") == "youtube"
    assert detect_platform("https://youtu.be/dQw4w9WgXcQ") == "youtube"
    assert detect_platform("youtu.be/dQw4w9WgXcQ") == "youtube"
    assert detect_platform("https://www.tiktok.com/@user/video/123456789") == "tiktok"
    assert detect_platform("www.tiktok.com/@user/video/123456789") == "tiktok"
    assert detect_platform("https://vm.tiktok.com/ZM8abc123/") == "tiktok"
    assert detect_platform("https://www.instagram.com/reel/Cx123456/") == "instagram"
    assert detect_platform("https://www.facebook.com/reel/987654321") == "facebook"
    assert detect_platform("https://fb.watch/abc123/") == "facebook"


def test_detect_platform_unsupported():
    assert detect_platform("https://example.com/video") is None
    assert detect_platform("not-a-url") is None
    assert detect_platform("") is None


def test_sanitize_filename():
    assert sanitize_filename('My <Awesome>: Video / "2026" | Live?') == "My Awesome Video 2026 Live"
    assert sanitize_filename("   ") == "downloaded_media"
    long_title = "A" * 200
    assert len(sanitize_filename(long_title, max_length=80)) == 80
    # Multi-byte Sinhala + emoji title must stay safely under Linux 255-byte filename limit
    sinhala_title = (
        "397K views · 14K reactions බ්ලෙන්ඩර් එකත් අරන් කොහෙද ගියේ 🤣😂 "
        "ගෙදර ඉන්නවා කිව්වට බ්ලෙන්ඩර් එක නම් හැමතැනම ON වෙනවා! 😂 අන්තිම වෙනකම් බලන්න"
    )
    sanitized = sanitize_filename(sinhala_title)
    assert len(sanitized.encode("utf-8")) <= 160
    assert sanitized.startswith("397K views")


def test_content_disposition_unicode():
    header = build_content_disposition("Vexel Music — Live 2026.mp4")
    assert "attachment;" in header
    assert "filename*=" in header
    assert ".mp4" in header


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "vexel-media-downloader"


def test_analyze_rejects_unsupported_url():
    resp = client.post("/api/analyze", json={"url": "https://example.com/not-supported"})
    assert resp.status_code == 400
    assert "Unsupported URL" in resp.json()["detail"]


def test_normalize_cookies_json_and_netscape():
    # JSON export from browser extension
    json_raw = '[{"domain": ".youtube.com", "path": "/", "secure": true, "expirationDate": 1893456000.5, "name": "SID", "value": "abc123"}]'
    converted = _normalize_netscape_cookies(json_raw)
    assert converted is not None
    assert converted.startswith("# Netscape HTTP Cookie File\n")
    assert ".youtube.com\tTRUE\t/\tTRUE\t1893456000\tSID\tabc123" in converted

    # Headerless Netscape with spaces instead of tabs
    spaced = ".youtube.com TRUE / TRUE 1893456000 PREF f1=50000000"
    fixed = _normalize_netscape_cookies(spaced)
    assert fixed is not None
    assert fixed.startswith("# Netscape HTTP Cookie File\n")
    assert ".youtube.com\tTRUE\t/\tTRUE\t1893456000\tPREF\tf1=50000000" in fixed

    # Invalid random text returns None instead of crashing yt-dlp
    assert _normalize_netscape_cookies("just some random text") is None


def test_multi_platform_cookie_merge(monkeypatch):
    monkeypatch.setenv("YOUTUBE_COOKIES", ".youtube.com\tTRUE\t/\tTRUE\t1893456000\tSID\tyt_token")
    monkeypatch.setenv("INSTAGRAM_COOKIES", ".instagram.com\tTRUE\t/\tTRUE\t1893456000\tsessionid\tig_token")
    diag = get_cookie_diagnostics()
    assert diag["cookies_configured"] is True
    assert diag["youtube_cookies"] is True
    assert diag["instagram_cookies"] is True
    assert diag["cookie_count"] >= 2


def test_file_download_and_auto_server_deletion(tmp_path: Path):
    """Verify file streams with exact linked title filename and is deleted immediately on server."""
    job_dir = tmp_path / "job_cleanup_test"
    job_dir.mkdir(parents=True, exist_ok=True)
    mp4_path = job_dir / "Sample Linked Video.mp4"
    mp3_path = job_dir / "Sample Linked Video.mp3"
    mp4_path.write_bytes(b"FAKE_MP4_DATA_123456")
    mp3_path.write_bytes(b"FAKE_MP3_DATA_654321")

    job = DownloadJob(
        job_id="test_job_both",
        url="https://youtu.be/test123",
        platform="youtube",
        mode="both",
        video_height=1080,
        audio_bitrate=192,
        work_dir=job_dir,
        status="ready",
        progress=100.0,
        stage="Ready to Save",
        title="Sample Linked Video",
        safe_filename="Sample Linked Video",
        files={
            "mp4": StoredFile("mp4", "Sample Linked Video.mp4", mp4_path, mp4_path.stat().st_size),
            "mp3": StoredFile("mp3", "Sample Linked Video.mp3", mp3_path, mp3_path.stat().st_size),
        },
    )
    manager.jobs[job.job_id] = job

    try:
        # Download MP4 first -> mp4 deleted, mp3 still present
        r1 = client.get("/api/jobs/test_job_both/file/mp4")
        assert r1.status_code == 200
        assert r1.content == b"FAKE_MP4_DATA_123456"
        assert "Sample Linked Video.mp4" in r1.headers["content-disposition"]
        assert not mp4_path.exists()
        assert mp3_path.exists()

        # Download MP3 next -> mp3 deleted & whole job directory removed
        r2 = client.get("/api/jobs/test_job_both/file/mp3")
        assert r2.status_code == 200
        assert r2.content == b"FAKE_MP3_DATA_654321"
        assert "Sample Linked Video.mp3" in r2.headers["content-disposition"]
        assert not mp3_path.exists()
        assert not job_dir.exists()

        status_resp = client.get("/api/jobs/test_job_both").json()
        assert status_resp["status"] == "completed"
        assert status_resp["server_cleaned"] is True
    finally:
        manager.jobs.pop("test_job_both", None)
