import React, { useId } from "react";

/** DownVid Studio mark: a play triangle turned downward (video + download) over a tray line. */
export const LogoMark: React.FC<{ className?: string }> = ({ className = "h-9 w-9" }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" className={className} role="img" aria-label="DownVid Studio logo">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${id})`} />
      <path d="M13 12.5h14L20 25Z" fill="#fff" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M12.5 31h15" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" opacity=".9" />
    </svg>
  );
};

export const Logo: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <LogoMark />
    <span className="leading-none">
      <span className="block text-[17px] font-extrabold tracking-tight text-slate-900">
        DownVid <span className="font-semibold text-indigo-600">Studio</span>
      </span>
      <span className="mt-1 block text-[11px] font-medium text-slate-400">Video &amp; audio saver</span>
    </span>
  </span>
);
