export type PlatformKey = "youtube" | "tiktok" | "instagram" | "facebook";
export type DownloadMode = "mp4" | "mp3" | "both";

export interface QualityOption {
  id: string;
  label: string;
  height: number;
  fps: number | null;
  ext: string;
  filesize: number | null;
  filesize_text: string | null;
  has_audio: boolean;
  badge: string | null;
}

export interface AudioQualityOption {
  bitrate: number;
  label: string;
  badge: string | null;
}

export interface VideoInfo {
  url: string;
  platform: PlatformKey;
  title: string;
  safe_filename: string;
  uploader: string | null;
  duration: number | null;
  duration_text: string;
  thumbnail: string | null;
  view_count: number | null;
  video_qualities: QualityOption[];
  audio_qualities: AudioQualityOption[];
}

export interface DownloadFileItem {
  kind: "mp4" | "mp3";
  filename: string;
  size_bytes: number;
  download_url: string;
  downloaded: boolean;
}

export interface JobStatus {
  job_id: string;
  status: "queued" | "downloading" | "converting" | "ready" | "completed" | "error";
  progress: number;
  stage: string;
  detail: string | null;
  speed: string | null;
  eta: string | null;
  title: string | null;
  platform: string | null;
  mode: DownloadMode;
  files: DownloadFileItem[];
  error: string | null;
  server_cleaned: boolean;
}

export interface FileTransferState {
  kind: "mp4" | "mp3";
  filename: string;
  progress: number;
  status: "pending" | "saving" | "saved" | "error";
}
