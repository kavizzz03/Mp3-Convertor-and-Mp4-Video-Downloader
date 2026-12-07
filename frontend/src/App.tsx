import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  Clock,
  Download,
  FileAudio,
  FileVideo,
  Layers,
  Link2,
  Loader2,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  analyzeUrl,
  detectPlatformClient,
  normalizeUrlClient,
  startDownloadJob,
  streamAndSaveFile,
  subscribeJobProgress,
} from "./api";
import "./studio.css";
import { Features, About, HowItWorks } from "./components/Sections";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { PLATFORM_META, PlatformIcon } from "./components/PlatformIcons";
import { ProgressCard } from "./components/ProgressCard";
import type {
  DownloadMode,
  FileTransferState,
  JobStatus,
  VideoInfo,
} from "./types";

export function App() {
  const [url, setUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);

  const [mode, setMode] = useState<DownloadMode>("both");
  const [selectedHeight, setSelectedHeight] = useState<number | null>(null);
  const [selectedBitrate, setSelectedBitrate] = useState<number>(192);

  const [job, setJob] = useState<JobStatus | null>(null);
  const [overallPercent, setOverallPercent] = useState<number>(0);
  const [transfers, setTransfers] = useState<FileTransferState[]>([]);
  const [serverCleaned, setServerCleaned] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  const unsubscribeRef = useRef<(() => void) | null>(null);
  const transferStartedRef = useRef<boolean>(false);

  const detectedPlatform = useMemo(() => detectPlatformClient(url), [url]);

  useEffect(() => {
    return () => {
      unsubscribeRef.current?.();
    };
  }, []);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        setAnalyzeError(null);
      }
    } catch {
      setAnalyzeError("Clipboard permission denied. Please paste the link manually.");
    }
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const normalized = normalizeUrlClient(url);
    if (!normalized) {
      setAnalyzeError("Please paste a YouTube, TikTok, Instagram, or Facebook URL.");
      return;
    }

    setUrl(normalized);
    setAnalyzing(true);
    setAnalyzeError(null);
    setVideoInfo(null);
    setJob(null);
    setTransfers([]);
    setOverallPercent(0);
    setServerCleaned(false);

    try {
      const info = await analyzeUrl(normalized);
      setVideoInfo(info);
      setSelectedHeight(info.video_qualities[0]?.height ?? null);
      setSelectedBitrate(192);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : "Could not fetch video details.");
    } finally {
      setAnalyzing(false);
    }
  };

  const triggerDeviceTransfers = async (readyJob: JobStatus) => {
    if (transferStartedRef.current) return;
    transferStartedRef.current = true;

    const files = readyJob.files;
    if (!files.length) {
      setOverallPercent(100);
      setIsDownloading(false);
      return;
    }

    const initialTransfers: FileTransferState[] = files.map((f) => ({
      kind: f.kind,
      filename: f.filename,
      progress: 0,
      status: "pending",
    }));
    setTransfers(initialTransfers);

    const perFileProgress = new Array<number>(files.length).fill(0);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setTransfers((prev) =>
          prev.map((item, idx) => (idx === i ? { ...item, status: "saving" } : item))
        );

        await streamAndSaveFile(file, (pct) => {
          perFileProgress[i] = pct;
          const avgTransfer =
            perFileProgress.reduce((acc, v) => acc + v, 0) / files.length;
          // 80% server processing + 20% device streaming transfer
          setOverallPercent(Math.min(100, 80 + avgTransfer * 0.2));
          setTransfers((prev) =>
            prev.map((item, idx) => (idx === i ? { ...item, progress: pct } : item))
          );
        });

        setTransfers((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, progress: 100, status: "saved" } : item
          )
        );

        // Small pause between dual downloads so browsers reliably save both MP4 & MP3
        if (i < files.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 450));
        }
      }

      setOverallPercent(100);
      setServerCleaned(true);
      setJob((prev) =>
        prev
          ? {
              ...prev,
              status: "completed",
              progress: 100,
              stage: "Completed",
              detail: "Saved to device & automatically deleted from server.",
              server_cleaned: true,
            }
          : prev
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to transfer file to device.";
      setJob((prev) =>
        prev
          ? {
              ...prev,
              status: "error",
              stage: "Transfer Failed",
              error: msg,
              detail: msg,
            }
          : prev
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleStartDownload = async () => {
    if (!videoInfo || isDownloading) return;

    unsubscribeRef.current?.();
    transferStartedRef.current = false;
    setIsDownloading(true);
    setTransfers([]);
    setServerCleaned(false);
    setOverallPercent(2);
    setAnalyzeError(null);

    try {
      const started = await startDownloadJob({
        url: videoInfo.url,
        mode,
        video_height: mode === "mp3" ? null : selectedHeight,
        audio_bitrate: selectedBitrate,
      });

      setJob(started);

      unsubscribeRef.current = subscribeJobProgress(
        started.job_id,
        (update) => {
          setJob(update);
          if (update.status === "error") {
            setIsDownloading(false);
            return;
          }
          if (update.status === "ready") {
            setOverallPercent((prev) => Math.max(prev, 80));
            void triggerDeviceTransfers(update);
          } else {
            // Map server progress (0-100) to 0-80% overall
            const mapped = Math.min(79, update.progress * 0.8);
            setOverallPercent((prev) => Math.max(prev, mapped));
          }
        },
        (errMsg) => {
          setJob((prev) =>
            prev
              ? { ...prev, status: "error", error: errMsg, detail: errMsg, stage: "Failed" }
              : prev
          );
          setIsDownloading(false);
        }
      );
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : "Failed to start download.");
      setIsDownloading(false);
    }
  };

  const handleReset = () => {
    unsubscribeRef.current?.();
    transferStartedRef.current = false;
    setUrl("");
    setVideoInfo(null);
    setJob(null);
    setTransfers([]);
    setOverallPercent(0);
    setServerCleaned(false);
    setAnalyzeError(null);
    setIsDownloading(false);
  };

  const handleRetry = () => {
    unsubscribeRef.current?.();
    transferStartedRef.current = false;
    setJob(null);
    setTransfers([]);
    setOverallPercent(0);
    setServerCleaned(false);
    setIsDownloading(false);
  };

  const selectedQualityObj = videoInfo?.video_qualities.find((q) => q.height === selectedHeight);

  const downloadCtaLabel = useMemo(() => {
    if (mode === "mp4") {
      return `Download ${selectedQualityObj?.label ?? "HD"} MP4`;
    }
    if (mode === "mp3") {
      return `Download ${selectedBitrate} kbps MP3`;
    }
    return `Download ${selectedQualityObj?.label ?? "HD"} MP4 + ${selectedBitrate}kbps MP3`;
  }, [mode, selectedQualityObj, selectedBitrate]);

  return (
    <div className="studio-bg min-h-screen flex flex-col">
      <Header onHome={handleReset} />

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <Hero />

        {/* URL Input Card */}
        <section id="download" className="mt-10 scroll-mt-24">
          <form
            onSubmit={handleAnalyze}
            className={`rounded-3xl border bg-white/95 p-2.5 sm:p-3 shadow-card transition-all ${
              detectedPlatform
                ? `ring-4 ${PLATFORM_META[detectedPlatform].ring}`
                : "border-slate-200/90 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-500/15"
            }`}
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 flex items-center">
                <div className="pointer-events-none absolute left-3.5 flex items-center">
                  {detectedPlatform ? (
                    <PlatformIcon platform={detectedPlatform} className="h-5 w-5" />
                  ) : (
                    <Link2 className="h-5 w-5 text-slate-400" />
                  )}
                </div>

                <input
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (analyzeError) setAnalyzeError(null);
                  }}
                  placeholder="Paste YouTube, TikTok, Instagram, or Facebook link here..."
                  className="w-full rounded-2xl bg-transparent py-3.5 pl-11 pr-20 text-sm sm:text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  disabled={analyzing || isDownloading}
                />

                <div className="absolute right-2 flex items-center gap-1">
                  {url ? (
                    <button
                      type="button"
                      onClick={() => setUrl("")}
                      disabled={analyzing || isDownloading}
                      className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                      title="Clear URL"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handlePaste}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                      Paste
                    </button>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={analyzing || isDownloading || !url.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-500/20 hover:brightness-105 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-transform duration-150"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Fetching...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>Fetch Qualities</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Detected platform pill or error banner */}
          {detectedPlatform && !analyzeError && !videoInfo && (
            <div className="mt-3 flex justify-center">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${PLATFORM_META[detectedPlatform].badgeBg} ${PLATFORM_META[detectedPlatform].badgeText}`}
              >
                <PlatformIcon platform={detectedPlatform} className="w-3.5 h-3.5" />
                Detected {PLATFORM_META[detectedPlatform].name} link — click Fetch Qualities
              </span>
            </div>
          )}

          {analyzeError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700 animate-fadeUp">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-500" />
              <span className="font-medium">{analyzeError}</span>
            </div>
          )}
        </section>

        {/* Live Progress Card (shown when a download job is active or finished) */}
        {job && (
          <section className="mt-7">
            <ProgressCard
              job={job}
              overallPercent={overallPercent}
              transfers={transfers}
              serverCleaned={serverCleaned}
              onReset={handleReset}
              onRetry={handleRetry}
            />
          </section>
        )}

        {/* Video Info & Quality Selection Card */}
        {videoInfo && !job && (
          <section className="mt-7 animate-fadeUp rounded-3xl border border-slate-200/90 bg-white/95 p-5 sm:p-7 shadow-card">
            {/* Media Header */}
            <div className="flex flex-col sm:flex-row gap-5 pb-6 border-b border-slate-100">
              <div className="relative w-full sm:w-56 aspect-video shrink-0 overflow-hidden rounded-2xl bg-slate-100 border border-slate-200/80">
                {videoInfo.thumbnail ? (
                  <img
                    src={videoInfo.thumbnail}
                    alt={videoInfo.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                    <FileVideo className="h-10 w-10" />
                  </div>
                )}
                {videoInfo.duration_text && (
                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2 py-0.5 text-xs font-bold text-white backdrop-blur-sm">
                    <Clock className="h-3 w-3" />
                    {videoInfo.duration_text}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        PLATFORM_META[videoInfo.platform].badgeBg
                      } ${PLATFORM_META[videoInfo.platform].badgeText}`}
                    >
                      <PlatformIcon platform={videoInfo.platform} className="w-3.5 h-3.5" />
                      {PLATFORM_META[videoInfo.platform].name}
                    </span>
                    {videoInfo.uploader && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        {videoInfo.uploader}
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug line-clamp-2">
                    {videoInfo.title}
                  </h2>
                </div>

                {/* Output filename preview */}
                <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] block mb-0.5">
                    Auto-Saved Filename
                  </span>
                  <span className="font-semibold text-slate-800 break-all">
                    {mode === "mp4" && `${videoInfo.safe_filename}.mp4`}
                    {mode === "mp3" && `${videoInfo.safe_filename}.mp3`}
                    {mode === "both" &&
                      `${videoInfo.safe_filename}.mp4  +  ${videoInfo.safe_filename}.mp3`}
                  </span>
                </div>
              </div>
            </div>

            {/* Format Mode Selector: MP4 | MP3 | Both Together */}
            <div className="mt-6">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-3">
                1. Choose Download Format
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: "both" as DownloadMode,
                    title: "MP4 + MP3 Both",
                    desc: "Download video & audio together",
                    icon: Layers,
                    badge: "Dual Save",
                  },
                  {
                    id: "mp4" as DownloadMode,
                    title: "MP4 Video",
                    desc: "HD / 4K video with audio",
                    icon: FileVideo,
                    badge: null,
                  },
                  {
                    id: "mp3" as DownloadMode,
                    title: "MP3 Audio",
                    desc: "High-bitrate audio only",
                    icon: FileAudio,
                    badge: null,
                  },
                ].map((opt) => {
                  const active = mode === opt.id;
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMode(opt.id)}
                      className={`relative flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                        active
                          ? "border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-500/20 shadow-sm"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          active
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900">{opt.title}</span>
                          {opt.badge && (
                            <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Available Video Qualities */}
            {(mode === "mp4" || mode === "both") && (
              <div className="mt-6">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-3">
                  2. Select Available Video Quality (MP4)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {videoInfo.video_qualities.map((q) => {
                    const active = selectedHeight === q.height;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setSelectedHeight(q.height)}
                        className={`relative flex flex-col justify-between rounded-2xl border p-3 text-left transition-all ${
                          active
                            ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-extrabold text-slate-900">{q.label}</span>
                          {active && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-1">
                          {q.badge ? (
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                active
                                  ? "bg-indigo-100 text-indigo-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {q.badge}
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-slate-400">MP4</span>
                          )}
                          <span className="text-[11px] font-medium text-slate-500">
                            {q.filesize_text || "Auto"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Available Audio Qualities */}
            {(mode === "mp3" || mode === "both") && (
              <div className="mt-6">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-3">
                  {mode === "both" ? "3." : "2."} Select Audio Quality (MP3)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {videoInfo.audio_qualities.map((a) => {
                    const active = selectedBitrate === a.bitrate;
                    return (
                      <button
                        key={a.bitrate}
                        type="button"
                        onClick={() => setSelectedBitrate(a.bitrate)}
                        className={`flex items-center justify-between rounded-2xl border px-3.5 py-3 text-left transition-all ${
                          active
                            ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                        }`}
                      >
                        <div>
                          <div className="text-sm font-bold text-slate-900">{a.bitrate} kbps</div>
                          <div className="text-[11px] font-medium text-slate-500">
                            {a.badge || "MP3"}
                          </div>
                        </div>
                        {active && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Download Action Bar */}
            <div className="mt-7 pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Trash2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Auto-saves to your device &amp; deletes immediately from server</span>
              </div>

              <button
                type="button"
                onClick={handleStartDownload}
                disabled={isDownloading}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 hover:brightness-105 active:scale-[0.98] transition-transform duration-150"
              >
                <Download className="h-[18px] w-[18px]" />
                <span>{downloadCtaLabel}</span>
              </button>
            </div>
          </section>
        )}

      </main>

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <HowItWorks />
        <Features />
        <About />
      </div>

      <Footer />
    </div>
  );
}

export default App;
