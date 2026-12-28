"use client";
import { CourtArt } from "./CourtArt";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, X } from "lucide-react";
import { PEOPLE, SPORTS, sportById, type SportId } from "@/lib/data";
import { useStore } from "@/lib/store";
import { useToast } from "@/lib/toast";

export { useToast };

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** The brand mark: a pitch with its half-way circle cut out of the top edge. */
export function Mark({ size = 28, fg = "#0f2f23", bg = "#ffffff" }: { size?: number; fg?: string; bg?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="9" width="28" height="20" fill={fg} />
      <circle cx="16" cy="9" r="6.5" fill={bg} />
    </svg>
  );
}

// Buttons: square-cornered on the site, 8px in the app; near-black primary.
export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap h-11 px-5 rounded-ctl bg-ink text-white font-medium transition hover:bg-night-2 disabled:opacity-40 disabled:pointer-events-none",
  accent:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap h-11 px-5 rounded-ctl bg-accent text-white font-medium transition hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none",
  ghost:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap h-11 px-4 rounded-ctl border border-control bg-surface text-ink font-medium transition hover:bg-raised disabled:opacity-40",
  quiet: "inline-flex items-center gap-1.5 h-9 px-2 rounded-ctl text-muted font-medium hover:text-ink hover:bg-raised transition",
  danger: "inline-flex items-center justify-center gap-2 whitespace-nowrap h-11 px-4 rounded-ctl border border-control bg-surface text-bad-ink font-medium hover:bg-bad-bg transition",
};
export const field =
  "w-full h-11 px-3 rounded-ctl border border-control bg-surface text-[16px] text-ink placeholder:text-faint focus:border-ink outline-none transition";
export const card = "bg-surface rounded-card border border-line";

/** A name for an id: you, someone the server sent along, or one of the made-up players on the intro pages. */
export function personOf(id: string, meName?: string) {
  const s = useStore.getState();
  if (id && id === s.me?.id) return { id, name: meName ?? s.me.name, hue: 160, avatar: s.me.avatar };
  const p: { id: string; name: string; hue: number; avatar?: string } = s.people.find((p) => p.id === id) ?? PEOPLE.find((p) => p.id === id) ?? { id, name: "Người chơi", hue: 200 };
  return p;
}

export function Avatar({ id, size = 32, ring }: { id: string; size?: number; ring?: boolean }) {
  useStore((s) => s.people); // names can arrive after the first paint
  useStore((s) => s.me?.avatar);
  const p = personOf(id);
  const initials = p.name.split(" ").slice(-2).map((w) => w[0]).join("");
  return (
    <span
      title={p.name}
      className={cx("inline-grid place-items-center overflow-hidden rounded-full font-medium shrink-0 select-none", ring && "ring-2 ring-surface")}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.38), background: `hsl(${p.hue} 70% 90%)`, color: `hsl(${p.hue} 60% 24%)` }}
    >
      {p.avatar ? <img src={p.avatar.replace("/api/img/c/", "/api/img/a/")} alt="" width={size} height={size} loading="lazy" className="size-full object-cover" /> : initials}
    </span>
  );
}

/** The sport, shown by its own little court. */
export function SportChip({ id, size = "sm" }: { id: SportId; size?: "sm" | "md" }) {
  return (
    <span className={cx("inline-flex shrink-0 items-center gap-2 whitespace-nowrap font-medium", size === "sm" ? "text-[14px]" : "text-[16px]")}>
      <CourtArt sport={id} className={size === "sm" ? "h-4 w-7" : "h-6 w-10"} />
      {sportById(id).name}
    </span>
  );
}

/** The mark under the chosen one of a row. It goes first inside the row and glides when the choice changes; until it has measured, the chosen one keeps its own mark. */
export function Slide({ on, className, children }: { on: string; className?: string; children?: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const row = ref.current?.parentElement;
    if (!row) return;
    const measure = () => {
      const el = row.querySelector<HTMLElement>(':scope > :is([aria-checked="true"], [aria-selected="true"], [aria-current])');
      row.toggleAttribute("data-slide", !!el?.offsetWidth);
      setBox(el?.offsetWidth ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null);
    };
    measure();
    const watch = new ResizeObserver(measure);
    for (const el of [row, ...row.children]) if (el !== ref.current) watch.observe(el);
    return () => watch.disconnect();
  }, [on]);
  return <span ref={ref} key={box ? "on" : "off"} aria-hidden="true" className={cx("slide", className)} style={box ? { translate: `${box.x}px ${box.y}px`, width: box.w, height: box.h } : { display: "none" }}>{children}</span>;
}

