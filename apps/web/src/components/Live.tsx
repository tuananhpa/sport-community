"use client";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { BrandTab } from "@/components/brand";

/** Keeps the browser's copy fresh while the page is being looked at. `ms`: how often to ask; 0 asks once. */
export function Live({ ms = 15_000, look }: { ms?: number; look?: string | null }) {
  const sync = useStore((s) => s.sync);
  useEffect(() => {
    sync(look ?? undefined);
    if (!ms) return;
    const go = () => { if (!document.hidden) sync(); };
    const t = setInterval(go, ms);
    document.addEventListener("visibilitychange", go);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", go); };
  }, [sync, ms, look]);
  return <BrandTab />;
}
