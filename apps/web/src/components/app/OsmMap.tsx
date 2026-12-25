"use client";
import { useEffect, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import { distanceKm, sportById, type Venue } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { hasPrice, venueHref } from "@/lib/venue";
import { minPrice } from "@/lib/data";
import { cx } from "@/components/ui";
import { addStreets } from "./mapBase";

export type Spot = Pick<Venue, "name" | "address" | "lat" | "lng" | "byAddress">;

const target = (s: Spot) => encodeURIComponent(s.byAddress ? `${s.address}, Việt Nam` : `${s.lat},${s.lng}`);
/** Free Google Maps turn-by-turn navigation deep link (no paid API key required). */
export const directionsHref = (s: Spot) => `https://www.google.com/maps/dir/?api=1&destination=${target(s)}`;

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

/** Interactive OpenStreetMap GPS map displaying multiple venues, radius ring, and live user GPS. */
export function OsmVenuesMap({
  rows,
  activeSlug,
  onPick,
  center,
  radiusKm,
  userGps,
  className,
}: {
  rows: { v: Venue; km: number }[];
  activeSlug?: string;
  onPick?: (slug: string) => void;
  center: { lat: number; lng: number };
  radiusKm?: number;
  userGps?: { lat: number; lng: number } | null;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = await import("leaflet");
      if (dead || !hostRef.current || mapRef.current) return;
      const map = L.map(hostRef.current, { zoomControl: true, attributionControl: true, maxZoom: 19 }).setView([center.lat, center.lng], 13);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      void addStreets(map, () => mapRef.current === map);
    })();
    return () => {
      dead = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = await import("leaflet");
      if (dead || !mapRef.current || !layerRef.current) return;
      const map = mapRef.current;
      const group = layerRef.current;
      group.clearLayers();

      if (radiusKm && radiusKm > 0) {
        L.circle([center.lat, center.lng], {
          radius: radiusKm * 1000,
          color: "#1e7a4a",
          weight: 1.5,
          fillColor: "#1e7a4a",
          fillOpacity: 0.06,
          dashArray: "6 6",
        }).addTo(group);
      }

      if (userGps) {
        const gpsIcon = L.divIcon({
          className: "",
          html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.22)"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        });
        L.marker([userGps.lat, userGps.lng], { icon: gpsIcon }).bindTooltip("Bạn ở đây").addTo(group);
      }

      const bounds: [number, number][] = [];
      for (const { v, km } of rows) {
        const sp = sportById(v.sport);
        const active = v.slug === activeSlug;
        const size = active ? 22 : 16;
        const icon = L.divIcon({
          className: "",
          html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${active ? "#ff6a2b" : sp.ink};border:${active ? 3 : 2}px solid #fff;box-shadow:0 2px 8px rgba(15,47,35,0.4)"></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
        const price = minPrice(v);
        const priceHtml = hasPrice(v)
          ? `<div style="font-weight:600;margin-top:4px">Từ ${formatVND(price!)}/giờ</div>`
          : `<div style="font-weight:700;color:#10231a;margin-top:4px">${v.phone || v.zalo ? "Chưa có giá, hỏi thẳng sân" : "Chưa có giá và số điện thoại"}</div>`;
        const popup = `
          <div style="min-width:210px;font-family:inherit;line-height:1.4">
            <div style="font-size:12px;font-weight:600;color:${sp.ink}">${escapeHtml(sp.name)} · ${km.toFixed(1).replace(".", ",")} km</div>
            <div style="font-size:15px;font-weight:700;margin-top:2px">${escapeHtml(v.name)}</div>
            <div style="font-size:13px;color:#55655b;margin-top:2px">${escapeHtml(v.address)}</div>
            ${priceHtml}
            <div style="display:flex;gap:8px;margin-top:8px">
              <a href="${venueHref(v)}" style="flex:1;text-align:center;background:#10231a;color:#fff;padding:6px 10px;border-radius:8px;font-size:13px;font-weight:600;text-decoration:none">Xem sân</a>
              <a href="${directionsHref(v)}" target="_blank" rel="noreferrer" style="flex:1;text-align:center;background:#ff6a2b;color:#2a0d00;padding:6px 10px;border-radius:8px;font-size:13px;font-weight:600;text-decoration:none">Chỉ đường</a>
            </div>
          </div>`;
        const marker = L.marker([v.lat, v.lng], { icon }).bindPopup(popup, { maxWidth: 230 }).addTo(group);
        marker.on("click", () => onPick?.(v.slug));
        if (active) marker.openPopup();
        bounds.push([v.lat, v.lng]);
      }

      const activeRow = rows.find((r) => r.v.slug === activeSlug);
      if (activeRow) {
        map.panTo([activeRow.v.lat, activeRow.v.lng], { animate: true });
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14, animate: false });
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 15, { animate: false });
      } else {
        map.setView([center.lat, center.lng], 12, { animate: false });
      }
    })();
    return () => { dead = true; };
  }, [rows, activeSlug, center.lat, center.lng, radiusKm, userGps, onPick]);

  return (
    <div className={cx("relative overflow-hidden rounded-card border border-line bg-line", className)}>
      <div ref={hostRef} role="region" aria-label="Bản đồ các sân" className="size-full z-0" />
    </div>
  );
}