/** Pick a sport by its court. `all` adds a first choice for every sport. The boxes are equally wide and touch each other, so there is no gap to miss. */
export function SportPicker<T extends SportId | "all">({ value, onChange, all, done }: { value: T; onChange: (v: T) => void; all?: boolean; done?: (id: SportId) => boolean }) {
  const rows = [...(all ? [{ id: "all" as const, name: "Tất cả" }] : []), ...SPORTS];
  return (
    <div className="no-scrollbar relative isolate -mx-4 grid auto-cols-[minmax(max-content,1fr)] grid-flow-col overflow-x-auto overflow-y-hidden border-b border-line px-2 sm:mx-0 sm:px-0" role="radiogroup" aria-label="Môn">
      <Slide on={value} className="-z-10 rounded-t-inner border-b-[3px] border-ink bg-raised" />
      {rows.map((s) => {
        const on = value === s.id;
        return (
          <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => onChange(s.id as T)} className={cx("flex min-w-[104px] flex-col items-center gap-1.5 whitespace-nowrap rounded-t-inner border-b-[3px] px-2 pb-2.5 pt-3 text-[15px] transition-colors focus-visible:-outline-offset-2", on ? "border-ink bg-raised font-semibold" : "border-transparent text-muted hover:bg-raised hover:text-ink")}>
            {s.id === "all"
              ? <span aria-hidden="true" className="grid h-7 w-12 grid-cols-3 gap-px">{SPORTS.slice(0, 6).map((x) => <CourtArt key={x.id} sport={x.id} />)}</span>
              : <CourtArt sport={s.id} className="h-7 w-12" />}
            <span className="flex items-center gap-1">{s.name}{s.id !== "all" && done?.(s.id) && <Check size={15} strokeWidth={2.6} aria-label="Đã có hồ sơ" />}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Pill({ tone, children }: { tone: "ok" | "warn" | "bad" | "info" | "neutral"; children: React.ReactNode }) {
  const t = {
    ok: "bg-accent-pale text-[#0b4a2a]",
    warn: "bg-warn-bg text-warn-ink",
    bad: "bg-bad-bg text-bad-ink",
    info: "bg-[#dcecff] text-[#0a3a80]",
    neutral: "bg-raised text-muted border border-line",
  }[tone];
  return <span className={cx("inline-flex items-center h-6 px-2.5 rounded-full text-[13px] font-medium whitespace-nowrap", t)}>{children}</span>;
}

/** Screens wait for the first answer from the server, so nobody sees "not found" for something still on its way. */
export function useHydrated() {
  return useSyncExternalStore(useStore.subscribe, () => useStore.getState().ready, () => false);
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-inner bg-line/70", className)} />;
}
export function ScreenSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Đang tải">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-2/3" />
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="border-y border-line py-8">
      <p className="font-semibold text-[20px]">{title}</p>
      {text && <p className="text-muted mt-1 max-w-[52ch]">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Title({ children, sub, action }: { children: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="font-display text-[26px] font-extrabold leading-[1.1] sm:text-[34px]">{children}</h1>
        {sub && <p className="mt-1.5 max-w-[60ch] text-[15px] text-muted sm:text-[16px]">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cx(
        "m-0 mt-auto sm:m-auto w-full max-w-none sm:max-w-lg rounded-t-[10px] sm:rounded-card bg-surface p-0 text-ink shadow-[0_12px_40px_rgba(16,35,26,.18)] backdrop:bg-ink/40 open:animate-[sheet_.28s_var(--ease-out-quint)]",
        wide && "sm:max-w-2xl",
      )}
    >
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button onClick={onClose} className="grid place-items-center size-10 rounded-full hover:bg-raised" aria-label="Đóng">
          <X size={18} />
        </button>
      </div>
      <div className="px-5 pb-6 max-h-[78dvh] overflow-y-auto">{open && children}</div>
    </dialog>
  );
}

export function Toaster() {
  const msg = useToast((s) => s.msg);
  return (
    <div aria-live="polite" className="fixed z-50 left-1/2 -translate-x-1/2 bottom-24 lg:bottom-8 pointer-events-none">
      {msg && <div className="px-4 py-2.5 rounded-ctl bg-ink text-white text-[15px] shadow-[0_8px_24px_rgba(16,35,26,.25)] animate-[toast_.25s_var(--ease-out-quint)]">{msg}</div>}
    </div>
  );
}

export function Qr({ value, size = 220, label }: { value: string; size?: number; label: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: "#10231a", light: "#ffffff" } }).then(setSrc);
  }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt={label} className="block" /> : <Skeleton className="aspect-square" />;
}

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-muted hover:text-ink mb-3 text-[15px]">
      ← {children}
    </Link>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="relative isolate inline-flex p-1 rounded-card bg-raised border border-line">
      <Slide on={value} className="-z-10 rounded-ctl bg-surface shadow-[0_1px_3px_rgba(16,35,26,.12)]" />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx("min-h-9 px-3 py-1 rounded-ctl text-[14px] sm:text-[15px] leading-tight font-medium transition", value === o.value ? "bg-surface text-ink shadow-[0_1px_3px_rgba(16,35,26,.12)]" : "text-muted hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
