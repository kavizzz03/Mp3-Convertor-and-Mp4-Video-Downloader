import React, { useState } from "react";
import { ArrowDownToLine, Menu, ShieldCheck, X } from "lucide-react";
import { Logo } from "./Logo";

const LINKS = [
  { href: "#download", label: "Downloader" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#about", label: "About" },
];

export const Header: React.FC<{ onHome: () => void }> = ({ onHome }) => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 shadow-[0_1px_12px_-4px_rgba(15,23,42,0.06)]">
      <div className="mx-auto flex h-[70px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            onHome();
          }}
          className="group rounded-xl text-left transition-transform duration-150 hover:scale-[1.02] focus:outline-none"
        >
          <Logo />
        </button>

        {/* Modern Centered Floating Pill Navigation */}
        <nav
          className="hidden md:flex items-center gap-1 rounded-full border border-slate-200/90 bg-slate-50/90 p-1.5 shadow-inner"
          aria-label="Main"
        >
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full px-4 py-1.5 text-[13px] font-semibold text-slate-600 transition-colors duration-150 hover:bg-white hover:text-indigo-700 hover:shadow-sm"
            >
              {l.label}
            </a>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5">
          <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-3 py-1 text-[11px] font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero-Storage
          </span>

          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-indigo-200/90 bg-indigo-50/90 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            v3.0
          </span>

          <a
            href="#download"
            className="group hidden sm:inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 px-4 py-2 text-xs font-bold text-white shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:from-indigo-600 hover:via-blue-600 hover:to-sky-500"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-y-0.5" />
            <span>Download</span>
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3.5 animate-enter">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
              >
                {l.label}
              </a>
            ))}
            <a
              href="#download"
              onClick={() => setMenuOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 px-4 py-2.5 text-sm font-bold text-white"
            >
              <ArrowDownToLine className="h-4 w-4" />
              Start Download
            </a>
          </nav>
        </div>
      )}
    </header>
  );
};
