import type { JobType } from "@/config/services";

export const LEAD_FORM_ID = "lead-form";
const PRESELECT_EVENT = "tch:preselect-job";
const OPEN_EVENT = "tch:open-lead-dialog";

/**
 * Shows the lead form and (optionally) preselects an issue. Safe to call from any client component. A page with the form on it
 * scrolls to it; a page with a pop-up for it (the homepage) opens that; any other page goes to the homepage, which opens the pop-up.
 */
export function openLeadForm(issue?: JobType) {
  const el = document.getElementById(LEAD_FORM_ID);
  if (el) {
    if (issue) window.dispatchEvent(new CustomEvent<JobType>(PRESELECT_EVENT, { detail: issue }));
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  const open = new CustomEvent<JobType | undefined>(OPEN_EVENT, { detail: issue, cancelable: true });
  // A pop-up that handles the event cancels it.
  if (window.dispatchEvent(open)) window.location.assign(`/#${LEAD_FORM_ID}`);
}

/** Lets a pop-up claim requests to open the lead form. Return the cleanup function. */
export function onOpenLeadDialog(handler: (issue?: JobType) => void) {
  const listener = (e: Event) => {
    e.preventDefault();
    handler((e as CustomEvent<JobType | undefined>).detail);
  };
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

/** Sends an issue to a form that is already showing. */
export function preselectIssue(issue: JobType) {
  window.dispatchEvent(new CustomEvent<JobType>(PRESELECT_EVENT, { detail: issue }));
}

export function onPreselectIssue(handler: (issue: JobType) => void) {
  const listener = (e: Event) => handler((e as CustomEvent<JobType>).detail);
  window.addEventListener(PRESELECT_EVENT, listener);
  return () => window.removeEventListener(PRESELECT_EVENT, listener);
}
