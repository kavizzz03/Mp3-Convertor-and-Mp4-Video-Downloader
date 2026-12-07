import React from "react";
import type { PlatformKey } from "../types";

export const PLATFORM_META: Record<
  PlatformKey,
  {
    name: string;
    subtitle: string;
    badgeBg: string;
    badgeText: string;
    ring: string;
    dot: string;
  }
> = {
  youtube: {
    name: "YouTube",
    subtitle: "Videos & Shorts",
    badgeBg: "bg-red-50 border-red-200/80",
    badgeText: "text-red-700",
    ring: "ring-red-500/20 border-red-300",
    dot: "bg-red-500",
  },
  tiktok: {
    name: "TikTok",
    subtitle: "Videos & Clips",
    badgeBg: "bg-slate-100 border-slate-300/80",
    badgeText: "text-slate-900",
    ring: "ring-slate-900/10 border-slate-400",
    dot: "bg-slate-900",
  },
  instagram: {
    name: "Instagram",
    subtitle: "Reels & Videos",
    badgeBg: "bg-pink-50 border-pink-200/80",
    badgeText: "text-pink-700",
    ring: "ring-pink-500/20 border-pink-300",
    dot: "bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600",
  },
  facebook: {
    name: "Facebook",
    subtitle: "Reels & Watch",
    badgeBg: "bg-blue-50 border-blue-200/80",
    badgeText: "text-blue-700",
    ring: "ring-blue-500/20 border-blue-300",
    dot: "bg-blue-600",
  },
};

export const PlatformIcon: React.FC<{ platform: PlatformKey; className?: string }> = ({
  platform,
  className = "w-4 h-4",
}) => {
  switch (platform) {
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={`${className} text-red-600`}>
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={`${className} text-slate-900`}>
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`${className} text-pink-600`}>
          <rect x="2" y="2" width="20" height="20" rx="5" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={`${className} text-blue-600`}>
          <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07Z" />
        </svg>
      );
  }
};
