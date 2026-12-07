import { Link } from "react-router-dom";
import { Photo } from "@/components/Photo";
import { locations } from "@/config/locations";
import { reveal } from "@/lib/reveal";

export function Cities() {
  return (
    <section id="service-areas" aria-labelledby="areas-title" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-site px-4 sm:px-6">
        <h2 id="areas-title" className="text-3xl font-bold text-navy sm:text-4xl">Pick your city</h2>
        <p className="mt-2 text-slate-600">These are example locations. Contractor coverage has not been confirmed for any area, and availability varies.</p>
        <ul className="mt-8 flex flex-col gap-2 lg:h-96 lg:flex-row">
          {locations.map((l, i) => (
            <li key={l.slug} className="h-28 transition-[flex-grow] duration-500 lg:h-auto lg:flex-1 lg:hover:grow-[2.5] lg:focus-within:grow-[2.5]">
              <Link to={l.path} {...reveal(i, "zoom")} className="group relative block size-full overflow-hidden bg-navy">
                <Photo src={l.image} alt="" width={800} height={600} loading="lazy" decoding="async" className="size-full object-cover opacity-60 transition-opacity group-hover:opacity-90" />
                <span className="absolute bottom-0 left-0 bg-navy px-4 py-2 text-lg font-bold text-white">{l.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
