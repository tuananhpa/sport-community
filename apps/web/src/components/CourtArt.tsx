import { memo } from "react";
import { courtSvg } from "@/lib/courts";
import type { SportId } from "@/lib/data";

/** A sport's court, top-down, filling its box (cropped to fit). Markup comes from our own static court specs. */
export const CourtArt = memo(function CourtArt({ sport, className }: { sport: SportId; className?: string }) {
  return <span aria-hidden="true" className={`block overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className ?? ""}`} dangerouslySetInnerHTML={{ __html: courtSvg(sport) }} />;
});
