import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Photo } from "@/components/Photo";
import { buttonClass } from "@/components/ui/Button";
import { reveal } from "@/lib/reveal";

const points = ["List your business name, phone and address free", "Go Featured to show your full profile", "A listing doesn't guarantee calls, leads or jobs"];

export function ForContractors() {
  return (
    <section aria-labelledby="pros-title" className="grid overflow-x-clip bg-navy lg:grid-cols-2">
      <div className="overflow-hidden">
        <div {...reveal(0, "zoom")} className="size-full">
          <Photo src="/images/svc-additions.jpg" alt="House frame under construction" width={800} height={500} loading="lazy" decoding="async" className="size-full max-h-[28rem] min-h-64 object-cover" />
        </div>
      </div>
      <div className="px-4 py-12 text-white sm:px-12">
        <p className="text-xs font-bold tracking-[0.2em] text-sky-300 uppercase">For contractors</p>
        <h2 id="pros-title" className="mt-3 text-3xl font-bold sm:text-4xl">Put your business on the map</h2>
        <ul className="mt-6 space-y-3">
          {points.map((p, i) => <li key={p} {...reveal(i + 1, "right")} className="flex items-start gap-3"><Check className="mt-1 size-5 shrink-0 text-accent" strokeWidth={3} aria-hidden /> {p}</li>)}
        </ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/directory/add" className={buttonClass("primary", "")}>List your business</Link>
          <Link to="/pricing" className={buttonClass("secondary", "!border-white/40 !bg-transparent !text-white hover:!bg-white/10")}>See pricing</Link>
        </div>
      </div>
    </section>
  );
}
