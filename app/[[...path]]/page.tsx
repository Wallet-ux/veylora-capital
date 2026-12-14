import { notFound } from "next/navigation";
import Link from "next/link";
import { database, local } from "@/lib/database";
import { plans, valuations } from "@/lib/catalog";
import { rates, ticker, headlines, publicSymbols } from "@/lib/market";
import { publicPreview, published, hostedSandbox } from "@/lib/release";
import { illustration, illustrations } from "@/lib/illustrations";
import { instruments } from "@/lib/instruments";
import { paths } from "@/lib/domain";
import { Public } from "@/components/chrome";
import { CurrencyProvider } from "@/components/common";
import { PlanList, Compare, Detail, Performance } from "@/components/products";
import { Calculator, Markets } from "@/components/tools";
import { Article, FAQ, sections } from "@/components/articles";
import { Ticker } from "@/components/ticker";
import { Auth } from "@/components/auth";
type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string>>;
};
export async function generateMetadata({ params }: Props) {
  const { path = [] } = await params;
  const key = path[0] as keyof typeof paths;
  if (key && !Object.hasOwn(paths, key))
    return { title: "Page unavailable", robots: { index: false } };
  const title =
    path[1] && key === "portfolios"
      ? (publicPreview
          ? illustrations
          : await plans((await database()).q)
        ).find((x) => String(x.id) === path[1])?.name + " portfolio"
      : paths[key] || "Invest Beyond Boundaries.";
  return {
    title,
    alternates: { canonical: "/" + path.join("/") },
    openGraph: { title, images: ["/opengraph-image"] },
    robots: { index: !key || Object.keys(paths).slice(0, 16).includes(key) },
  };
}
export default async function Page({ params, searchParams }: Props) {
  const [{ path = [] }, sp] = await Promise.all([params, searchParams]);
  const key = path[0] as keyof typeof paths,
    home = !key;
  if (
    (!home && !Object.hasOwn(paths, key)) ||
    (path.length > 1 && (key !== "portfolios" || path.length > 2))
  )
    notFound();
  if (publicPreview && key && !Object.keys(paths).slice(0, 16).includes(key))
    notFound();
  const [db, fx, quotes, news] = await Promise.all([
    publicPreview ? null : database(),
    rates(),
    home ? ticker() : [],
    key === "markets" ? headlines() : [],
  ]);
  const all = db ? await plans(db.q) : illustrations,
    plan = all.find((x) => String(x.id) === (path[1] || sp.plan)) || all[0];
  if (path[1] && path[1] !== String(plan.id)) notFound();
  const p = home ? all[3] : plan;
  const performance =
    home || key === "performance" ? (
      <Performance
        p={p}
        points={db ? await valuations(db.q, p.id) : illustration(p.id)}
      />
    ) : null;
  const about =
    db && (home || key === "about")
      ? (await db.q("select value from platform_settings where key='about'"))[0]
          ?.value
      : "";
  return (
    <CurrencyProvider rates={fx}>
      <Public home={home} preview={publicPreview}>
        {home ? (
          <>
            <Ticker quotes={quotes} />
            {published && (
              <div className="wrap publicNote">
                <small>
                  {hostedSandbox ? "Account sandbox" : "Educational preview"} ·
                  No deposits or real investments. EUR reference rates from the{" "}
                  <a
                    className="gold"
                    href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"
                  >
                    European Central Bank
                  </a>{" "}
                  via Frankfurter.
                </small>
              </div>
            )}
            <div className="wrap homeContent">
              <PlanList plans={all} home />
              {performance}
              <div className="two">
                <div className="stack">
                  <h2>About Veylora Capital</h2>
                  <p>{about || sections.about[0][1]}</p>
                  <Link href="/about" className="gold">
                    Company information →
                  </Link>
                </div>
                <div className="stack">
                  <h2>Understanding risk</h2>
                  <p>
                    Investments can lose value, even across multiple asset
                    classes. This simulator accepts no real funds.
                  </p>
                  <Link className="gold" href="/risk">
                    Read risk disclosures →
                  </Link>
                </div>
              </div>
              <FAQ preview={publicPreview} />
            </div>
          </>
        ) : (
          <div className="wrap blockSpace stack page">
            {key !== "faq" && (
              <h1>{path[1] ? plan.name + " portfolio" : paths[key]}</h1>
            )}
            {path[1] ? (
              <div className="two">
                <Detail p={plan} />
                <div className="stack">
                  <Performance
                    p={plan}
                    points={
                      db
                        ? await valuations(db.q, plan.id)
                        : illustration(plan.id)
                    }
                  />
                  <Link
                    className="gold"
                    href={
                      publicPreview
                        ? "/compare"
                        : "/dashboard/invest/" + plan.id
                    }
                  >
                    {publicPreview
                      ? "Compare plans →"
                      : "Open in investor dashboard →"}
                  </Link>
                </div>
              </div>
            ) : key === "portfolios" || key === "plans" ? (
              <PlanList plans={all} />
            ) : key === "compare" ? (
              <Compare plans={all} />
            ) : key === "performance" ? (
              performance
            ) : key === "calculator" ? (
              <Calculator p={plan} />
            ) : key === "markets" ? (
              <>
                <Markets
                  available={published ? publicSymbols() : undefined}
                  initial={
                    published
                      ? publicSymbols().includes(sp.symbol)
                        ? sp.symbol
                        : "EUR"
                      : Object.hasOwn(instruments, sp.symbol)
                        ? sp.symbol
                        : "SP500"
                  }
                />
                <h2>Financial news</h2>
                {news.length ? (
                  news.map((n) => (
                    <a
                      key={n.url}
                      target="_blank"
                      rel="noreferrer"
                      href={n.url}
                    >
                      {n.source} · {n.headline} ↗
                    </a>
                  ))
                ) : (
                  <p>
                    Follow releases directly from the{" "}
                    <a
                      className="gold"
                      href="https://www.federalreserve.gov/newsevents/pressreleases.htm"
                    >
                      Federal Reserve ↗
                    </a>{" "}
                    or{" "}
                    <a
                      className="gold"
                      href="https://www.ecb.europa.eu/press/pr/html/index.en.html"
                    >
                      ECB ↗
                    </a>
                    .
                  </p>
                )}
              </>
            ) : key === "faq" ? (
              <FAQ preview={publicPreview} />
            ) : sections[key] ? (
              <Article name={key} copy={about} preview={publicPreview} />
            ) : (
              <Auth
                mode={
                  hostedSandbox && key === "admin-login" && sp.invite === "1"
                    ? "invite"
                    : key
                }
                local={local}
                passkeys={process.env.PASSKEYS === "enabled"}
                google={process.env.GOOGLE_AUTH === "enabled"}
                restrictedEmail={
                  hostedSandbox && process.env.AUTH_CUSTOM_SMTP !== "enabled"
                }
                failedCallback={sp.error === "callback"}
              />
            )}
          </div>
        )}
      </Public>
    </CurrencyProvider>
  );
}
