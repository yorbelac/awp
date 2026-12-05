import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "@/styles/admin.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

// Never in search results, even after the site goes live (ALLOW_INDEXING only affects the site).
export const metadata: Metadata = {
  title: "Launchpad",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div id="launchpad" className={`deck ${inter.variable} ${mono.variable}`}>
      <div aria-hidden className="deck-dots pointer-events-none absolute inset-0" />
      <div className="relative">{children}</div>
    </div>
  );
}
