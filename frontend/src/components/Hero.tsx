import React from "react";
import { PLATFORM_META, PlatformIcon } from "./PlatformIcons";
import type { PlatformKey } from "../types";

const CHIPS: { p: PlatformKey; cls: string }[] = [
  { p: "youtube", cls: "sm:-rotate-1" },
  { p: "tiktok", cls: "sm:rotate-1" },
  { p: "instagram", cls: "sm:-rotate-1" },
  { p: "facebook", cls: "sm:rotate-1" },
];

export const Hero: React.FC = () => (
  <section className="mx-auto max-w-3xl text-center animate-enter">
    <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
      <span className="h-2 w-2 rounded-full bg-emerald-500" />
      Version 3 is live — faster, cleaner, with quality selection.
    </p>

    <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-6xl">
      Save any reel or video as{" "}
      <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 bg-clip-text text-transparent">
        MP4 or MP3
      </span>
    </h1>

    <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-500">
      Paste a link from YouTube, TikTok, Instagram, or Facebook, pick the exact quality you want,
      and the file lands on your device with the original title. Nothing stays on our server.
    </p>

    <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
      {CHIPS.map(({ p, cls }) => (
        <div
          key={p}
          className={`flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:border-indigo-200 ${cls}`}
        >
          <PlatformIcon platform={p} className="h-5 w-5" />
          <div className="text-left leading-tight">
            <div className="text-sm font-bold text-slate-900">{PLATFORM_META[p].name}</div>
            <div className="text-[11px] text-slate-500">{PLATFORM_META[p].subtitle}</div>
          </div>
        </div>
      ))}
    </div>
  </section>
);
