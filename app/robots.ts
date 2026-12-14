import { siteOrigin } from "@/lib/release";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      disallow: [
        "/dashboard",
        "/admin",
        "/api",
        "/auth",
        "/login",
        "/register",
        "/verify",
        "/onboarding",
        "/reset",
        "/recover",
      ],
    },
    sitemap: siteOrigin + "/sitemap.xml",
  };
}
