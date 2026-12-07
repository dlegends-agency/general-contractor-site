import { Photo } from "@/components/Photo";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { Header } from "@/components/Header";
import { PageBanner } from "@/components/PageBanner";
import { Footer } from "@/components/Footer";
import { LeadCaptureForm } from "@/components/form/LeadCaptureForm";
import { CityListings } from "@/components/directory/CityListings";
import { serviceImage } from "@/config/service-images";
import { FaqList } from "@/components/seo/FaqList";
import { OpenFormButton } from "@/components/OpenFormButton";
import { buttonClass } from "@/components/ui/Button";
import type { FaqItem } from "@/config/faq";
import { getLocation, locationLabel, type ServiceLocation } from "@/config/locations";
import { servicePages, servicePath } from "@/config/serviceContent";
import { siteConfig } from "@/config/site";
import { breadcrumbLd, faqLd, webPageLd, type Crumb } from "@/lib/schema";
import { usePageMeta } from "@/lib/use-page-meta";
import NotFoundPage from "@/pages/NotFoundPage";

function locationFaqs(loc: ServiceLocation): FaqItem[] {
  const place = loc.type === "city" ? `${loc.name}, ${loc.state}` : loc.name;
  return [
    { question: `How do I find a general contractor in ${loc.name}?`, answer: `Submit a service request describing your job and your address, or browse the directory for businesses listed in ${place}. We help look for suitable independent contractors where available. Always verify licensing and insurance yourself.` },
    { question: `Do you guarantee a contractor will serve my ${loc.name} address?`, answer: `No. Contractor coverage in ${place} has not been confirmed, and availability varies. We can't promise a match, a response time or a booking.` },
    { question: `Can I request urgent repairs in ${loc.name}?`, answer: `Yes, you can mark your request as urgent. That doesn't guarantee that a contractor is available, and we can't promise response times. If there is a gas smell, fire or carbon monoxide alarm, leave the building and contact emergency services or your utility first.` },
    { question: `What should I know about building work in ${loc.name}?`, answer: loc.context },
  ];
}

export default function LocationPage({ slug }: { slug: string }) {
  const loc = getLocation(slug);
  const faqs = useMemo(() => (loc ? locationFaqs(loc) : []), [loc]);
  const crumbs: Crumb[] = useMemo(
    () => (loc ? [{ name: "Home", path: "/" }, ...(loc.type === "city" ? [{ name: loc.state, path: getLocation(loc.state.toLowerCase())?.path ?? "/" }] : []), { name: `General Contractor ${loc.name}`, path: loc.path }] : []),
    [loc],
  );

  const title = loc ? `General Contractor ${loc.name}${loc.type === "city" ? `, ${loc.state}` : ""} | Find Help` : "Not found";
  const description = loc
    ? `Looking for a general contractor in ${locationLabel(loc)}? Tell us about your job. We help you look for suitable local contractors.`
    : "";

  usePageMeta(
    loc
      ? { title, description, path: loc.path, jsonLd: [webPageLd(title, description, loc.path), breadcrumbLd(crumbs), faqLd(faqs)] }
      : { title: "Page not found | Texas Contractor Hub", noindex: true },
  );

  if (!loc) return <NotFoundPage />;

  const nearby = loc.nearby.map(getLocation).filter((l): l is ServiceLocation => Boolean(l));

  return (
    <>
      <Header />
      <main>
        <PageBanner crumbs={crumbs} image={loc.image} title={<>General Contractor in {locationLabel(loc)}</>}
          text={<>Have a project or repair in {loc.name}? Tell us what you need done and where. We&apos;ll help you look for a suitable independent contractor.</>}>
          <OpenFormButton className="px-7 py-3.5 uppercase">Find a Contractor in {loc.name}</OpenFormButton>
          <Link to="/directory" className={buttonClass("secondary", "px-7 py-3.5 uppercase !border-white/40 !bg-transparent !text-white hover:!bg-white/10")}>Browse the directory</Link>
        </PageBanner>

        <div className="bg-surface bg-blueprint py-14">
          <div className="mx-auto grid max-w-site items-start gap-10 px-4 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
            <LeadCaptureForm id="lead-form" source={loc.slug} title={`Request a Contractor in ${loc.name}`}
              description="Share a few details so we can understand the job and where it is." />
            <div className="border-t-8 border-primary bg-white p-6">
              <h2 className="text-xl font-black text-navy uppercase">Building in {loc.name}</h2>
              <p className="mt-3 text-slate-700">{loc.context}</p>
              <p className="mt-4 flex items-start gap-2 text-sm text-slate-600">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                Contractor coverage in {loc.name} hasn&apos;t been confirmed, and we can&apos;t guarantee availability, pricing or response times.
              </p>
            </div>
          </div>
        </div>

        <section aria-labelledby="loc-services" className="bg-white py-14">
          <div className="mx-auto max-w-site px-4 sm:px-6">
            <h2 id="loc-services" className="text-3xl font-black text-navy uppercase">Contractor Services in {loc.name}</h2>
            <ul className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {servicePages.map((p) => (
                <li key={p.slug} className="border-b border-slate-200">
                  <Link to={servicePath(p.slug)} className="group flex items-center gap-4 py-4">
                    <Photo src={serviceImage(p.slug)} alt="" width={800} height={500} loading="lazy" decoding="async" className="size-16 shrink-0 object-cover" />
                    <span className="font-bold text-navy group-hover:text-primary">{p.name} <span className="font-normal text-slate-600">in {loc.name}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="loc-listings" className="bg-surface py-14">
          <div className="mx-auto max-w-site px-4 sm:px-6">
            <h2 id="loc-listings" className="text-3xl font-bold tracking-tight text-navy">Contractors Listed in {loc.name}</h2>
            <p className="mt-2 mb-8 max-w-2xl text-slate-600">Listings are provided by the businesses. We don&apos;t verify licensing, insurance or availability.</p>
            <CityListings location={loc} />
          </div>
        </section>

        <section aria-labelledby="loc-faq" className="bg-surface py-14">
          <div className="mx-auto max-w-site px-4 sm:px-6">
            <h2 id="loc-faq" className="mb-6 text-3xl font-bold tracking-tight text-navy">General Contractor in {loc.name}: FAQ</h2>
            <FaqList faqs={faqs} />
          </div>
        </section>

        <section aria-labelledby="loc-nearby" className="bg-white py-12">
          <div className="mx-auto max-w-site px-4 sm:px-6">
            <h2 id="loc-nearby" className="text-xl font-bold text-navy">Other Areas</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {nearby.map((n) => (
                <li key={n.slug}><Link to={n.path} className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-navy hover:border-primary">General Contractor {n.name}</Link></li>
              ))}
            </ul>
            <p className="mt-6 text-xs text-slate-500">{siteConfig.brand.name} is a referral service. Contractors are independent businesses.</p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
