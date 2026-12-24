"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { VenueDetail } from "@/components/app/VenueDetail";
import { ScreenSkeleton } from "@/components/ui";

function Inner() {
  return <VenueDetail slug={useSearchParams().get("slug") ?? ""} />;
}
export default function Page() {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <Inner />
    </Suspense>
  );
}
