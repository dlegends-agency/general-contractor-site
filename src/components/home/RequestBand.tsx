import { LeadCaptureForm } from "@/components/form/LeadCaptureForm";
import { reveal } from "@/lib/reveal";

export function RequestBand() {
  return (
    <div className="bg-surface bg-blueprint py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div {...reveal()} className="mb-8 text-center">
          <h2 id="lead-heading" className="text-3xl font-bold text-navy sm:text-4xl">Start your request</h2>
          <p className="mt-3 text-slate-600">Five short steps. Free to send, and no obligation to hire.</p>
        </div>
        <LeadCaptureForm showHeader={false} labelledBy="lead-heading" />
      </div>
    </div>
  );
}
