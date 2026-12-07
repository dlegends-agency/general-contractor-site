import { Photo } from "@/components/Photo";
import { reveal } from "@/lib/reveal";

const steps = [
  { title: "Describe the job", text: "Choose the type of work, say how soon you need it and add any details that help." },
  { title: "Tell us where", text: "Share the job address and how you want to be contacted." },
  { title: "Hear from contractors", text: "We review your request and may pass it to suitable local contractors, where available." },
  { title: "Compare and hire", text: "Check credentials, compare written estimates and choose who you want. The agreement is between you and them." },
];

export function Process() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="overflow-x-clip bg-navy py-16 text-white sm:py-20">
      <div className="mx-auto grid max-w-site gap-10 px-4 sm:px-6 lg:grid-cols-2">
        <div {...reveal(0, "left")} className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-xs font-bold tracking-[0.2em] text-sky-300 uppercase">How it works</p>
          <h2 id="how-title" className="mt-3 text-3xl font-bold sm:text-5xl">From idea to hired in four moves</h2>
          <Photo src="/images/dir-crew.jpg" alt="Contractors reviewing plans on a job site" width={800} height={727} loading="lazy" decoding="async"
            className="mt-8 hidden h-72 w-full rounded-xl object-cover lg:block" />
        </div>
        <ol className="divide-y divide-white/15">
          {steps.map((s, i) => (
            <li key={s.title} {...reveal(i, "right")} className="group flex gap-6 py-8 first:pt-0">
              <span aria-hidden className="text-5xl leading-none font-bold text-accent transition-transform duration-300 group-hover:scale-110 sm:text-6xl">{`0${i + 1}`}</span>
              <div>
                <h3 className="text-xl font-extrabold">{s.title}</h3>
                <p className="mt-2 text-slate-300">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
