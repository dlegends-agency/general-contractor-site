import { useEffect, useRef } from "react";
import L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { cityCoords } from "@/config/city-coords";
import type { Listing } from "@/lib/types";

/** A listing's pin position: its city's centre, nudged by a fixed amount so businesses in one city don't sit on one point. */
export function pinPosition(l: Listing): [number, number] | null {
  const base = cityCoords[`${l.city.trim()}, ${l.state.trim()}`];
  if (!base) return null;
  let h = 0;
  for (const c of l.id) h = (h * 31 + c.charCodeAt(0)) | 0;
  const a = (h % 360) * (Math.PI / 180);
  const r = 0.004 + ((Math.abs(h) >> 3) % 100) / 100 * 0.03;
  return [base[0] + Math.sin(a) * r, base[1] + Math.cos(a) * r * 1.2];
}

const pinIcon = L.divIcon({
  className: "",
  html: `<svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 0C6.7 0 0 6.7 0 15c0 11 15 25 15 25s15-14 15-25C30 6.7 23.3 0 15 0z" fill="#1d6fdc" stroke="#fff" stroke-width="2"/><circle cx="15" cy="15" r="6" fill="#fff"/></svg>`,
  iconSize: [30, 40],
  iconAnchor: [15, 40],
  popupAnchor: [0, -36],
});

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** OpenStreetMap map with one clustered pin for each listing. Free to use: it needs no Google key. */
export default function ListingMap({ listings }: { listings: Listing[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const cluster = useRef<MarkerClusterGroup | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { scrollWheelZoom: false, zoomControl: false }).setView([31.2, -99.3], 6);
    L.control.zoom({ position: "topright" }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    const group = new MarkerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 });
    m.addLayer(group as unknown as L.Layer); // the cluster plugin's own types target a newer Leaflet
    map.current = m;
    cluster.current = group;
    return () => {
      m.remove();
      map.current = null;
      cluster.current = null;
    };
  }, []);

  useEffect(() => {
    const group = cluster.current;
    const m = map.current;
    if (!group || !m) return;
    group.clearLayers();
    const markers: L.Marker[] = [];
    for (const l of listings) {
      const pos = pinPosition(l);
      if (!pos) continue;
      const marker = L.marker(pos, { icon: pinIcon, title: l.business_name });
      marker.bindPopup(
        `<strong>${esc(l.business_name)}</strong><br>${esc(l.city)}, ${esc(l.state)}` +
          (l.phone ? `<br>${esc(l.phone)}` : "") +
          `<br><a href="/directory/${encodeURIComponent(l.slug)}">View details</a>`,
      );
      markers.push(marker);
    }
    group.addLayers(markers);
    if (markers.length > 0) m.fitBounds(group.getBounds().pad(0.15), { maxZoom: 11, animate: false });
  }, [listings]);

  return <div ref={el} className="size-full" role="region" aria-label="Map of contractors" />;
}
