import { useEffect } from "react";
import { X } from "lucide-react";
import { LeadCaptureForm } from "@/components/form/LeadCaptureForm";

/** Pop-up that holds the request form. Closes with the X, the Escape key or a click outside it. */
export function ConnectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto bg-navy/70 p-4 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="connect-title" className="relative my-6 w-full max-w-3xl">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute -top-3 -right-3 z-10 rounded-full bg-white p-2 text-navy shadow-lg hover:bg-slate-100">
          <X className="size-5" aria-hidden />
        </button>
        <h2 id="connect-title" className="sr-only">Let us connect you with a contractor</h2>
        <LeadCaptureForm showHeader={false} labelledBy="connect-title" source="map-home" id="connect-form" />
      </div>
    </div>
  );
}
