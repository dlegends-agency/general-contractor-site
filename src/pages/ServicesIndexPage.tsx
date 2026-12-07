import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { PageBanner } from "@/components/PageBanner";
import { Footer } from "@/components/Footer";
import { Photo } from "@/components/Photo";
import { serviceImage } from "@/config/service-images";
import { servicePages, servicePath } from "@/config/serviceContent";
import { breadcrumbLd, webPageLd } from "@/lib/schema";
import { usePageMeta } from "@/lib/use-page-meta";

const crumbs = [{ name: "Home", path: "/" }, { name: "Services", path: "/services" }];
const title = "Contractor Services and Project Guides | Texas Contractor Hub";
const description = "Guides to common building, remodeling and repair jobs: kitchens, roofing, plumbing, electrical, heating and cooling and more.";

export default function ServicesIndexPage() {
  usePageMeta({ title, description, path: "/services", jsonLd: [webPageLd(title, description, "/services"), breadcrumbLd(crumbs)] });
  return (
    <>
      <Header />
      <main className="bg-white">
        <PageBanner crumbs={crumbs} image="/images/hero.jpg" title="Services and Project Guides" text="Learn about common building and repair jobs, then request help for your address." />
        <ul className="mx-auto grid max-w-site gap-x-8 px-4 py-12 sm:px-6 lg:grid-cols-2">
          {servicePages.map((s) => (
            <li key={s.slug} className="border-b border-slate-200">
              <Link to={servicePath(s.slug)} className="group flex gap-5 py-6">
                <Photo src={serviceImage(s.slug)} alt="" width={800} height={500} loading="lazy" decoding="async" className="size-24 shrink-0 object-cover sm:h-32 sm:w-44" />
                <span>
                  <h2 className="text-lg font-black text-navy uppercase group-hover:text-primary">{s.name}</h2>
                  <span className="mt-1 line-clamp-2 block text-sm text-slate-600">{s.metaDescription}</span>
                  <span className="mt-2 block text-sm font-bold text-primary">Read the guide →</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
