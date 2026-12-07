// Google Tag Manager. Loaded from the site's own code (the Content-Security-Policy blocks inline scripts), only on the live domain
// and never on the signed-in areas, whose pages show customer details. Add Google Analytics inside the container.
const CONTAINER = ""; // Add this site's own container ID to switch Tag Manager on.
const PRIVATE = /^\/(admin|contractor|account|unsubscribe)(\/|$)/;

export function loadTagManager() {
  if (!CONTAINER || location.hostname !== "texascontractorhub.com" || PRIVATE.test(location.pathname)) return;
  const w = window as typeof window & { dataLayer?: unknown[] };
  (w.dataLayer ??= []).push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${CONTAINER}`;
  document.head.appendChild(script);
}
