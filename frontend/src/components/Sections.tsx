import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Building2,
  Clock3,
  Code2,
  Download,
  FileAudio,
  FileVideo,
  Layers,
  Link2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";

/** Fast, GPU-only scroll reveal that triggers once with zero layout jank. */
const Reveal: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal ${shown ? "is-in" : ""} ${className}`}>
      {children}
    </div>
  );
};

const SectionHead: React.FC<{ eyebrow: string; title: string; text: string }> = ({
  eyebrow,
  title,
  text,
}) => (
  <div className="mx-auto max-w-2xl text-center">
    <span className="inline-flex items-center rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
      {eyebrow}
    </span>
    <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
      {title}
    </h2>
    <p className="mt-3 text-sm sm:text-base text-slate-500">{text}</p>
  </div>
);

export const HowItWorks: React.FC = () => {
  const steps = [
    {
      icon: Link2,
      title: "Paste the link",
      desc: "Copy any video or reel URL from YouTube, TikTok, Instagram, or Facebook and drop it in the bar.",
    },
    {
      icon: SlidersHorizontal,
      title: "Pick format & quality",
      desc: "Choose MP4, MP3, or both together — then select your preferred resolution and audio bitrate.",
    },
    {
      icon: Download,
      title: "Watch live progress",
      desc: "Track real-time fetching, FFmpeg processing, and browser saving percentage from 0% to 100%.",
    },
    {
      icon: Trash2,
      title: "Server wipes it",
      desc: "The moment your file lands on your device, the temporary copy is permanently deleted on the server.",
    },
  ];

  return (
    <section id="how-it-works" className="scroll-mt-24 py-20">
      <Reveal>
        <SectionHead
          eyebrow="Simple Workflow"
          title="How it works"
          text="Four fast steps, original filenames, no account or clutter."
        />
      </Reveal>

      <Reveal className="relative mt-12">
        <div className="absolute left-6 right-6 top-8 hidden h-px bg-gradient-to-r from-transparent via-indigo-200 to-transparent lg:block" />
        <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li
              key={s.title}
              className="group relative rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm transition-transform duration-150 hover:-translate-y-1 hover:border-indigo-300"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-md shadow-indigo-500/20 transition-transform duration-150 group-hover:scale-105">
                  <s.icon className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-500">
                  0{i + 1}
                </span>
              </div>
              <h3 className="mt-5 text-base font-bold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.desc}</p>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  );
};

export const Features: React.FC = () => {
  const items = [
    {
      icon: Layers,
      title: "MP4 and MP3 together",
      desc: "Save the HD video, studio-grade audio, or both files simultaneously in one click.",
      tone: "bg-indigo-50 text-indigo-600 border-indigo-100",
    },
    {
      icon: FileVideo,
      title: "Video quality select",
      desc: "Inspect every resolution the source offers (up to 4K) and pick the exact one you want.",
      tone: "bg-sky-50 text-sky-600 border-sky-100",
    },
    {
      icon: FileAudio,
      title: "Audio bitrate select",
      desc: "Choose 320, 256, 192, or 128 kbps MP3 tailored for music, podcasts, or voice notes.",
      tone: "bg-violet-50 text-violet-600 border-violet-100",
    },
    {
      icon: Sparkles,
      title: "Original titles",
      desc: "Every file is automatically named after the linked video so your Downloads folder stays clean.",
      tone: "bg-amber-50 text-amber-600 border-amber-100",
    },
    {
      icon: ShieldCheck,
      title: "Zero server storage",
      desc: "Files stream directly to your device and are automatically wiped from server storage right after.",
      tone: "bg-emerald-50 text-emerald-600 border-emerald-100",
    },
    {
      icon: Clock3,
      title: "Live progress tracking",
      desc: "Real-time download percentage, speed, ETA, and per-file transfer status while you wait.",
      tone: "bg-rose-50 text-rose-600 border-rose-100",
    },
  ];

  return (
    <section id="features" className="scroll-mt-24 pb-20">
      <Reveal>
        <SectionHead
          eyebrow="Built for Speed"
          title="Everything you need, nothing you don't"
          text="Engineered around the four platforms people actually save videos and audio from."
        />
      </Reveal>

      <Reveal className="mt-11 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((f) => (
          <div
            key={f.title}
            className="group rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm transition-transform duration-150 hover:-translate-y-1 hover:border-indigo-300"
          >
            <span
              className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border transition-transform duration-150 group-hover:scale-105 ${f.tone}`}
            >
              <f.icon className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">{f.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{f.desc}</p>
          </div>
        ))}
      </Reveal>
    </section>
  );
};

export const About: React.FC = () => (
  <section id="about" className="scroll-mt-24 pb-12">
    <Reveal>
      <div className="overflow-hidden rounded-[2rem] border border-slate-200/90 bg-white shadow-card">
        <div className="grid lg:grid-cols-12">
          {/* Left Story & Timeline */}
          <div className="p-8 sm:p-10 lg:col-span-7">
            <span className="inline-flex items-center rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              Our Story
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              About DownVid Studio
            </h2>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600">
              DownVid Studio started in 2025 as a small tool for saving videos without ads, sign-ups
              or clutter. It is now on version 3: a faster engine, a cleaner interface, and full
              control over the quality of every file.
            </p>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600">
              It supports Instagram, TikTok, YouTube and Facebook reels and videos, in both MP4 and
              MP3, and every file is deleted from the server as soon as it reaches your device.
            </p>

            <ol className="mt-8 space-y-5 border-l-2 border-indigo-100 pl-6">
              <li className="relative">
                <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-indigo-400 ring-2 ring-indigo-100" />
                <p className="text-sm font-bold text-slate-900">2025: The beginning</p>
                <p className="text-sm text-slate-500">
                  First release of a simple, private video downloader.
                </p>
              </li>
              <li className="relative">
                <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 ring-2 ring-emerald-200" />
                <p className="text-sm font-bold text-slate-900">Version 3: Today</p>
                <p className="text-sm text-slate-500">
                  Four platforms, MP4 and MP3, quality selection and live progress.
                </p>
              </li>
            </ol>
          </div>

          {/* Right Stats & Designed/Developed Breakdown */}
          <div className="flex flex-col justify-between gap-5 border-t border-slate-100 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/80 p-8 sm:p-10 lg:col-span-5 lg:border-l lg:border-t-0">
            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                ["4", "platforms"],
                ["2", "formats"],
                ["v3", "2025 to now"],
              ].map(([n, l]) => (
                <div
                  key={l}
                  className="rounded-2xl border border-slate-200/90 bg-white py-4 px-2 shadow-sm transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="text-2xl font-extrabold bg-gradient-to-r from-indigo-600 to-sky-500 bg-clip-text text-transparent">
                    {n}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-slate-500">{l}</div>
                </div>
              ))}
            </div>

            {/* Breakdown: Vexel IT & Kavindu Bogahawatte */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Designed and Developed by
              </p>
              <div className="mt-3.5 space-y-2.5">
                <a
                  href="https://www.vexelit.xyz/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/70 to-sky-50/60 px-3.5 py-3 transition-transform duration-150 hover:-translate-y-0.5 hover:border-indigo-300"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-sm">
                      <Building2 className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 truncate">
                        Vexel IT
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 truncate">
                        Software &amp; Digital Studio
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-indigo-500 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>

                <a
                  href="https://www.kavindubogahawatte.dev/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 transition-transform duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
                      <Code2 className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 truncate">
                        Kavindu Bogahawatte
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 truncate">
                        Founder &amp; Lead Developer
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  </section>
);
