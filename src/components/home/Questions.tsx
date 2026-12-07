import { faqs } from "@/config/faq";
import { FaqList } from "@/components/seo/FaqList";
import { reveal } from "@/lib/reveal";

const half = Math.ceil(faqs.length / 2);

export function Questions() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-surface py-16 sm:py-20">
      <div className="mx-auto max-w-site px-4 sm:px-6">
        <h2 {...reveal()} id="faq-title" className="mb-8 text-center text-3xl font-bold text-navy sm:text-4xl">Straight answers</h2>
        <div {...reveal(1)} className="grid items-start gap-x-10 lg:grid-cols-2">
          <FaqList faqs={faqs.slice(0, half)} />
          <FaqList faqs={faqs.slice(half)} />
        </div>
      </div>
    </section>
  );
}
