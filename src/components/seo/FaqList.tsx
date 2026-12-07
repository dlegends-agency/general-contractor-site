import { Plus } from "lucide-react";
import type { FaqItem } from "@/config/faq";

/** Native <details> accordion: keyboard accessible, works without client JS, content stays in the HTML for crawlers. */
export function FaqList({ faqs }: { faqs: FaqItem[] }) {
  return (
    <div className="border-t-2 border-navy">
      {faqs.map((f) => (
        <details key={f.question} className="group border-b border-slate-300">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-bold text-navy hover:text-primary [&::-webkit-details-marker]:hidden">
            {f.question}
            <Plus className="size-5 shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden />
          </summary>
          <p className="pb-5 leading-relaxed text-slate-700">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
