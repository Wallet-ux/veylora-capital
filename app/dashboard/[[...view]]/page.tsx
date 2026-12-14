import { redirect, notFound } from "next/navigation";
import { publicPreview, hostedSandbox } from "@/lib/release";
import { database } from "@/lib/database";
import { current } from "@/lib/session";
import { account } from "@/lib/account";
import { plans } from "@/lib/catalog";
import { ticker, rates, publicSymbols } from "@/lib/market";
import { uploadsEnabled } from "@/lib/actions";
import { Workspace } from "@/components/workspace";
import { CurrencyProvider } from "@/components/common";
export const metadata = {
  title: "Investor dashboard",
  robots: { index: false, follow: false },
};
export default async function Dashboard({
  params,
}: {
  params: Promise<{ view?: string[] }>;
}) {
  if (publicPreview) notFound();
  const path = (await params).view || [],
    view = path[0] || "overview";
  if (
    !"overview portfolios investments markets wallet deposit withdraw transactions notifications support settings security invest"
      .split(" ")
      .includes(view) ||
    path.length > (view === "invest" ? 2 : 1)
  )
    notFound();
  const db = await database(),
    u = await current(db.q);
  if (!u) redirect("/login");
  if (u.staff) redirect("/admin");
  const [data, catalog, quotes, fx] = await Promise.all([
    account(db.q, u.id),
    plans(db.q),
    ticker(),
    rates(),
  ]);
  if (view === "invest" && !catalog.some((p) => String(p.id) === path[1]))
    notFound();
  return (
    <CurrencyProvider rates={fx}>
      <Workspace
        a={JSON.parse(JSON.stringify(data))}
        view={view}
        planId={Number(path[1] || 0)}
        catalog={catalog}
        quotes={quotes}
        features={{
          readOnlyFinance: hostedSandbox,
          markets: hostedSandbox ? publicSymbols() : undefined,
          uploads: uploadsEnabled(),
          email: !!process.env.RESEND_API_KEY,
          passkey: process.env.PASSKEYS === "enabled",
          sms: process.env.SMS_VERIFICATION === "enabled",
        }}
      />
    </CurrencyProvider>
  );
}