/** Interactive OpenStreetMap single-venue GPS map with live user GPS distance & Google Maps directions handoff. */
export function OsmSpotMap({ spot, className }: { spot: Spot; className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const [denied, setDenied] = useState(false);
  const [myGps, setMyGps] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = await import("leaflet");
      if (dead || !hostRef.current || mapRef.current) return;
      const map = L.map(hostRef.current, { zoomControl: true, attributionControl: true, maxZoom: 19 }).setView([spot.lat, spot.lng], 16);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      void addStreets(map, () => mapRef.current === map);
    })();
    return () => {
      dead = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = await import("leaflet");
      if (dead || !mapRef.current || !layerRef.current) return;
      const map = mapRef.current;
      const group = layerRef.current;
      group.clearLayers();

      const pin = L.divIcon({
        className: "",
        html: `<div style="width:22px;height:22px;border-radius:9999px;background:#ff6a2b;border:3px solid #fff;box-shadow:0 3px 10px rgba(15,47,35,0.45)"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      L.marker([spot.lat, spot.lng], { icon: pin }).addTo(group);

      if (myGps) {
        const mePin = L.divIcon({
          className: "",
          html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.22)"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        });
        L.marker([myGps.lat, myGps.lng], { icon: mePin }).bindTooltip("Bạn ở đây").addTo(group);
        L.polyline(
          [
            [myGps.lat, myGps.lng],
            [spot.lat, spot.lng],
          ],
          { color: "#1e7a4a", weight: 2.5, dashArray: "6 6" },
        ).addTo(group);
        map.fitBounds(
          [
            [myGps.lat, myGps.lng],
            [spot.lat, spot.lng],
          ],
          { padding: [48, 48], maxZoom: 16 },
        );
      } else {
        map.setView([spot.lat, spot.lng], 16, { animate: false });
      }
    })();
    return () => { dead = true; };
  }, [spot.lat, spot.lng, myGps]);

  const locate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => { setDenied(false); setMyGps({ lat: p.coords.latitude, lng: p.coords.longitude }); },
      () => setDenied(true),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const km = myGps ? distanceKm(myGps, spot) : null;

  return (
    <div className={cx("relative flex flex-col overflow-hidden rounded-card border border-line bg-surface sm:block sm:bg-line", className)}>
      <div ref={hostRef} role="region" aria-label="Bản đồ tới sân" className="min-h-[240px] flex-1 sm:size-full z-0" />
      <button type="button" onClick={locate} className="flex h-12 w-full items-center justify-center gap-1.5 border-t border-line bg-surface text-[15px] font-medium text-ink hover:bg-raised sm:absolute sm:right-3 sm:top-3 sm:z-[400] sm:h-10 sm:w-auto sm:rounded-full sm:border-0 sm:px-4 sm:shadow-[0_2px_10px_rgba(0,0,0,.2)]">
        <LocateFixed size={16} className="text-accent" />{denied ? "Máy chưa cho xem vị trí" : km === null ? "Cách tôi bao xa?" : `Cách bạn ${km.toFixed(1).replace(".", ",")} km`}
      </button>
    </div>
  );
}
