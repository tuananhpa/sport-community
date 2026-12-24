"use client";
import { useShallow } from "zustand/react/shallow";
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { relativeDay, timeAgo } from "@/lib/date";
import { minToHHMM } from "@/lib/pricing";
import { useMyId, useStore } from "@/lib/store";
import { RequireLogin, placeOf } from "@/components/app/common";
import { Avatar, Empty, Sheet, SportChip, Title, btn, card, cx, field, personOf } from "@/components/ui";
import { useRouter } from "next/navigation";

function Groups() {
  const router = useRouter();
  const ME = useMyId();
  const me = useStore((s) => s.me);
  const chats = useStore(useShallow((s) => s.chats.filter((c) => c.memberIds.includes(ME))));
  const messages = useStore((s) => s.messages);
  const matches = useStore((s) => s.matches);
  const lastRead = useStore((s) => s.lastRead);
  const act = useStore((s) => s.act);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!me) return null;

  const rows = chats
    .map((c) => {
      const ms = messages.filter((m) => m.chatId === c.id);
      const last = ms[ms.length - 1];
      const unread = ms.filter((m) => m.at > (lastRead[c.id] ?? 0) && m.userId !== ME && !m.system).length;
      return { c, last, unread, match: matches.find((m) => m.id === c.matchId) };
    })
    .sort((a, b) => (b.last?.at ?? 0) - (a.last?.at ?? 0));

  const preview = (r: (typeof rows)[number]) => {
    const l = r.last;
    if (!l) return "Chưa có tin nhắn";
    const who = l.system ? "" : `${l.userId === ME ? "Bạn" : personOf(l.userId).name.split(" ").pop()}: `;
    return who + (l.text ?? (l.pollId ? "đã tạo bình chọn" : "đã gửi một mục"));
  };

  return (
    <div className="max-w-[760px]">
      <Title action={<button className={btn.primary} onClick={() => setOpen(true)}><Plus size={18} />Tạo nhóm</button>}>Nhóm chat</Title>
      {rows.length === 0 ? (
        <Empty title="Chưa có nhóm nào" text="Tham gia kèo để vào nhóm chat hoặc tạo nhóm riêng với bạn bè." action={<Link href="/keo/" className={btn.primary}>Tìm kèo</Link>} />
      ) : (
        <ul className={cx(card, "divide-y divide-line overflow-hidden")}>
          {rows.map((r) => (
            <li key={r.c.id}>
              <Link href={`/nhom/xem/?id=${r.c.id}`} prefetch={false} className="flex items-center gap-3 p-4 hover:bg-raised">
                <div className="flex -space-x-3 shrink-0">{r.c.memberIds.filter((u) => u !== ME).slice(0, 2).map((u) => <Avatar key={u} id={u} size={38} ring />)}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className={cx("truncate", r.unread ? "font-semibold" : "font-medium")}>{r.match ? placeOf(r.match) : r.c.name}</p>
                    {r.match && <SportChip id={r.match.sport} />}
                  </div>
                  <p className="text-[14px] text-muted truncate">{r.match ? `${relativeDay(r.match.date)} ${minToHHMM(r.match.start)} · ` : ""}{preview(r)}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[13px] text-faint">{r.last ? timeAgo(r.last.at) : ""}</p>
                  {r.unread > 0 && <span className="inline-grid place-items-center min-w-[22px] h-[22px] px-1.5 mt-1 rounded-full bg-accent text-white text-[12px] num">{r.unread}</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Tạo nhóm cố định">
        <form onSubmit={async (e) => { e.preventDefault(); if (name.trim().length < 2) return; const r = await act("create-group", { name: name.trim() }); if (!r.ok) return; setOpen(false); router.push(`/nhom/xem/?id=${r.id}`); }} className="space-y-4">
          <div><label htmlFor="gn" className="block text-[15px] font-medium mb-1.5">Tên nhóm</label><input id="gn" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Pickleball sáng CN" className={field} autoFocus /></div>
          <button className={cx(btn.primary, "w-full")}>Tạo nhóm</button>
        </form>
      </Sheet>
    </div>
  );
}

export default function Page() {
  return <RequireLogin what="xem nhóm chat"><Groups /></RequireLogin>;
}
