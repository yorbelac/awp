import type { Metadata } from "next";
import "@/styles/admin.css";

// Never in search results, even after the site goes live (ALLOW_INDEXING only affects the site).
export const metadata: Metadata = {
  title: "Launchpad",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="admin-root">{children}</div>;
}
