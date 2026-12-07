import React from "react";
import { ArrowUpRight, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "./Logo";

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 border-b border-slate-100 pb-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <Logo />
            <p className="max-w-sm text-sm leading-relaxed text-slate-500">
              Save YouTube, TikTok, Instagram, and Facebook reels and videos as MP4 or MP3, in the
              exact quality you choose, with zero server retention.
            </p>
          </div>

          <div className="space-y-2.5 md:col-span-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Explore</h4>
            <ul className="space-y-2 text-sm font-medium text-slate-600">
              {[
                ["#download", "Download"],
                ["#how-it-works", "How it works"],
                ["#features", "Features"],
                ["#about", "About"],
              ].map(([href, label]) => (
                <li key={href}>
                  <a
                    href={href}
                    className="inline-flex items-center gap-1 transition-colors duration-150 hover:text-indigo-600"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5 md:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Privacy &amp; Auto-Cleanup
            </h4>
            <div className="space-y-1.5 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Instant auto-deletion active</span>
              </div>
              <p>
                Every MP4 and MP3 keeps its original title and is permanently erased from the server
                the moment it is saved to your device.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 pt-7 text-xs text-slate-500 sm:flex-row">
          <p>© 2025–{year} DownVid Studio v3. For personal and authorized use only.</p>

          <a
            href="https://www.vexelit.xyz"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-sky-50 px-4 py-2 shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:border-indigo-300"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            <span className="font-medium text-slate-600">Designed and Developed by</span>
            <span className="font-extrabold bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 bg-clip-text text-transparent">
              Vexel IT by Kavizz
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-indigo-600 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </div>
      </div>
    </footer>
  );
};
