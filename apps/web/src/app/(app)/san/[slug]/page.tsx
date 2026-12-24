import type { Metadata } from "next";
import { VenueDetail } from "@/components/app/VenueDetail";
import { venueSummary } from "@/components/VenueCard";
import { VENUES, venueBySlug } from "@/lib/data";

export const dynamicParams = false;
export const generateStaticParams = () => VENUES.map((v) => ({ slug: v.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const v = venueBySlug((await params).slug)!;
  const description = venueSummary(v);
  return { title: v.name, description, robots: { index: false }, openGraph: { title: v.name, description, images: [v.photos[0]] } };
}

/** The opening list of venues keeps its short addresses; the page itself shows what the server has now. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <VenueDetail slug={(await params).slug} />;
}
