import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./globals.css";
import "./style.css";
import { Toaster } from "sonner";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { siteOrigin } from "@/lib/release";
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: {
    default: "Veylora Capital | Invest Beyond Boundaries.",
    template: "%s | Veylora Capital",
  },
  description:
    "Explore diversified global model portfolios, historical markets and investment projections.",
  alternates: { canonical: "/" },
  twitter: { card: "summary_large_image" },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") || undefined;
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        {children}
        <Toaster richColors closeButton position="bottom-center" />
        <script nonce={nonce} type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Veylora Capital",
            url: siteOrigin,
          })}
        </script>
      </body>
    </html>
  );
}
