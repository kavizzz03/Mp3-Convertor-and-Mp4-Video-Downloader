import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileAudio,
  FileVideo,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { FileTransferState, JobStatus } from "../types";

interface ProgressCardProps {
  job: JobStatus;
  overallPercent: number;
  transfers: FileTransferState[];
  serverCleaned: boolean;
  onReset: () => void;
  onRetry: () => void;
}

export const ProgressCard: React.FC<ProgressCardProps> = ({
  job,
  overallPercent,
  transfers,
  serverCleaned,
  onReset,
  onRetry,
}) => {
  const isError = job.status === "error";
  const isAllDone =
    !isError &&
    transfers.length > 0 &&
    transfers.every((t) => t.status === "saved") &&
    overallPercent >= 100;

  const roundedPercent = Math.min(100, Math.max(0, Math.round(overallPercent)));

  // SVG circular progress ring geometry
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (roundedPercent / 100) * circumference;

  const steps = [
    {
      label: "Fetch Media",
      done: job.progress >= 70 || job.status === "converting" || job.status === "ready" || isAllDone,
      active: job.status === "queued" || job.status === "downloading",
    },
    {
      label: "Process Format",
      done: job.status === "ready" || job.status === "completed" || isAllDone,
      active: job.status === "converting",
    },
    {
      label: "Save to Device",
      done: isAllDone,
      active: job.status === "ready" && !isAllDone,
    },
    {
      label: "Server Deleted",
      done: serverCleaned || isAllDone,
      active: false,
    },
  ];

  return (
    <div className="animate-fadeUp rounded-3xl border border-slate-200/90 bg-white/95 p-6 sm:p-7 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {/* Circular live percentage ring */}
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="5"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke={isError ? "#e11d48" : isAllDone ? "#10b981" : "#4f46e5"}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              {isError ? (
                <AlertCircle className="h-6 w-6 text-rose-600" />
              ) : isAllDone ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              )}
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                {isError
                  ? "Download Failed"
                  : isAllDone
                    ? "Saved to Your Device!"
                    : job.stage || "Preparing Download"}
              </h3>
              {isAllDone && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                  <Sparkles className="h-3 w-3" /> Complete
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-slate-500 break-words">
              {isError
                ? job.error || "An unexpected error occurred."
                : isAllDone
                  ? "Your files have been automatically saved and permanently wiped from the server."
                  : job.detail || "Working on your media..."}
            </p>
          </div>
        </div>

        {/* Big crisp percentage readout */}
        <div className="text-right shrink-0">
          <div
            className={`text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums ${
              isError
                ? "text-rose-600"
                : isAllDone
                  ? "text-emerald-600"
                  : "bg-gradient-to-r from-indigo-600 to-sky-600 bg-clip-text text-transparent"
            }`}
          >
            {roundedPercent}%
          </div>
          {(job.speed || job.eta) && !isAllDone && !isError && (
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
              {job.speed ? `${job.speed}` : ""}
              {job.speed && job.eta ? " • " : ""}
              {job.eta ? `ETA ${job.eta}` : ""}
            </div>
          )}
        </div>
      </div>

      {/* Main animated progress bar */}
      <div className="mt-5">
        <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200/80">
          <div
            className={`relative h-full rounded-full transition-all duration-300 ease-out ${
              isError
                ? "bg-rose-500"
                : isAllDone
                  ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                  : "bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500"
            }`}
            style={{ width: `${roundedPercent}%` }}
          >
            {!isError && !isAllDone && (
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer" />
            )}
          </div>
        </div>
      </div>

      {/* 4-stage pipeline indicator */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {steps.map((step, idx) => (
          <div
            key={step.label}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              step.done
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-700"
                : step.active
                  ? "border-indigo-200 bg-indigo-50/80 text-indigo-700"
                  : "border-slate-200/80 bg-slate-50/70 text-slate-400"
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                step.done
                  ? "bg-emerald-600 text-white"
                  : step.active
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-200 text-slate-500"
              }`}
            >
              {step.done ? "✓" : idx + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </div>
        ))}
      </div>

      {/* Individual file transfer status (especially helpful when downloading Both MP4 + MP3) */}
      {transfers.length > 0 && (
        <div className="mt-5 space-y-2.5">
          {transfers.map((item) => (
            <div
              key={item.kind}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    item.kind === "mp4"
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-sky-100 text-sky-700"
                  }`}
                >
                  {item.kind === "mp4" ? (
                    <FileVideo className="h-[18px] w-[18px]" />
                  ) : (
                    <FileAudio className="h-[18px] w-[18px]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">{item.filename}</p>
                  <p className="text-xs text-slate-500">
                    {item.status === "saved"
                      ? "Saved to device • Deleted from server"
                      : item.status === "saving"
                        ? `Transferring to device... ${item.progress}%`
                        : item.status === "error"
                          ? "Transfer failed"
                          : "Queued for device save"}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {item.status === "saved" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> 100%
                  </span>
                ) : item.status === "saving" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-bold text-indigo-700 tabular-nums">
                    <Download className="h-3.5 w-3.5 animate-bounce" /> {item.progress}%
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-slate-400">Waiting</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Privacy / Auto-delete confirmation + Action buttons */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
          {serverCleaned || isAllDone ? (
            <>
              <Trash2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="text-emerald-700 font-semibold">
                Temporary server files automatically deleted
              </span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4 text-indigo-500 shrink-0" />
              <span>Files auto-delete from server immediately after saving</span>
            </>
          )}
        </div>

        {(isAllDone || isError) && (
          <div className="flex items-center gap-2">
            {isError && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Try Again
              </button>
            )}
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              Download Another Video
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
