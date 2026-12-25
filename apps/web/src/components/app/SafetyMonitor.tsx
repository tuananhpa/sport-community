"use client";
import { useEffect, useRef } from "react";
import { distanceKm, venueBySlug } from "@/lib/data";
import { nowMinutes, todayISO } from "@/lib/date";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui";
import { placeOf } from "./common";

/**
 * Runs silently in the background while the user is in an active match and has a trusted contact saved.
 * Watches GPS for anomalies (sudden coordinate jump, leaving the venue area unexpectedly, or prolonged signal loss)
 * and automatically dispatches an alert to the trusted person's phone number.
 */
export function SafetyMonitor() {
  const me = useStore((s) => s.me);
  const trusted = useStore((s) => s.trusted);
  const safetyWatch = useStore((s) => s.safetyWatch);
  const matches = useStore((s) => s.matches);
  const venues = useStore((s) => s.venues);
  const toast = useToast((s) => s.show);

  const lastFix = useRef<{ lat: number; lng: number; at: number } | null>(null);
  const arrived = useRef(false);
  const lastAlertAt = useRef<Record<string, number>>({});

  const today = todayISO();
  const nowMin = nowMinutes();
  const active = me
    ? matches.find(
        (m) =>
          !m.cancelled &&
          m.date === today &&
          nowMin >= m.start - 30 &&
          nowMin <= m.start + m.duration + 30 &&
          m.members.some((x) => x.userId === me.id && x.status === "going"),
      )
    : undefined;

  useEffect(() => {
    if (!me || !trusted || !safetyWatch || !active) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    const v = active.venueSlug ? venueBySlug(active.venueSlug, venues) : undefined;
    const venueName = placeOf(active, venues);
    lastFix.current = null;
    arrived.current = false;

    const fireAlert = async (reason: string, lat?: number, lng?: number) => {
      const prev = lastAlertAt.current[active.id] ?? 0;
      if (Date.now() - prev < 15 * 60_000) return;
      lastAlertAt.current[active.id] = Date.now();
      const { act, addSafetyLog } = useStore.getState();
      const r = await act(
        "safety-alert",
        {
          matchId: active.id,
          trustedName: trusted.name,
          trustedPhone: trusted.phone,
          venueName,
          reason,
          lat: lat ?? 0,
          lng: lng ?? 0,
        },
        true,
      );
      addSafetyLog({
        at: Date.now(),
        matchId: active.id,
        reason,
        lat,
        lng,
        smsSent: r.ok ? r.smsSent : false,
        text: r.ok ? r.alertText : undefined,
      });
      toast(r.ok && r.smsSent ? `Đã nhắn cho ${trusted.name}` : `Chưa nhắn được cho ${trusted.name}, bạn hãy tự gọi`);
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const now = Date.now();
        const prev = lastFix.current;

        if (v && !v.byAddress) {
          const dVenue = distanceKm({ lat, lng }, { lat: v.lat, lng: v.lng });
          if (dVenue <= 1.2) arrived.current = true;
          else if (arrived.current && dVenue > 2.5) {
            void fireAlert(`Di chuyển bất thường cách ${venueName} ${dVenue.toFixed(1)} km`, lat, lng);
          }
        }

        if (prev) {
          const dtSec = Math.max(1, (now - prev.at) / 1000);
          const dMove = distanceKm(prev, { lat, lng });
          // Sudden jump > 1.5 km in under 30 seconds
          if (dtSec <= 30 && dMove > 1.5) {
            void fireAlert(`Định vị GPS dịch chuyển đột ngột ${dMove.toFixed(1)} km`, lat, lng);
          }
        }

        lastFix.current = { lat, lng, at: now };
      },
      () => {
        // Ignore transient permission/signal errors; handled by timeout check if already locked.
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );

    const checkSilence = setInterval(() => {
      const prev = lastFix.current;
      if (prev && Date.now() - prev.at > 10 * 60_000) {
        void fireAlert("Mất tín hiệu GPS kéo dài trên 10 phút trong giờ chơi", prev.lat, prev.lng);
      }
    }, 60_000);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      clearInterval(checkSilence);
    };
  }, [me, trusted, safetyWatch, active, venues, toast]);

  return null;
}
