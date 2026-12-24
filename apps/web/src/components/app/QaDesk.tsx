"use client";
import { useCallback, useEffect, useState } from "react";
import { timeAgo } from "@/lib/date";
import type { Ruling, Ticket } from "../../../worker/desk";
import { Empty, Pill, Title, btn, card, cx, field, useToast } from "@/components/ui";

type Data = { tickets: Ticket[]; rulings: Ruling[] };
const SLOT = "sportcom-desk-key";

/** Where a person settles what the rules do not. A key guards it, not a sign-in: the desk key, or the admin key passed by the admin page. */
export function QaDesk({ adminKey }: { adminKey?: string }) {
  const [key, setKey] = useState(adminKey ?? "");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(async (k: string, body?: unknown) => {
    const r = await fetch("/api/chat/desk", { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${k}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    if (r?.status === 401) return "Mã trực không đúng.";
    if (!r || r.status === 503 || !r.headers.get("content-type")?.includes("json")) return "Hộp chờ chưa bật trên máy chủ. Cần đặt DESK_KEY, xem README.";
    if (!r.ok) return "Chưa lưu được, thử lại nhé.";
    return (await r.json()) as Data;
  }, []);
  const load = useCallback(async (k: string) => {
    const d = await call(k);
    if (typeof d === "string") {
      setErr(d);
      if (d.startsWith("Mã")) { sessionStorage.removeItem(SLOT); setData(null); }
      return;
    }
    if (!adminKey) sessionStorage.setItem(SLOT, k);
    setErr("");
    setKey(k);
    setData(d);
  }, [call, adminKey]);

  useEffect(() => {
    const k = adminKey ?? sessionStorage.getItem(SLOT);
    if (k) queueMicrotask(() => load(k));
  }, [load, adminKey]);
  const inside = !!data;
  useEffect(() => {
    if (!inside) return;
    const t = setInterval(() => !document.hidden && load(key), 20_000);
    return () => clearInterval(t);
  }, [inside, key, load]);

  const act = async (body: unknown) => {
    setBusy(true);
    const r = await call(key, body);
    if (typeof r === "string") setErr(r);
    else await load(key);
    setBusy(false);
    return typeof r !== "string";
  };

  if (!data && adminKey) return <p className={err ? "text-bad-ink" : "text-muted"} role="status">{err || "Đang mở…"}</p>;
  if (!data)
    return (
      <div className="max-w-[480px]">
        <Title sub="Những câu trợ lý không tự quyết sẽ nằm ở đây.">Câu hỏi chờ quyết</Title>
        <form onSubmit={(e) => { e.preventDefault(); load(key.trim()); }} className={cx(card, "space-y-3 p-5")}>
          <label htmlFor="dk" className="block text-[15px] font-medium">Mã trực</label>
          <input id="dk" type="password" autoComplete="current-password" value={key} onChange={(e) => setKey(e.target.value)} className={field} />
          {err && <p role="alert" className="text-bad-ink">{err}</p>}
          <button className={btn.primary} disabled={!key.trim()}>Mở hộp chờ</button>
        </form>
      </div>
    );

  const open = data.tickets.filter((t) => !t.closedAt);
  const done = data.tickets.filter((t) => t.closedAt).sort((a, b) => b.closedAt! - a.closedAt!).slice(0, 10);
  return (
    <div className="max-w-[820px]">
      <Title sub="Câu trả lời của bạn hiện ngay trong khung chat của người hỏi.">Câu hỏi chờ quyết</Title>
      {err && <p role="alert" className="mb-4 text-bad-ink">{err}</p>}
      {open.length === 0 ? <Empty title="Không còn câu nào chờ" text="Trang tự cập nhật khi có câu hỏi mới." /> : <ul className="space-y-4">{open.map((t) => <li key={t.id}><Card t={t} busy={busy} act={act} /></li>)}</ul>}

      <h2 className="mb-1 mt-10 text-xl font-semibold">Quyết định trợ lý đang áp dụng</h2>
      <p className="mb-3 text-muted">Khi khác với quy định chung, trợ lý theo các quyết định này.</p>
      {data.rulings.length === 0 ? <p className="text-muted">Chưa có. Tick “Lưu thành quy định” khi trả lời để thêm.</p> : (
        <ul className={cx(card, "divide-y divide-line")}>
          {data.rulings.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-4 p-4">
              <div><p className="font-medium">{r.q}</p><p className="whitespace-pre-line text-muted">{r.a}</p></div>
              <button disabled={busy} onClick={() => act({ op: "drop", id: r.id })} className={btn.quiet}>Bỏ</button>
            </li>
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <>
          <h2 className="mb-3 mt-10 text-xl font-semibold">Vừa trả lời</h2>
          <ul className={cx(card, "divide-y divide-line")}>{done.map((t) => <li key={t.id} className="p-4"><p className="font-medium">{t.q}</p><p className="whitespace-pre-line text-muted">{t.answer}</p></li>)}</ul>
        </>
      )}
    </div>
  );
}

function Card({ t, busy, act }: { t: Ticket; busy: boolean; act: (b: unknown) => Promise<boolean> }) {
  const [answer, setAnswer] = useState(t.draft ?? "");
  const [save, setSave] = useState(false);
  const [ruleQ, setRuleQ] = useState(t.q);
  const toast = useToast((s) => s.show);
  return (
    <form
      className={cx(card, "space-y-4 p-5")}
      onSubmit={async (e) => { e.preventDefault(); if (await act({ op: "decide", id: t.id, answer, ruleQ: save ? ruleQ : undefined })) toast("Đã gửi câu trả lời"); }}
    >
      <div>
        <div className="flex flex-wrap items-center gap-2"><Pill tone="warn">{t.reason}</Pill><span className="text-[14px] text-faint">{timeAgo(t.at)}</span></div>
        <p className="mt-2 text-[18px] font-semibold">{t.q}</p>
        {t.prev.length > 0 && <p className="mt-1 text-[14px] text-muted">Hỏi trước đó: {t.prev.join(" / ")}</p>}
      </div>
      <div>
        <label htmlFor={`a-${t.id}`} className="mb-1.5 block text-[15px] font-medium">Quyết định của bạn</label>
        <textarea id={`a-${t.id}`} rows={3} maxLength={1500} value={answer} onChange={(e) => setAnswer(e.target.value)} className={cx(field, "h-auto py-2.5")} />
        {t.draft && <p className="mt-1 text-[13px] text-muted">Trợ lý soạn sẵn, chưa gửi cho ai. Kiểm tra trước khi gửi.</p>}
      </div>
      <label className="flex items-center gap-2.5"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="size-5 accent-[#1e7a4a]" />Lưu thành quy định, lần sau trợ lý tự trả lời</label>
      {save && <div><label htmlFor={`r-${t.id}`} className="mb-1.5 block text-[15px] font-medium">Câu hỏi chung (bỏ tên và số điện thoại nếu có)</label><input id={`r-${t.id}`} value={ruleQ} maxLength={500} required onChange={(e) => setRuleQ(e.target.value)} className={field} /></div>}
      <button className={btn.primary} disabled={busy || !answer.trim()}>Gửi câu trả lời</button>
    </form>
  );
}
