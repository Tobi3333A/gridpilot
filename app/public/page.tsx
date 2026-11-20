import type { Metadata } from "next";
import { PublicView } from "@/components/water-watch/public-view";

export const metadata: Metadata = { title: "Public water outlook | Water Watch" };

export default function PublicPage() {
  return <PublicView />;
}
