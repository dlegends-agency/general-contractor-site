import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { JobFinder } from "@/components/home/JobFinder";
import { TradeTicker } from "@/components/home/TradeTicker";
import { LocalContractors } from "@/components/home/LocalContractors";
import { TradeMosaic } from "@/components/home/TradeMosaic";
import { Process } from "@/components/home/Process";
import { Urgent } from "@/components/home/Urgent";
import { RequestBand } from "@/components/home/RequestBand";
import { ForContractors } from "@/components/home/ForContractors";
import { Cities } from "@/components/home/Cities";
import { Questions } from "@/components/home/Questions";
import { siteConfig } from "@/config/site";
import { faqs } from "@/config/faq";
import { faqLd, webPageLd } from "@/lib/schema";
import { usePageMeta } from "@/lib/use-page-meta";

export default function AboutPage() {
  usePageMeta({
    title: `About Us | ${siteConfig.brand.name}`,
    description: siteConfig.seo.description,
    path: "/about",
    jsonLd: [webPageLd(`About ${siteConfig.brand.name}`, siteConfig.seo.description, "/about"), faqLd(faqs)],
  });
  return (
    <>
      <Header />
      <main>
        <JobFinder />
        <TradeTicker />
        <LocalContractors />
        <TradeMosaic />
        <Process />
        <RequestBand />
        <Urgent />
        <ForContractors />
        <Cities />
        <Questions />
      </main>
      <Footer />
    </>
  );
}
