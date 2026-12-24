"use client";

import { motion } from "motion/react";
import { CourtArt } from "@/components/CourtArt";
import { Avatar, cx } from "@/components/ui";
import { EASE } from "./chrome";

/* The group chat for the intro page. `step` (0 to 3) plays it. */

function Screen({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div data-ui className={cx("w-[min(360px,calc(100vw-40px))] overflow-hidden rounded-[28px] bg-ground text-ink shadow-[0_30px_80px_rgba(0,0,0,.28)]", className)}>{children}</div>;
}

const Appear = ({ on, children, className }: { on: boolean; children: React.ReactNode; className?: string }) => (
  <motion.div initial={false} animate={on ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 18, scale: 0.97 }} transition={{ duration: 0.45, ease: EASE }} className={className}>
    {children}
  </motion.div>
);

export function ChatScreen({ step }: { step: number }) {
  const votes = [[0, 0, 0], [2, 1, 0], [5, 2, 1], [6, 2, 1]][step];
  const total = votes.reduce((a, b) => a + b, 0);
  const opts = ["T7 19h · Hòa Hưng", "CN 8h · Tân Bình", "Để tuần sau"];
  return (
    <Screen >
      <div className="flex items-center gap-3 bg-surface px-4 py-3">
        <CourtArt sport="bong-da" className="h-9 w-14 rounded-[8px]" />
        <div>
          <p className="text-[15px] font-semibold">Đá T7 tối</p>
          <p className="text-[12px] text-muted">9 thành viên</p>
        </div>
      </div>
      <div className="space-y-2.5 p-3 text-[14px]">
        <div className="flex items-end gap-2">
          <Avatar id="u-huy" size={26} />
          <p className="max-w-[230px] rounded-[16px] rounded-bl-[4px] bg-surface px-3 py-2">Tuần này đá hôm nào anh em?</p>
        </div>
        <Appear on={step >= 1} className="ml-8 rounded-[16px] bg-surface p-3">
          <p className="font-semibold">Chốt giờ đá</p>
          <p className="text-[12px] text-muted">Đóng lúc 22:00 · chọn một</p>
          <div className="mt-2 space-y-1.5">
            {opts.map((o, i) => (
              <div key={o} className="relative h-10 overflow-hidden rounded-[10px] bg-raised">
                <motion.span animate={{ width: `${(votes[i] / Math.max(1, total)) * 100}%` }} transition={{ duration: 0.5, ease: EASE }} className="absolute inset-y-0 left-0 bg-[#dbe6ff]" />
                <span className="relative flex h-full items-center justify-between px-3 text-[13px]">
                  <span className="font-medium">{o}</span>
                  <span className="num">{votes[i]}</span>
                </span>
              </div>
            ))}
          </div>
        </Appear>
        <Appear on={step >= 3} className="flex justify-end">
          <p className="max-w-[230px] rounded-[16px] rounded-br-[4px] bg-[#2563eb] px-3 py-2 text-white">Chốt T7 19h, mình đặt sân 2 rồi nhé!</p>
        </Appear>
      </div>
    </Screen>
  );
}
