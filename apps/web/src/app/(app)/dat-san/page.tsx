import { Suspense } from "react";
import { BookingDetail } from "@/components/app/BookingDetail";
import { ScreenSkeleton } from "@/components/ui";

export const metadata = { title: "Đặt sân" };
export default function Page() {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <BookingDetail />
    </Suspense>
  );
}
