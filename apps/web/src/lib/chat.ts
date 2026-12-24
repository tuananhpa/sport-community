"use client";
/** Browser side of the assistant. Talks to worker/index.ts; in the dev server or without keys it only offers rules to pick from. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { suggest, type Source } from "./policy";
import { published, useStore } from "./store";

export type Line = {
  id: string;
  who: "me" | "bot" | "human";
  text: string;
  sources?: Pick<Source, "id" | "label" | "href">[];
  /** Matches to pick from, when nothing could be answered outright. */
  offer?: { q: string; ids: string[]; canSend: boolean };
  /** Waiting for a person; cleared once they answer. */
  ticket?: string;
};
export type Status = { ai: boolean; human: boolean };

let status: Promise<Status> | null = null;
export const chatStatus = () =>
  (status ??= fetch("/api/chat/status")
    .then((r) => (r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : { ai: false, human: false }))
    .catch(() => ({ ai: false, human: false })));

type State = {
  open: boolean;
  busy: boolean;
  unread: boolean;
  lines: Line[];
  setOpen: (o: boolean) => void;
  say: (l: Omit<Line, "id">) => void;
  /** `send`: skip the offer and pass the question straight on. */
  ask: (q: string, at?: string, send?: boolean) => Promise<void>;
  poll: () => Promise<void>;
  clear: () => void;
};

export const useChat = create<State>()(
  persist(
    (set, get) => {
      const say = (l: Omit<Line, "id">): void => {
        set((s) => ({ lines: [...s.lines, { ...l, id: crypto.randomUUID() }].slice(-60) }));
      };
      return {
        open: false,
        busy: false,
        unread: false,
        lines: [],
        setOpen: (open) => set(open ? { open, unread: false } : { open }),
        say,
        clear: () => set((s) => ({ lines: s.lines.filter((l) => l.ticket) })),
        ask: async (q, at, send) => {
          if (get().busy) return;
          const prev = get().lines.filter((l) => l.who === "me" && l.text !== q).slice(-4).map((l) => l.text);
          if (!send) say({ who: "me", text: q });
          set({ busy: true });
          try {
            const st = await chatStatus();
            if (!st.ai && !send) {
              const ids = suggest(q, published(useStore.getState().venues)).map((s) => s.id);
              return say({ who: "bot", text: ids.length ? "Có phải bạn muốn hỏi mục này?" : st.human ? "Mình chưa thấy quy định nào khớp." : "Mình chưa thấy quy định nào khớp. Bạn thử hỏi ngắn hơn, hoặc nhắn admin ở trang Liên hệ.", offer: { q, ids, canSend: st.human } });
            }
            const r = await fetch("/api/chat/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q, prev, at }) });
            const j = (await r.json()) as { status?: string; reply?: string; sources?: Line["sources"]; ticket?: string; error?: string };
            if (j.status === "answered") say({ who: "bot", text: j.reply!, sources: j.sources });
            else if (j.status === "off_topic") say({ who: "bot", text: "Mình chỉ trả lời về sân và quy định trên trang này." });
            else if (j.status === "waiting" && j.ticket) say({ who: "bot", text: "Việc này chưa có quy định rõ nên mình không tự quyết. Mình đã chuyển cho người phụ trách, câu trả lời sẽ hiện ngay ở đây.", ticket: j.ticket });
            else if (j.status === "waiting") say({ who: "bot", text: "Việc này chưa có quy định rõ nên mình không tự quyết. Bạn nhắn admin ở trang Liên hệ nhé." });
            else if (j.error === "too_many") say({ who: "bot", text: "Bạn hỏi hơi nhanh, chờ một chút rồi gửi lại nhé." });
            else say({ who: "bot", text: "Chưa gửi được câu hỏi. Bạn thử lại sau ít phút." });
          } catch {
            say({ who: "bot", text: "Mất mạng, chưa gửi được câu hỏi. Bạn thử lại nhé." });
          } finally {
            set({ busy: false });
          }
        },
        poll: async () => {
          for (const l of get().lines.filter((x) => x.ticket)) {
            const r = await fetch(`/api/chat/ticket?id=${l.ticket}`).catch(() => null);
            if (!r || (!r.ok && r.status !== 404) || !r.headers.get("content-type")?.includes("json")) continue;
            const { answer } = (await r.json()) as { answer?: string | null };
            if (r.ok && !answer) continue;
            if (!get().lines.some((x) => x.id === l.id && x.ticket)) continue; // another poll got here first
            set((s) => ({ lines: s.lines.map((x) => (x.id === l.id ? { ...x, ticket: undefined } : x)), unread: !s.open }));
            say(answer ? { who: "human", text: answer } : { who: "bot", text: "Câu hỏi này không còn trong hộp chờ. Bạn gửi lại giúp mình nhé." });
          }
        },
      };
    },
    { name: "sportcom-chat-v1", partialize: (s) => ({ lines: s.lines, unread: s.unread }) },
  ),
);
