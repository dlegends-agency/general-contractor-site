import type { JobType } from "@/config/services";

export const LEAD_FORM_ID = "lead-form";
const PRESELECT_EVENT = "tch:preselect-job";

/** Scrolls to the lead form and (optionally) preselects an issue. Safe to call from any client component. */
export function openLeadForm(issue?: JobType) {
  if (issue) {
    window.dispatchEvent(new CustomEvent<JobType>(PRESELECT_EVENT, { detail: issue }));
  }
  const el = document.getElementById(LEAD_FORM_ID);
  if (!el) {
    // Not on the homepage: a full navigation to it is intended.
    window.location.assign(`/#${LEAD_FORM_ID}`);
    return;
  }
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function onPreselectIssue(handler: (issue: JobType) => void) {
  const listener = (e: Event) => handler((e as CustomEvent<JobType>).detail);
  window.addEventListener(PRESELECT_EVENT, listener);
  return () => window.removeEventListener(PRESELECT_EVENT, listener);
}
