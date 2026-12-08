import { Link } from "react-router-dom";
import { ListingCard } from "@/components/directory/ListingCard";
import { buttonClass } from "@/components/ui/Button";
import { usePublishedListings } from "@/lib/directory";

/** Four columns by two rows. */
const LIMIT = 8;

/** A few published directory businesses (paid listings first) and the way to the full directory. Hidden while there are none. */
export function LocalContractors() {
  // A few spare rows, so that a lapsed paid listing can drop down the order and still leave a full grid.
  const { data } = usePublishedListings(LIMIT * 3);
  if (data.length === 0) return null;
  return (
    <section aria-labelledby="local-contractors-title" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-site px-4 sm:px-6">
        <h2 id="local-contractors-title" className="text-3xl font-bold text-navy sm:text-4xl">Local contractors</h2>
        <p className="mt-2 text-slate-600">Businesses listed in our directory.</p>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {data.slice(0, LIMIT).map((l) => <ListingCard key={l.id} listing={l} placement="home" />)}
        </ul>
        <p className="mt-8 text-center">
          <Link to="/directory" className={buttonClass("primary")}>View all contractors</Link>
        </p>
      </div>
    </section>
  );
}
