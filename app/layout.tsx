import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Water Watch",
  description: "Cooling operations, water forecasts, and a community audit log for a modeled data center in Charlotte.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
