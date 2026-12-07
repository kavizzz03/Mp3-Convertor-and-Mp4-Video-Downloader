import React from "react";
import { Sparkles } from "lucide-react";
import { PLATFORM_META, PlatformIcon } from "./PlatformIcons";
import type { PlatformKey } from "../types";

const CHIPS: { p: PlatformKey; tilt: string }[] = [
  { p: "youtube", tilt: "sm:-rotate-1" },
  { p: "tiktok", tilt: "sm:rotate-1" },
  { p: "instagram", tilt: "sm:-rotate-1" },
  { p: "facebook", tilt: "sm:rotate-1" },
];

export const Hero: React.FC = () => (
  <section className="mx-auto max-w-3xl text-center animate-enter">
    <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
        <Sparkles className="h-3 w-3" />
      </span>
      <span>DownVid Studio v3</span>
      <span className="text-slate-300">•</span>
      <span className="text-emerald-700 font-bold">Fast, Free &amp; Zero-Storage</span>
    </div>

    <h1 className="mt-6 text-4xl font-extrabold leading-[1.06] tracking-tight text-slate-900 sm:text-6xl">
      Save any reel or video as{" "}
      <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 bg-clip-text text-transparent">
        MP4 or MP3
      </span>
    </h1>

    <p className="mx-auto mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-slate-500">
      Paste a link from YouTube, TikTok, Instagram, or Facebook, choose your exact video resolution
      and audio bitrate, and save directly to your device with the original title.
    </p>

    <div className="mt-7 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2.5 sm:gap-3">
      {CHIPS.map(({ p, tilt }) => (
        <div
          key={p}
          className={`group flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-sm transition-transform duration-150 hover:-translate-y-1 hover:border-indigo-300 ${tilt}`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-50 border border-slate-100 transition-transform duration-150 group-hover:scale-110">
            <PlatformIcon platform={p} className="h-[18px] w-[18px]" />
          </span>
          <div className="text-left leading-tight min-w-0">
            <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              {PLATFORM_META[p].name}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{PLATFORM_META[p].subtitle}</div>
          </div>
        </div>
      ))}
    </div>
  </section>
);
