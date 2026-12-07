import { ArrowRight, TriangleAlert } from "lucide-react";
import { OpenFormButton } from "@/components/OpenFormButton";
import type { JobType } from "@/config/services";
import { reveal } from "@/lib/reveal";

const situations: { title: string; text: string; issue: JobType }[] = [
  { title: "Water where it shouldn't be", text: "Shut off the supply if you safely can.", issue: "Plumbing" },
  { title: "Sparks, smells or tripping breakers", text: "Leave electrical faults to a licensed electrician.", issue: "Electrical" },
  { title: "Storm or roof damage", text: "Photograph it and protect the inside.", issue: "Roofing" },
  { title: "No AC or heat", text: "Check the thermostat, filter and breaker first.", issue: "Heating & Cooling" },
];

export function Urgent() {
  return (
    <section aria-labelledby="urgent-title" className="overflow-x-clip bg-white py-16 sm:py-20">
      <div className="mx-auto grid max-w-site px-4 sm:px-6 lg:grid-cols-[22rem_1fr]">
        <div {...reveal(0, "left")} className="bg-primary p-8 text-white">
          <span className="anim-alert inline-grid size-14 place-items-center rounded-full bg-white/15"><TriangleAlert className="size-8" aria-hidden /></span>
          <h2 id="urgent-title" className="mt-4 text-3xl font-bold">Can&apos;t wait?</h2>
          <p className="mt-3 text-sm leading-relaxed">
            For a gas smell, fire or carbon monoxide alarm, leave the area and call emergency services or your utility. Do not wait for a contractor to reply to a request here.
          </p>
        </div>
        <ul className="divide-y divide-slate-200 border border-slate-200">
          {situations.map((s, i) => (
            <li key={s.title} {...reveal(i, "right")} className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
              <div>
                <h3 className="text-lg font-extrabold text-navy">{s.title}</h3>
                <p className="text-sm text-slate-600">{s.text}</p>
              </div>
              <OpenFormButton issue={s.issue} variant="link" ariaLabel={`Request help: ${s.title}`}>
                <span className="font-bold">Request help</span> <ArrowRight className="size-4" aria-hidden />
              </OpenFormButton>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
