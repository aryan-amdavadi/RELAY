import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "RELAY — From Intent to Fulfillment",
  description: "Compare fictional supplier quotes for a custom packaging brief.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
