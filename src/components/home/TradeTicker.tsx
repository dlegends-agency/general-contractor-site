import { Hammer } from "lucide-react";
import { JOB_TYPES } from "@/config/services";

const trades = JOB_TYPES.filter((j) => j !== "Other");

/** An endlessly scrolling strip of the kinds of work. The list is drawn twice so the loop has no gap. */
export function TradeTicker() {
  return (
    <div className="ticker overflow-hidden bg-navy py-4">
      <div className="ticker-track flex w-max">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 items-center">
            {trades.map((t) => (
              <li key={t} className="flex items-center gap-3 px-6 text-sm font-semibold whitespace-nowrap text-white">
                <Hammer className="size-4 text-accent" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
