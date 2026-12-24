import { create } from "zustand";

type ToastState = { msg: string | null; show: (m: string) => void };
/** One short message at the bottom of the screen. The store uses it too, so a failed action is never silent. */
export const useToast = create<ToastState>((set) => ({
  msg: null,
  show: (msg) => {
    set({ msg });
    setTimeout(() => set((s) => (s.msg === msg ? { msg: null } : s)), Math.max(2600, msg.length * 55));
  },
}));
