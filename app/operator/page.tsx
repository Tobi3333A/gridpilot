import type { Metadata } from "next";
import { OperatorView } from "@/components/water-watch/operator";

export const metadata: Metadata = { title: "Cooling operations | Water Watch" };

export default async function OperatorPage({ searchParams }: PageProps<"/operator">) {
  const startJuly = (await searchParams).scenario === "july";
  return <OperatorView key={startJuly ? "july" : "baseline"} startJuly={startJuly} />;
}
