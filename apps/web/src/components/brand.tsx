"use client";
import { useEffect, useSyncExternalStore } from "react";
import { BRAND } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { Brand } from "@/lib/types";
import { Mark, cx } from "@/components/ui";

const NONE: Brand = {};
/** The name, logo and lines the admin set. The pages are built without them, so the first paint is the built-in look. */
export const useBrand = () => useSyncExternalStore(useStore.subscribe, () => useStore.getState().brand ?? NONE, () => NONE);

/** `dark`: it stands on a dark background. `fg` and `bg` colour the built-in mark only. */
export function Logo({ size, dark, fg, bg, brand, className }: { size: number; dark?: boolean; fg?: string; bg?: string; brand?: Brand; className?: string }) {
  const kept = useBrand();
  const b = brand ?? kept;
  const src = dark ? (b.logoDark ?? b.logo) : b.logo;
  if (!src) return <Mark size={size} fg={fg} bg={bg} />;
  return <img src={src} alt="" style={{ height: size, maxWidth: size * 4 }} className={cx("w-auto shrink-0 object-contain", className)} />;
}

export function BrandName() { return <>{useBrand().name ?? BRAND}</>; }
/** Puts the site's current name into a text that was written with the built-in one. */
export const named = (text: string, b: Brand) => (b.name ? text.replaceAll(BRAND, b.name) : text);
export function Named({ children }: { children: string }) { return <>{named(children, useBrand())}</>; }
export const Hero = ({ children }: { children: string }) => <>{useBrand().hero ?? children}</>;
export const Tagline = ({ children }: { children: string }) => <>{useBrand().tagline ?? children}</>;

/** The browser tab: name and icon. */
export function BrandTab() {
  const b = useBrand();
  useEffect(() => {
    if (!b.name) return;
    const fix = () => { if (document.title.includes(BRAND) && !document.title.includes(b.name!)) document.title = named(document.title, b); };
    fix();
    const o = new MutationObserver(fix);
    o.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => o.disconnect();
  }, [b]);
  useEffect(() => {
    if (!b.logo) return;
    const own = document.createElement("link");
    own.rel = "icon";
    own.href = b.logo;
    document.head.append(own);
    return () => own.remove();
  }, [b.logo]);
  return null;
}
