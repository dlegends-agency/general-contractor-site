import { useState } from "react";
import { ArrowRight, Hammer } from "lucide-react";
import { Photo } from "@/components/Photo";
import { RotatingWord } from "@/components/home/RotatingWord";
import { buttonClass } from "@/components/ui/Button";
import { JOB_TYPES, type JobType } from "@/config/services";
import { openLeadForm } from "@/lib/lead-events";
import { delay } from "@/lib/reveal";

const endings = ["done?", "fixed?", "built?", "remodeled?", "repaired?"];

const popular: JobType[] = ["Roofing", "Kitchen or Bathroom", "Plumbing", "Electrical", "Handyman Repairs"];

const photos = [
  { src: "/images/hero.jpg", alt: "Construction crew framing a new building", shift: "lg:translate-y-8" },
  { src: "/images/svc-roofing.jpg", alt: "Roofers working on a brick house", shift: "" },
  { src: "/images/svc-kitchen.jpg", alt: "Finished modern kitchen", shift: "lg:translate-y-8" },
  { src: "/images/svc-electrical.jpg", alt: "Electrician working on a panel", shift: "" },
];

/** Homepage opener: pick a job, then jump into the request form with it preselected. */
export function JobFinder() {
  const [job, setJob] = useState<JobType | "">("");
  return (
    <section id="top" aria-labelledby="hero-title" className="overflow-hidden bg-gradient-to-b from-blue-50 to-white">
      <div className="mx-auto max-w-4xl px-4 pt-12 text-center sm:px-6 sm:pt-16">
        <p className="anim-fade-up text-xs font-semibold tracking-[0.2em] text-primary uppercase">Find · Connect · Hire</p>
        <h1 id="hero-title" style={delay(100)} className="anim-fade-up mt-5 text-4xl font-bold text-navy sm:text-6xl">
          What do you need <RotatingWord words={endings} />
        </h1>
        <p style={delay(220)} className="anim-fade-up mx-auto mt-4 max-w-2xl text-base text-slate-700 sm:text-lg">
          From a leaky faucet to a whole new build. Tell us the job and we&apos;ll help you find independent Texas contractors.
        </p>
        <form style={delay(340)} onSubmit={(e) => { e.preventDefault(); openLeadForm(job || undefined); }}
          className="anim-fade-up mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-lg shadow-blue-900/10 sm:flex-row">
          <label htmlFor="finder-job" className="sr-only">Type of job</label>
          <span className="flex flex-1 items-center gap-3 px-3">
            <Hammer className="size-5 shrink-0 text-primary" aria-hidden />
            <select id="finder-job" value={job} onChange={(e) => setJob(e.target.value as JobType | "")} className="w-full bg-transparent py-3 text-base font-semibold text-navy">
              <option value="">Choose a type of job…</option>
              {JOB_TYPES.map((j) => <option key={j} value={j}>{j}</option>)}
            </select>
          </span>
          <button type="submit" className={buttonClass("primary", "px-8")}>
            Find contractors <ArrowRight className="size-4" aria-hidden />
          </button>
        </form>
        <ul style={delay(460)} className="anim-fade-up mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
          <li className="font-semibold text-slate-600">Popular:</li>
          {popular.map((p) => (
            <li key={p}>
              <button type="button" onClick={() => openLeadForm(p)} className="rounded-full border border-blue-200 bg-white px-3 py-1 font-medium text-navy transition hover:-translate-y-0.5 hover:shadow-md hover:border-primary hover:text-primary">{p}</button>
            </li>
          ))}
        </ul>
      </div>
      <ul className="mx-auto mt-10 grid max-w-site grid-cols-2 gap-3 px-4 pb-6 sm:px-6 lg:grid-cols-4 lg:pb-16">
        {photos.map((p, i) => (
          <li key={p.src} className={p.shift}>
            <div style={delay(520 + i * 130)} className="anim-fade-up overflow-hidden rounded-xl">
            <Photo src={p.src} alt={p.alt} width={800} height={500} decoding="async" className="h-40 w-full object-cover transition-transform duration-700 hover:scale-110 sm:h-64" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
