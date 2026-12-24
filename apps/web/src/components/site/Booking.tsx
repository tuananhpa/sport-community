"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { CourtArt } from "@/components/CourtArt";
import { cx } from "@/components/ui";
import { Reveal } from "./chrome";
import { SlotPicker } from "./SlotPicker";

const H2 = "text-[clamp(34px,9vw,46px)] leading-[1.02] md:text-[clamp(44px,4.6vw,76px)]";
const WRAP = "mx-auto max-w-[1440px] px-5 md:px-10";

/* ── Hold a court ── Hidden for now: no venue has prices yet. To bring it back, put <Booking /> in (site)/page.tsx. */
export function Booking() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], ["6%", "-14%"]);
  return (
    <section ref={ref} id="tinh-nang" aria-labelledby="gs-h" className="relative isolate overflow-hidden bg-[#3fa45f] py-20 md:py-32">
      {/* The pitch itself slides by underneath as you scroll. */}
      <motion.div aria-hidden="true" style={{ x }} className="absolute inset-y-0 left-0 -z-10 w-[190vw] md:w-[125vw]"><CourtArt sport="bong-da" className="h-full w-full [&>svg]:h-full [&>svg]:w-full" /></motion.div>
      <div className={cx(WRAP, "grid gap-8 lg:grid-cols-12 lg:items-center")}>
        <div className="rounded-[24px] bg-night p-6 text-white md:p-9 lg:col-span-5">
          <h2 id="gs-h" className={H2}>Chọn ô, thấy giá, giữ sân</h2>
          <p className="mt-5 max-w-[42ch] text-[17px] text-white/85 md:text-[19px]">Mỗi ô là 30 phút. Tổng tiền hiện ngay khi bạn chọn giờ.</p>
        </div>
        <Reveal className="flex justify-center lg:col-span-7 lg:justify-end"><SlotPicker /></Reveal>
      </div>
    </section>
  );
}
