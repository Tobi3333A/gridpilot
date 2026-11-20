import type { Metadata } from "next";
import { PublicView } from "@/components/water-watch/public-view";

export const metadata: Metadata = { title: "Public water outlook | Water Watch" };

export default async function PublicPage({ searchParams }: PageProps<"/public">) {
  const simulation = (await searchParams).workspace === "simulation";
  return <PublicView key={simulation ? "simulation" : "live"} simulation={simulation} />;
}
