import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { getSettings } from "@/lib/content";

// The theme's typeface (set in the OceanWP Customizer).
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-poppins",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: s.title, template: `%s – ${s.title}` },
    description: s.tagline || undefined,
    robots: { "max-image-preview": "large" },
    // Chosen in /admin → Settings → Site icon.
    icons: s.siteIcon ? { icon: s.siteIcon, apple: s.siteIcon } : undefined,
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-US" className={poppins.variable}>
      {/* The theme's mobile-menu rules are written against body.default-breakpoint. */}
      <body className="default-breakpoint">{children}</body>
    </html>
  );
}
