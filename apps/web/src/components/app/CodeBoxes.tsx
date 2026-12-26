import { cx } from "@/components/ui";

/** Six drawn boxes over one real input, so paste, autofill and screen readers behave. */
export function CodeBoxes({ id, value, onChange, bad, locked, note }: { id: string; value: string; onChange: (v: string) => void; bad?: boolean; locked?: boolean; note?: string }) {
  return (
    <div className="relative">
      <input id={id} autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={value} disabled={locked} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} className="peer absolute inset-0 z-10 h-full w-full cursor-text opacity-0" aria-describedby={note} aria-invalid={!!bad} />
      <div aria-hidden="true" className="grid grid-cols-6 gap-2 rounded-ctl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={cx("num grid h-14 place-items-center rounded-ctl border-2 font-display text-[24px] font-extrabold transition-colors", bad ? "border-bad-ink/50" : i === value.length ? "border-ink" : value[i] ? "border-control" : "border-line", locked && "opacity-50")}>{value[i]}</span>
        ))}
      </div>
    </div>
  );
}
