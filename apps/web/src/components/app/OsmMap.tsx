"use client";
import { useEffect, useRef, useState } from "react";
import { CornerUpRight, ExternalLink, LocateFixed } from "lucide-react";
import { distanceKm, sportById, type Venue } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { hasPrice, venueHref } from "@/lib/venue";
import { minPrice } from "@/lib/data";
import { cx } from "@/components/ui";

export type Spot = Pick<Venue, "name" | "address" | "lat" | "lng" | "byAddress">;

const target = (s: Spot) => encodeURIComponent(s.byAddress ? `${s.address}, Việt Nam` : `${s.lat},${s.lng}`);
/** Free Google Maps turn-by-turn navigation deep link (no paid API key required). */
export const directionsHref = (s: Spot) => `https://www.google.com/maps/dir/?api=1&destination=${target(s)}`;
export const osmHref = (s: Spot) => `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=16/${s.lat}/${s.lng}`;

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

/** Interactive OpenStreetMap GPS map displaying multiple venues, radius ring, and live user GPS. */
export function OsmVenuesMap({
  rows,
  activeSlug,
  onPick,
  center,
  radiusKm,
  userGps,
  onLocate,
  className,
}: {
  rows: { v: Venue; km: number }[];
  activeSlug?: string;
  onPick?: (slug: string) => void;
  center: { lat: number; lng: number };
  radiusKm?: number;
  userGps?: { lat: number; lng: number } | null;
  onLocate?: () => void;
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
      const map = L.map(hostRef.current, { zoomControl: true, attributionControl: true }).setView([center.lat, center.lng], 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap",
      }).addTo(map);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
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
        L.marker([userGps.lat, userGps.lng], { icon: gpsIcon }).bindTooltip("Vị trí GPS của bạn").addTo(group);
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
          : `<div style="font-weight:700;color:#10231a;margin-top:4px">${v.phone || v.zalo ? "Chưa có giá — hỏi chủ sân" : "Chưa có giá và số liên hệ"}</div>`;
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
        const marker = L.marker([v.lat, v.lng], { icon }).bindPopup(popup).addTo(group);
        marker.on("click", () => onPick?.(v.slug));
        if (active) marker.openPopup();
        bounds.push([v.lat, v.lng]);
      }

      const activeRow = rows.find((r) => r.v.slug === activeSlug);
      if (activeRow) {
        map.panTo([activeRow.v.lat, activeRow.v.lng], { animate: true });
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 15);
      } else {
        map.setView([center.lat, center.lng], 12);
      }
    })();
    return () => { dead = true; };
  }, [rows, activeSlug, center.lat, center.lng, radiusKm, userGps, onPick]);

  return (
    <div className={cx("relative overflow-hidden rounded-card border border-line bg-line", className)}>
      <div ref={hostRef} className="size-full z-0" />
      {onLocate && (
        <button
          type="button"
          onClick={onLocate}
          className="absolute right-3 top-3 z-[400] inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-3.5 text-[14px] font-semibold text-ink shadow-[0_2px_10px_rgba(0,0,0,.2)] hover:bg-raised"
        >
          <LocateFixed size={16} className="text-accent" />
          GPS của tôi
        </button>
      )}
    </div>
  );
}

/** Interactive OpenStreetMap single-venue GPS map with live user GPS distance & Google Maps directions handoff. */
export function OsmSpotMap({ spot, className }: { spot: Spot; className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const [myGps, setMyGps] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = await import("leaflet");
      if (dead || !hostRef.current || mapRef.current) return;
      const map = L.map(hostRef.current, { zoomControl: true, attributionControl: true }).setView([spot.lat, spot.lng], 16);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap",
      }).addTo(map);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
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
        L.marker([myGps.lat, myGps.lng], { icon: mePin }).bindTooltip("Vị trí GPS của bạn").addTo(group);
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
        map.setView([spot.lat, spot.lng], 16);
      }
    })();
    return () => { dead = true; };
  }, [spot.lat, spot.lng, myGps]);

  const locate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => setMyGps({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {},
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const km = myGps ? distanceKm(myGps, spot) : null;

  return (
    <div className={cx("relative flex flex-col overflow-hidden rounded-card border border-line bg-surface sm:block sm:bg-line", className)}>
      <div ref={hostRef} className="min-h-[240px] flex-1 sm:size-full z-0" />
      <div className="border-t border-line bg-surface p-3.5 sm:absolute sm:left-2.5 sm:top-2.5 sm:z-[400] sm:w-[320px] sm:rounded-inner sm:border-0 sm:bg-white/95 sm:p-3 sm:shadow-[0_4px_16px_rgba(0,0,0,.18)] sm:backdrop-blur-sm">
        <p className="truncate text-[15px] font-semibold">{spot.name}</p>
        <p className="truncate text-[13px] text-muted">{spot.address}</p>
        <p className="num mt-0.5 text-[12px] text-faint">
          GPS: {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
          {km !== null && <span className="font-semibold text-accent"> · Cách bạn {km.toFixed(1).replace(".", ",")} km</span>}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <a href={directionsHref(spot)} target="_blank" rel="noreferrer" className="inline-flex h-10 sm:h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#0b57d0] px-3.5 text-[13px] font-semibold text-white hover:bg-[#0842a0]">
            <CornerUpRight size={15} />Chỉ đường (Google Maps)
          </a>
          <button type="button" onClick={locate} className="inline-flex h-10 sm:h-9 items-center gap-1 rounded-full bg-raised px-3 text-[13px] font-medium text-ink hover:bg-line">
            <LocateFixed size={14} className="text-accent" />GPS
          </button>
          <a href={osmHref(spot)} target="_blank" rel="noreferrer" aria-label="Mở trên OpenStreetMap" className="grid size-10 sm:size-9 place-items-center rounded-full bg-raised text-ink hover:bg-line">
            <ExternalLink size={15} />
          </a>
        </div>
      </div>
    </div>
  );
}
