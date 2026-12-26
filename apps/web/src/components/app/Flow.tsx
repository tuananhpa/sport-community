"use client";
import { useRouter } from "next/navigation";
import { create } from "zustand";
import { profileHref } from "@/lib/flow";
import { useStore } from "@/lib/store";
import { Sheet, btn, cx } from "@/components/ui";
import { PhoneForm } from "./SignIn";

const useAsk = create<{ done: ((go: boolean) => void) | null; number: ((go: boolean) => void) | null }>(() => ({ done: null, number: null }));
/** "Để sau" is an answer: it holds until the page is loaded again. */
let later = false;

/** Before booking or playing: true once there is a number to be reached on. */
export function phoneFirst(): Promise<boolean> {
  const me = useStore.getState().me;
  if (!me || me.phone) return Promise.resolve(true);
  return new Promise((number) => useAsk.setState({ number }));
}
/** Before joining or opening a game: true to carry on, false when there is no number or the person went to write their profile. */
export async function profileFirst(): Promise<boolean> {
  if (!(await phoneFirst())) return false;
  const me = useStore.getState().me;
  if (later || !me || Object.keys(me.skills).length) return true;
  return new Promise((done) => useAsk.setState({ done }));
}

export function ProfileAsk() {
  const router = useRouter();
  const done = useAsk((s) => s.done);
  const number = useAsk((s) => s.number);
  const numbered = (go: boolean) => { useAsk.setState({ number: null }); number?.(go); };
  const answer = (go: boolean) => { useAsk.setState({ done: null }); done?.(go); };
  return (
    <>
    <Sheet open={!!number} onClose={() => { if (number) numbered(false); }} title="Thêm số điện thoại">
      <PhoneForm onDone={() => numbered(true)} />
    </Sheet>
    <Sheet open={!!done} onClose={() => { if (done) { later = true; answer(true); } }} title="Tạo hồ sơ trước nhé">
      <p className="text-[17px]">Có hồ sơ thì mọi người trong kèo biết bạn chơi vị trí nào, và chủ kèo khác tìm được bạn.</p>
      <div className="mt-5 grid gap-2">
        <button type="button" className={cx(btn.primary, "h-12")} onClick={() => { const next = location.pathname + location.search; answer(false); router.push(profileHref(next)); }}>Tạo hồ sơ của tôi</button>
        <button type="button" className={cx(btn.ghost, "h-12")} onClick={() => { later = true; answer(true); }}>Để sau</button>
      </div>
    </Sheet>
    </>
  );
}
