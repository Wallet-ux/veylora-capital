import { paths } from "@/lib/domain";
import { siteOrigin } from "@/lib/release";
export default function sitemap() {
  return [
    "",
    ...Object.keys(paths).slice(0, 16),
    ...Array.from({ length: 10 }, (_, i) => "portfolios/" + (i + 1)),
  ].map((path) => ({
    url: siteOrigin + "/" + path,
  }));
}
