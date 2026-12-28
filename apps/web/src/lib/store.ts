"use client";
/**
 * The browser's copy of the server state. worker/site.ts owns the truth: every action goes there and brings the new state back.
 * Kept in this browser only: which chats were read, trusted contact + GPS safety watch settings, guest support thread, and bill splits.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { BRAND, VENUES, venueBySlug, type Venue } from "./data";
import { useToast } from "./toast";
import type { Booking, BookingStatus, Snapshot, SupportMessage } from "./types";

export type { Booking, BookingStatus, Chat, Contact, Invite, Match, Me, Message, Notice, Poll, Role, SupportMessage } from "./types";
export type Expense = { id: string; chatId: string; payerId: string; total: number; note: string; at: number; lastRemind?: number; shares: { userId: string; amount: number; debtorPaid: boolean; payerConfirmed: boolean }[] };
export type SafetyLog = { at: number; matchId: string; reason: string; lat?: number; lng?: number; smsSent?: boolean; text?: string };

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string; code?: string };
type Extra = { id?: string; status?: string; slug?: string; needName?: boolean; smsSent?: boolean; alertText?: string; thread?: string; recoveryCode?: string };

type State = Snapshot & {
  /** The first answer from the server is in (or it could not be reached). */
  ready: boolean;
  online: boolean;
  rev: number;
  /** Which venue list this browser holds; the server leaves the list out when it is still the same. */
  venueTag?: string;
  look?: string;
  lastRead: Record<string, number>;
  /** Who receives automatic GPS anomaly alerts. */
  trusted?: { name: string; phone: string };
  /** Whether background GPS anomaly monitoring is active during matches. */
  safetyWatch: boolean;
  /** Recent GPS alert history on this device. */
  safetyLogs: SafetyLog[];
  /** Guest support thread ID for /lien-he/ when not logged in. */
  guestThread?: string;
  expenses: Expense[];
};
type Actions = {
  /** `look`: a game or group opened from a link, which the list alone would not contain. */
  sync: (look?: string) => Promise<void>;
  /** Does one thing on the server. Failures show a message by themselves unless `quiet`. */
  act: (op: string, body?: Record<string, unknown>, quiet?: boolean) => Promise<Result<Extra>>;
  markRead: (chatId: string) => void;
  setTrusted: (t: { name: string; phone: string } | undefined) => void;
  setSafetyWatch: (on: boolean) => void;
  addSafetyLog: (log: SafetyLog) => void;
  setGuestThread: (id: string) => void;
  createExpense: (e: { chatId: string; payerId: string; total: number; note: string; shares: { userId: string; amount: number }[] }) => string;
  markDebtorPaid: (expenseId: string) => void;
  confirmReceived: (expenseId: string, userId: string) => void;
  remind: (expenseId: string) => boolean;
};

const EMPTY: Snapshot = { me: null, sms: false, tg: false, mail: false, venues: VENUES, people: [], matches: [], invites: [], chats: [], messages: [], polls: [], bookings: [], notices: [], support: [], contact: {}, brand: {} };
const OFFLINE = "Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại nhé.";

