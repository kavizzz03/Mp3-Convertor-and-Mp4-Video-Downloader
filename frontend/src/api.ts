import type { DownloadFileItem, DownloadMode, JobStatus, PlatformKey, VideoInfo } from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export function normalizeUrlClient(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    if (trimmed.split("/")[0].includes(".")) {
      return `https://${trimmed}`;
    }
  }
  return trimmed;
}

export function detectPlatformClient(url: string): PlatformKey | null {
  const normalized = normalizeUrlClient(url).toLowerCase();
  if (!normalized.startsWith("http://") && !normalized.startsWith("https://")) return null;
  try {
    const host = new URL(normalized).hostname;
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (host.includes("tiktok.com")) return "tiktok";
    if (host.includes("instagram.com") || host.includes("instagr.am")) return "instagram";
    if (host.includes("facebook.com") || host.includes("fb.watch") || host.includes("fb.com")) {
      return "facebook";
    }
  } catch {
    return null;
  }
  return null;
}

export async function analyzeUrl(url: string): Promise<VideoInfo> {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to analyze URL." }));
    throw new Error(err.detail || "Failed to analyze URL.");
  }
  return res.json();
}

export async function startDownloadJob(params: {
  url: string;
  mode: DownloadMode;
  video_height?: number | null;
  audio_bitrate: number;
}): Promise<JobStatus> {
  const res = await fetch(`${API_BASE}/api/download`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to start download." }));
    throw new Error(err.detail || "Failed to start download.");
  }
  return res.json();
}

export function subscribeJobProgress(
  jobId: string,
  onUpdate: (status: JobStatus) => void,
  onError: (msg: string) => void
): () => void {
  const eventSource = new EventSource(`${API_BASE}/api/jobs/${jobId}/events`);
  let closed = false;
  let pollTimer: number | null = null;

  const stopAll = () => {
    closed = true;
    eventSource.close();
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const startPollingFallback = () => {
    if (closed || pollTimer !== null) return;
    let consecutiveFailures = 0;
    pollTimer = window.setInterval(async () => {
      if (closed) return;
      try {
        const res = await fetch(`${API_BASE}/api/jobs/${jobId}`);
        if (!res.ok) throw new Error("Lost connection to server.");
        const status: JobStatus = await res.json();
        consecutiveFailures = 0;
        onUpdate(status);
        if (status.status === "ready" || status.status === "completed" || status.status === "error") {
          stopAll();
        }
      } catch (err) {
        consecutiveFailures += 1;
        if (consecutiveFailures >= 5) {
          stopAll();
          onError(err instanceof Error ? err.message : "Lost connection to server.");
        }
      }
    }, 900);
  };

  eventSource.onmessage = (event) => {
    try {
      const parsed: JobStatus = JSON.parse(event.data);
      onUpdate(parsed);
      if (parsed.status === "ready" || parsed.status === "completed" || parsed.status === "error") {
        stopAll();
      }
    } catch {
      // Ignore malformed chunk
    }
  };

  eventSource.onerror = () => {
    if (closed) return;
    eventSource.close();
    startPollingFallback();
  };

  return stopAll;
}

/**
 * Streams a prepared file from the backend while tracking exact byte transfer percentage,
 * then automatically saves it to the user's device with the linked video's filename.
 * The backend deletes the file from the server immediately once streaming completes.
 */
export async function streamAndSaveFile(
  file: DownloadFileItem,
  onProgress: (percent: number) => void
): Promise<void> {
  const url = file.download_url.startsWith("http")
    ? file.download_url
    : `${API_BASE}${file.download_url}`;

  const response = await fetch(url);
  if (!response.ok) {
    const err = await response.json().catch(() => ({ detail: "File download failed." }));
    throw new Error(err.detail || "File download failed.");
  }

  const contentLengthHeader = response.headers.get("Content-Length");
  const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : file.size_bytes;

  const reader = response.body?.getReader();
  const chunks: BlobPart[] = [];
  let receivedBytes = 0;

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(new Uint8Array(value));
        receivedBytes += value.length;
        if (totalBytes > 0) {
          onProgress(Math.min(100, Math.round((receivedBytes / totalBytes) * 100)));
        }
      }
    }
  } else {
    const buf = await response.arrayBuffer();
    chunks.push(buf);
    onProgress(100);
  }

  onProgress(100);
  const mime = file.kind === "mp4" ? "video/mp4" : "audio/mpeg";
  const blob = new Blob(chunks, { type: mime });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = file.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
}
