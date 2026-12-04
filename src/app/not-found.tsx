// Unmatched URLs render outside the (site) layout, so load the theme's CSS here too.
import "./(site)/styles";
import { NotFoundView } from "@/components/site/not-found-view";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return <NotFoundView />;
}