type Answer = Extra & { snap?: Omit<Snapshot, "venues"> & { venues?: Venue[] }; venueTag?: string; rev?: number; same?: boolean; error?: string; code?: string };
async function post(body: unknown): Promise<Answer | null> {
  const r = await fetch("/api/app", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return r?.headers.get("content-type")?.includes("json") ? ((await r.json().catch(() => null)) as Answer | null) : null;
}

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      let turn = 0;
      const seenNotices = new Set<string>();
      const take = (n: number, a: Answer) => {
        if (!a.snap || n !== turn) return;
        const prev = get();
        const incoming = a.snap.notices ?? [];
        if (!prev.ready) {
          for (const item of incoming) seenNotices.add(item.id);
        } else {
          const fresh = incoming.filter((item) => !item.read && !seenNotices.has(item.id));
          for (const item of incoming) seenNotices.add(item.id);
          if (fresh.length > 0 && typeof window !== "undefined") {
            const top = fresh[0];
            useToast.getState().show(top.text);
            if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
              try {
                new Notification(get().brand.name ?? BRAND, { body: top.text });
              } catch {
                // ignore browser restriction
              }
            }
          }
        }
        set({ ...a.snap, rev: a.rev ?? 0, venueTag: a.venueTag });
      };
      return {
        ...EMPTY,
        ready: false,
        online: true,
        rev: 0,
        lastRead: {},
        safetyWatch: true,
        safetyLogs: [],
        expenses: [],

        sync: async (look) => {
          const s = get();
          const n = ++turn;
          const want = look ?? s.look;
          if (want !== s.look) set({ look: want });
          const a = await post({ op: "sync", look: want, thread: s.guestThread, rev: s.ready && want === s.look ? s.rev : 0, as: s.me?.id, venueTag: s.venueTag });
          if (!a || a.error) { if (n === turn) set({ ready: true, online: false }); return; }
          take(n, a);
          if (n === turn) set({ ready: true, online: true });
        },
        act: async (op, body = {}, quiet) => {
          const n = ++turn;
          const s = get();
          const a = await post({ ...body, op, look: s.look, thread: body.thread ?? s.guestThread, venueTag: s.venueTag });
          if (!a || a.error) {
            const error = a?.error ?? OFFLINE;
            if (!quiet) useToast.getState().show(error);
            if (a?.code === "login" && get().me) get().sync();
            return { ok: false, error, code: a?.code };
          }
          const { snap: _, rev: __, ...rest } = a;
          take(n, a);
          return { ok: true, ...rest };
        },

        markRead: (chatId) => set((s) => ({ lastRead: { ...s.lastRead, [chatId]: Date.now() } })),
        setTrusted: (trusted) => set({ trusted }),
        setSafetyWatch: (safetyWatch) => set({ safetyWatch }),
        addSafetyLog: (log) => set((s) => ({ safetyLogs: [log, ...s.safetyLogs].slice(0, 15) })),
        setGuestThread: (guestThread) => set({ guestThread }),
        createExpense: ({ chatId, payerId, total, note, shares }) => {
          const id = `e-${crypto.randomUUID().slice(0, 8)}`;
          set((s) => ({ expenses: [...s.expenses, { id, chatId, payerId, total, note, at: Date.now(), shares: shares.map((x) => ({ ...x, debtorPaid: x.userId === payerId, payerConfirmed: x.userId === payerId })) }] }));
          return id;
        },
        markDebtorPaid: (expenseId) => set((s) => ({ expenses: s.expenses.map((e) => (e.id === expenseId ? { ...e, shares: e.shares.map((x) => (x.userId === s.me?.id ? { ...x, debtorPaid: true } : x)) } : e)) })),
        confirmReceived: (expenseId, userId) => set((s) => ({ expenses: s.expenses.map((e) => (e.id === expenseId ? { ...e, shares: e.shares.map((x) => (x.userId === userId ? { ...x, debtorPaid: true, payerConfirmed: true } : x)) } : e)) })),
        remind: (expenseId) => {
          const e = get().expenses.find((x) => x.id === expenseId);
          if (!e || (e.lastRemind && Date.now() - e.lastRemind < 86_400_000)) return false;
          set((s) => ({ expenses: s.expenses.map((x) => (x.id === expenseId ? { ...x, lastRemind: Date.now() } : x)) }));
          return true;
        },
      };
    },
    {
      name: "sportcom-v3",
      partialize: (s) => ({ brand: s.brand, lastRead: s.lastRead, trusted: s.trusted, safetyWatch: s.safetyWatch, safetyLogs: s.safetyLogs, guestThread: s.guestThread, expenses: s.expenses }) as unknown as State & Actions,
      onRehydrateStorage: () => () => { try { localStorage.removeItem("sportcom-demo-v1"); } catch { /* storage is off */ } },
    },
  ),
);

export const useMyId = () => useStore((s) => s.me?.id ?? "");
export const ACTIVE: BookingStatus[] = ["held", "pending", "confirmed"];
export const isActive = (b: Booking) => ACTIVE.includes(b.status) && !(b.status === "held" && b.expiresAt < Date.now());
/** The booking that covers this half hour, if any. Court ids repeat between venues, so the venue has to match too. */
export const slotTaken = (bookings: Booking[], venueSlug: string, courtId: string, date: string, start: number) =>
  bookings.find((b) => b.venueSlug === venueSlug && b.courtId === courtId && b.date === date && isActive(b) && start >= b.start && start < b.start + b.slots * 30) ?? null;
export const published = (venues: Venue[]) => venues.filter((v) => !v.status || v.status === "published");
export { venueBySlug };
