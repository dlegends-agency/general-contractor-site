import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { PageBanner } from "@/components/PageBanner";
import { Footer } from "@/components/Footer";
import { LeadCaptureForm } from "@/components/form/LeadCaptureForm";
import { serviceImage } from "@/config/service-images";
import { FaqList } from "@/components/seo/FaqList";
import { OpenFormButton } from "@/components/OpenFormButton";
import { locations } from "@/config/locations";
import { getServicePage, servicePath } from "@/config/serviceContent";
import { breadcrumbLd, faqLd, webPageLd } from "@/lib/schema";
import { usePageMeta } from "@/lib/use-page-meta";
import NotFoundPage from "@/pages/NotFoundPage";

export default function ServicePage({ slug }: { slug: string }) {
  const page = getServicePage(slug);
  const path = servicePath(slug);
  const crumbs = useMemo(
    () => [{ name: "Home", path: "/" }, { name: "Services", path: "/services" }, { name: page?.name ?? "", path }],
    [page, path],
  );

  usePageMeta(
    page
      ? {
          title: `${page.title} | Texas Contractor Hub`.length > 60 ? page.title : `${page.title} | Texas Contractor Hub`,
          description: page.metaDescription,
          path,
          jsonLd: [webPageLd(page.h1, page.metaDescription, path), breadcrumbLd(crumbs), faqLd(page.faqs)],
        }
      : { title: "Page not found | Texas Contractor Hub", noindex: true },
  );

  if (!page) return <NotFoundPage />;
  const related = page.related.map(getServicePage).filter((p) => p !== undefined);
  const cities = locations.filter((l) => l.type === "city");

  return (
    <>
      <Header />
      <main>
        <PageBanner crumbs={crumbs} image={serviceImage(page.slug)} title={page.h1} text={page.intro}>
          <OpenFormButton issue={page.issue} className="px-7 py-3.5 uppercase">Request help</OpenFormButton>
        </PageBanner>

        <div className="mx-auto grid max-w-site items-start gap-10 bg-white px-4 py-12 sm:px-6 lg:grid-cols-[18rem_1fr]">
          <aside className="space-y-6 lg:sticky lg:top-20">
            <nav aria-label="On this page" className="border-t-4 border-navy bg-surface p-5">
              <p className="font-black text-navy uppercase">On this page</p>
              <ul className="mt-3 space-y-2 text-sm">
                {page.sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="text-slate-700 hover:text-primary">{s.heading}</a></li>)}
                <li><a href="#faq" className="text-slate-700 hover:text-primary">Frequently asked questions</a></li>
              </ul>
            </nav>
            <div className="bg-primary p-5 text-white">
              <p className="font-black uppercase">Need this done?</p>
              <p className="mt-1 text-sm">Tell us about the job at your address.</p>
              <OpenFormButton issue={page.issue} variant="secondary" className="mt-4 w-full !border-0">Get matched</OpenFormButton>
            </div>
          </aside>
          <article className="max-w-3xl space-y-10">
            {page.sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
                <h2 id={`${s.id}-h`} className="border-l-8 border-primary pl-4 text-2xl font-black text-navy">{s.heading}</h2>
                {s.paragraphs.map((p, i) => <p key={i} className="mt-3 text-lg leading-relaxed text-slate-700">{p}</p>)}
                {s.bullets && <ul className="mt-3 list-disc space-y-1.5 pl-6 text-lg text-slate-700">{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
              </section>
            ))}
            <aside className="border border-red-200 bg-emergency-soft p-5 text-sm text-slate-800">
              <strong className="text-navy">Safety first:</strong> if you smell gas, see fire or smoke, or a carbon monoxide alarm sounds, leave the building and contact your gas
              utility or local emergency services from a safe place. This page is general information, not a substitute for a professional diagnosis.
            </aside>
          </article>
        </div>

        <section id="faq" aria-labelledby="svc-faq" className="bg-surface py-12">
          <div className="mx-auto max-w-site px-4 sm:px-6">
            <h2 id="svc-faq" className="mb-6 text-2xl font-bold text-navy">Frequently Asked Questions</h2>
            <FaqList faqs={page.faqs} />
          </div>
        </section>

        <div className="bg-white py-14">
          <div className="mx-auto max-w-site px-4 sm:px-6">
            <LeadCaptureForm id="lead-form" source={`service-${page.slug}`} title={`Request Help: ${page.name}`} />
          </div>
        </div>

        <section className="bg-surface py-12" aria-labelledby="svc-more">
          <div className="mx-auto max-w-site px-4 sm:px-6">
            <h2 id="svc-more" className="text-xl font-bold text-navy">Related topics</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {related.map((r) => <li key={r!.slug}><Link to={servicePath(r!.slug)} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-navy hover:border-primary">{r!.name}</Link></li>)}
            </ul>
            <h2 className="mt-8 text-xl font-bold text-navy">Find a general contractor by city</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {cities.map((c) => <li key={c.slug}><Link to={c.path} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-navy hover:border-primary">General Contractor {c.name}</Link></li>)}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
