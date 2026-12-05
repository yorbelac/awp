import type { Metadata } from "next";

// Never in search results, even after the site goes live (ALLOW_INDEXING only affects the site).
export const metadata: Metadata = {
  title: { default: "Your website", template: "%s · Your website" },
  robots: { index: false, follow: false },
};

/** /admin has two parts with their own looks: the Launchpad (setup) and the studio (everything else). */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
