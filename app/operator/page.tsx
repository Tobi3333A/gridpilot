import type { Metadata } from "next";
import { OperatorView } from "@/components/water-watch/operator";

export async function generateMetadata({ searchParams }: PageProps<"/operator">): Promise<Metadata> {
  const query = await searchParams;
  return { title: query.workspace === "simulation" ? "Scenario simulator | Water Watch" : "Cooling operations | Water Watch" };
}

export default async function OperatorPage({ searchParams }: PageProps<"/operator">) {
  const query = await searchParams;
  const simulation = query.workspace === "simulation";
  const startJuly = simulation && query.scenario === "july";
  const workspace = startJuly ? "july-simulation" : simulation ? "simulation" : "operations";

  return <OperatorView key={workspace} simulation={simulation} startJuly={startJuly} />;
}
