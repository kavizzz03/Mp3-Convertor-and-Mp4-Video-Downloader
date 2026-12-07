import React, { useEffect, useRef, useState } from "react";
import {
  Clock3,
  Download,
  ExternalLink,
  FileAudio,
  FileVideo,
  Layers,
  Link2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";

/** Fades content in once, when it first scrolls into view. */
const Reveal: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setShown(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), {
      threshold: 0.05,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${shown ? "is-in" : ""} ${className}`}>
      {children}
    </div>
  );
};

const SectionHead: React.FC<{ title: string; text: string }> = ({ title, text }) => (
  <div className="mx-auto max-w-2xl text-center">
    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{title}</h2>
    <p className="mt-3 text-slate-500">{text}</p>
  </div>
);

export const HowItWorks: React.FC = () => {
  const steps = [
    { icon: Link2, title: "Paste the link", desc: "Copy a video or reel URL from YouTube, TikTok, Instagram or Facebook and drop it in the box." },
    { icon: SlidersHorizontal, title: "Pick format and quality", desc: "Choose MP4, MP3 or both, then select a video resolution and an audio bitrate." },
    { icon: Download, title: "Watch it process", desc: "A live progress bar shows fetching, converting and saving to your device." },
    { icon: Trash2, title: "Server wipes it", desc: "The moment the file is saved, the temporary copy is deleted from our server." },
  ];
  return (
    <section id="how-it-works" className="scroll-mt-24 py-20">
      <Reveal>
        <SectionHead title="How it works" text="Four steps, about a minute, no account needed." />
      </Reveal>
      <Reveal className="relative mt-12">
        <div className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-indigo-200 to-transparent lg:block" />
        <ol className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li
              key={s.title}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:border-indigo-200"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-md shadow-indigo-500/20">
                  <s.icon className="h-6 w-6" />
                </span>
                <span className="text-sm font-bold text-slate-400">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{s.desc}</p>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  );
};

export const Features: React.FC = () => {
  const items = [
    { icon: Layers, title: "MP4 and MP3 together", desc: "Save the video, the audio, or both files from one click.", tone: "bg-indigo-50 text-indigo-600" },
    { icon: FileVideo, title: "Video quality select", desc: "See every resolution the source offers and choose the one you want.", tone: "bg-sky-50 text-sky-600" },
    { icon: FileAudio, title: "Audio bitrate select", desc: "Pick the MP3 bitrate that suits music, podcasts or voice notes.", tone: "bg-violet-50 text-violet-600" },
    { icon: Sparkles, title: "Original titles", desc: "Files are named after the video, so your library stays tidy.", tone: "bg-amber-50 text-amber-600" },
    { icon: ShieldCheck, title: "Zero server storage", desc: "Files stream straight to your device and are erased right after.", tone: "bg-emerald-50 text-emerald-600" },
    { icon: Clock3, title: "Live progress", desc: "Speed, time left and per-file status while you wait.", tone: "bg-rose-50 text-rose-600" },
  ];
  return (
    <section id="features" className="scroll-mt-24 pb-20">
      <Reveal>
        <SectionHead title="Everything you need, nothing you don't" text="Built around the four platforms people actually save from." />
      </Reveal>
      <Reveal className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((f) => (
          <div
            key={f.title}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:border-indigo-200"
          >
            <span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${f.tone}`}>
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
  <section id="about" className="scroll-mt-24 pb-10">
    <Reveal>
      <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-card">
        <div className="grid lg:grid-cols-5">
          <div className="p-8 sm:p-10 lg:col-span-3">
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">About DownVid Studio</h2>
            <p className="mt-4 leading-relaxed text-slate-600">
              DownVid Studio started in 2025 as a small tool for saving videos without ads, sign-ups or
              clutter. It is now on version 3: a faster engine, a cleaner interface, and full control
              over the quality of every file.
            </p>
            <p className="mt-3 leading-relaxed text-slate-600">
              It supports Instagram, TikTok, YouTube and Facebook reels and videos, in both MP4 and MP3,
              and every file is deleted from the server as soon as it reaches your device.
            </p>

            <ol className="mt-8 space-y-5 border-l-2 border-indigo-100 pl-6">
              <li className="relative">
                <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-indigo-300 ring-2 ring-indigo-100" />
                <p className="text-sm font-bold text-slate-900">2025: The beginning</p>
                <p className="text-sm text-slate-500">First release of a simple, private video downloader.</p>
              </li>
              <li className="relative">
                <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 ring-2 ring-emerald-200" />
                <p className="text-sm font-bold text-slate-900">Version 3: Today</p>
                <p className="text-sm text-slate-500">Four platforms, MP4 and MP3, quality selection and live progress.</p>
              </li>
            </ol>
          </div>

          <div className="space-y-4 border-t border-slate-100 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-8 sm:p-10 lg:col-span-2 lg:border-l lg:border-t-0">
            <div className="grid grid-cols-3 gap-3 text-center">
              {[["4", "platforms"], ["2", "formats"], ["v3", "2025 to now"]].map(([n, l]) => (
                <div key={l} className="rounded-2xl border border-slate-200 bg-white py-4">
                  <div className="text-2xl font-extrabold text-indigo-600">{n}</div>
                  <div className="text-[11px] font-medium text-slate-500">{l}</div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-sm font-bold text-slate-900">Designed and Developed by</p>
              <div className="mt-3 space-y-2">
                <a
                  href="https://www.vexelit.xyz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between rounded-xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/70 to-sky-50/70 px-3.5 py-2.5 text-sm font-bold text-indigo-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-sm"
                >
                  <span>Vexel IT by Kavizz</span>
                  <ExternalLink className="h-4 w-4 text-indigo-500 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  </section>
);
