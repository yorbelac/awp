import "./styles";

/** Everything public on the site uses the original WordPress theme's CSS. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return children;
}
