import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "@/styles/admin.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = { title: "Launchpad" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div id="launchpad" className={`deck ${inter.variable} ${mono.variable}`}>
      <div aria-hidden className="deck-dots pointer-events-none absolute inset-0" />
      <div className="relative">{children}</div>
    </div>
  );
}
