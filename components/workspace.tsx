"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Wallet,
  TrendingUp,
  Home,
  Layers3,
  PanelLeft,
  Bell,
  ShieldCheck,
  Settings,
  ArrowDownToLine,
  ArrowUpFromLine,
  LogOut,
  MessagesSquare,
  ScrollText,
  Globe,
  Eye,
  EyeOff,
  Download,
  Plus,
  ChartPie,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import {
  type Account,
  type Plan,
  locales,
  dateAt,
  totals,
  dollars,
} from "@/lib/domain";
import {
  type Series,
  instruments,
  formatPrice,
  delta,
} from "@/lib/instruments";
import { Button } from "./ui/button";
import {
  Empty,
  Brand,
  post,
  problem,
  Select,
  TextField,
  useMoney,
  type Currency,
} from "./common";
import { Markets } from "./tools";
import { Allocation, PlanList, Detail } from "./products";
import { Spark } from "./ticker";
import { Chart } from "./chart";
import { SupportWidget } from "./chrome";
import { Tickets, useAction } from "./service";
import { Order, Holdings, Transactions, statement } from "./wallet";
import { Passkey } from "./auth";
const links = [
  ["overview", "Overview", Home],
  ["portfolios", "Investment portfolios", Layers3],
  ["investments", "My investments", ChartPie],
  ["markets", "Market intelligence", Globe],
  ["wallet", "Wallet", Wallet],
  ["deposit", "Deposit", ArrowDownToLine],
  ["withdraw", "Withdraw", ArrowUpFromLine],
  ["transactions", "Transactions", ScrollText],
  ["notifications", "Notifications", Bell],
  ["support", "Customer support", MessagesSquare],
  ["settings", "Account settings", Settings],
  ["security", "Security", ShieldCheck],
] as const;
type Features = {
  readOnlyFinance: boolean;
  markets?: string[];
  uploads: boolean;
  email: boolean;
  passkey: boolean;
  sms: boolean;
};
export async function signout(all = false) {
  try {
    await post({ action: all ? "revoke" : "logout" }, "/api/auth");
    location.replace("/login");
  } catch (e) {
    problem(e);
  }
}
export function StepUp({ phone = false }: { phone?: boolean }) {
  const [code, set] = useState("");
  async function verify(action: string) {
    try {
      const r = await post(
        { action, ...(action !== "phone" ? { code } : {}) },
        "/api/auth",
      );
      toast.success(r.message);
      set("");
    } catch (e) {
      problem(e);
    }
  }
  return (
    <div className="stack">
      {phone && (
        <button className="gold" onClick={() => verify("phone")}>
          Send SMS verification code
        </button>
      )}
      <TextField
        label={phone ? "Phone code" : "Authenticator code"}
        inputMode="numeric"
        value={code}
        onChange={(e) => set(e.target.value)}
        autoComplete="one-time-code"
        maxLength={6}
      />
      <Button
        disabled={code.length !== 6}
        onClick={() => verify(phone ? "verifyphone" : "step")}
      >
        {phone ? "Verify phone" : "Confirm identity"}
      </Button>
    </div>
  );
}
function Overview({
  a,
  quotes,
  hide,
}: {
  a: Account;
  quotes: Series[];
  hide: boolean;
}) {
  const { value, cost, active, unrealized, realized, roi, allocation } = totals(
    a.holdings,
  );
  const figures = [
    [
      "Total account balance",
      a.cash + value,
      Wallet,
      "Cash and invested value",
    ],
    [
      "Total gains",
      realized + unrealized,
      TrendingUp,
      roi.toFixed(2) + "% cumulative ROI",
    ],
    ["Portfolio value", value, Layers3, "Invested " + dollars(cost)],
    [
      "Available cash",
      a.cash - a.held,
      Banknote,
      "Reserved " + dollars(a.held),
    ],
  ] as const;
  const [watch, toggle] = useState(true);
  return (
    <>
      <div className="metrics">
        {figures.map(([title, v, Icon, note], i) => (
          <div className="panel stat" key={title}>
            <div className="between">
              {title}
              <Icon />
            </div>
            <strong>{hide ? "••••••" : dollars(v)}</strong>
            <small className={i === 1 ? (v >= 0 ? "up" : "down") : ""}>
              {hide ? "Hidden" : note}
            </small>
          </div>
        ))}
      </div>
      <div className="overviewCharts">
        <section className="panel stack">
          <h3>Portfolio performance</h3>
          {hide ? (
            <Empty>Balance hidden</Empty>
          ) : (
            <Chart points={a.history} dark unit="$" initial="6M" />
          )}
        </section>
        <section className="panel stack">
          <h3>Asset allocation</h3>
          {value ? (
            <Allocation
              weights={allocation}
              center={hide ? "••••" : dollars(value)}
              dark
            />
          ) : (
            <Empty>
              No holdings yet.{" "}
              <Link href="/dashboard/portfolios">
                Explore portfolio allocations →
              </Link>
            </Empty>
          )}
        </section>
      </div>
      <section className="panel watch">
        <button aria-expanded={watch} onClick={() => toggle(!watch)}>
          {watch ? "⌄" : "›"}　Market watch <small> · Historical</small>
        </button>
        {watch && (
          <div>
            {quotes.map((s) => (
              <Link key={s.key} href={"/markets?symbol=" + s.key}>
                <div>
                  <b>{instruments[s.key]}</b>
                  <small>{formatPrice(s.key, s.points.at(-1)![1])}</small>
                </div>
                <div className={delta(s.points) >= 0 ? "up" : "down"}>
                  <Spark s={s} />
                  {delta(s.points).toFixed(2)}%
                </div>
              </Link>
            ))}
            {!quotes.length && <Empty>Market data unavailable.</Empty>}
          </div>
        )}
      </section>
      <div className="three">
        <Transactions a={a} mini hide={hide} />
        <section className="panel stack">
          <div className="between">
            <h3>Top holdings</h3>
            <Link href="/dashboard/investments">View all ↗</Link>
          </div>
          {[...active]
            .sort((x, y) => y.value - x.value)
            .slice(0, 5)
            .map((x) => (
              <div key={x.id}>
                <div className="between">
                  <span>{x.name}</span>
                  {!hide && dollars(x.value)}
                </div>
                <progress max={value} value={x.value} aria-label={x.name} />
              </div>
            ))}
          {!active.length && <Empty>No active positions.</Empty>}
        </section>
        <section className="panel stack">
          <h3>Investment milestones</h3>
          <dl>
            {[
              ["Active positions", active.length],
              ["Completed", a.holdings.length - active.length],
              ["Realized P&L", dollars(realized)],
              ["Unrealized P&L", dollars(unrealized)],
              [
                "Pending deposits",
                a.transactions.filter(
                  (t) => t.kind === "deposit" && t.status === "pending",
                ).length,
              ],
              [
                "Pending withdrawals",
                a.transactions.filter(
                  (t) => t.kind === "withdrawal" && t.status === "pending",
                ).length,
              ],
            ].map(([key, v]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{hide ? "••••" : v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
function Preferences({ a, features }: { a: Account; features: Features }) {
  const p = a.profile,
    { run, busy } = useAction(),
    { currency, change, rates } = useMoney();
  const zones = Array.from(
    new Set([
      "UTC",
      p.timezone,
      ...Intl.supportedValuesOf("timeZone").filter((z) =>
        /^(Europe|America)\//.test(z),
      ),
    ]),
  );

  return (
    <div className="two">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run({
            action: "settings",
            zone: f.get("zone"),
            locale: f.get("locale"),
            email: f.has("email"),
            markets: f.has("markets"),
          });
        }}
      >
        <h3>
          {p.first_name} {p.last_name} · {p.country}
        </h3>
        <p>{p.email}</p>
        <Select label="Date format" defaultValue={p.locale} name="locale">
          {locales.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </Select>
        <Select label="Time zone" defaultValue={p.timezone} name="zone">
          {zones.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </Select>
        <Select
          label="Portfolio display currency for this view"
          value={currency}
          onChange={(e) => change(e.target.value as Currency)}
        >
          {["USD", "EUR", "GBP"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <p>
          Reference equivalent ·{" "}
          {((a.cash * rates[currency]) / 100).toLocaleString(p.locale, {
            style: "currency",
            currency,
          })}
        </p>
        {features.email && (
          <label>
            <input
              type="checkbox"
              name="email"
              defaultChecked={p.email_alerts}
            />{" "}
            Email notifications
          </label>
        )}
        <label>
          <input
            type="checkbox"
            name="markets"
            defaultChecked={p.market_alerts}
          />{" "}
          Market updates
        </label>
        <Button disabled={busy}>Save preferences</Button>
      </form>
      <section className="panel stack">
        <h3>Identity review</h3>
        <p>{a.verification} · Sandbox only. No identity documents required.</p>
        {["Not requested", "pending"].includes(a.verification) && (
          <Button
            disabled={busy}
            onClick={async () => {
              const r = await run({ action: "kyc" }, "Review requested");
              if (r?.url) location.assign(r.url);
            }}
          >
            {a.verification === "pending"
              ? "Check review status"
              : "Request review"}
          </Button>
        )}
        <h3>Privacy</h3>
        <small>
          Only essential session and device cookies are used. Data requests are
          subject to record-retention review.
        </small>
        {["export", "deletion"].map((kind) => (
          <Button
            key={kind}
            variant="outline"
            disabled={busy}
            onClick={() => run({ action: "privacy", kind }, "Request recorded")}
          >
            Request data {kind}
          </Button>
        ))}
      </section>
    </div>
  );
}
export function Workspace({
  a,
  view,
  planId,
  catalog,
  quotes,
  features,
}: {
  a: Account;
  view: string;
  planId: number;
  catalog: Plan[];
  quotes: Series[];
  features: Features;
}) {
  const [activity, setActivity] = useState(false);
  const [collapsed, toggle] = useState(false),
    [hide, mask] = useState(false);
  const { run, busy } = useAction(),
    router = useRouter();
  useEffect(() => {
    if (!activity || !a.profile.synthetic || hide) return;
    let i = 0,
      timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(
        () => {
          const item = a.transactions[i++];
          if (document.visibilityState === "visible" && item)
            toast(
              "Your sandbox activity · " +
                item.kind +
                " · " +
                dollars(item.amount) +
                " · " +
                item.status,
              {
                action: { label: "Disable", onClick: () => setActivity(false) },
              },
            );
          if (i < a.transactions.length) next();
          else setActivity(false);
        },
        30000 + Math.random() * 30000,
      );
    };
    next();
    return () => clearTimeout(timer);
  }, [activity, a, hide]);
  const p = a.profile,
    plan = catalog.find((t) => t.id === planId),
    unread = a.notices.filter((n) => !n.seen).length;
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible" && view === "notifications")
        router.refresh();
    }, 30000);
    return () => clearInterval(interval);
  }, [view, router]);
  return (
    <div className={"desk " + (collapsed ? "fold" : "")}>
      <aside className="rail">
        <Brand />
        {links
          .filter(
            ([slug]) =>
              !features.readOnlyFinance ||
              !["deposit", "withdraw"].includes(slug),
          )
          .map(([slug, name, Icon]) => (
            <Link
              key={slug}
              href={"/dashboard/" + slug}
              title={name}
              aria-label={name}
              aria-current={view === slug ? "page" : undefined}
            >
              <Icon />
              <span>{name}</span>
            </Link>
          ))}
        <button onClick={() => signout()} title="Log out" aria-label="Log out">
          <LogOut />
          <span>Log out</span>
        </button>
      </aside>
      <div className="deskBody">
        <header className="deskBar">
          <button
            onClick={() => toggle(!collapsed)}
            aria-label="Toggle sidebar"
          >
            <PanelLeft />
          </button>
          <Link className="deskName" href="/dashboard">
            Veylora Capital
          </Link>
          <div className="balance">
            <small>Available balance</small>
            <b>{hide ? "••••••" : dollars(a.cash - a.held)}</b>
          </div>
          <button
            aria-label={hide ? "Show balance" : "Hide balance"}
            onClick={() => mask(!hide)}
          >
            {hide ? <EyeOff /> : <Eye />}
          </button>
          <Link
            className="bell"
            href="/dashboard/notifications"
            aria-label={unread + " unread notifications"}
          >
            <Bell />
            {unread > 0 && <b>{unread}</b>}
          </Link>
          <Link href="/dashboard/settings" className="avatar">
            {p.first_name[0]}
            {p.last_name[0]}
          </Link>
        </header>
        <main id="main" className="deskMain stack">
          <div className="between">
            <div>
              <h1>
                {view === "overview"
                  ? "Dashboard overview"
                  : links.find((l) => l[0] === view)?.[1] || plan?.name}
              </h1>
              <small>
                {view === "overview"
                  ? "Welcome back, " + p.first_name + ". "
                  : ""}
                {features.readOnlyFinance
                  ? "Account sandbox · Transactions disabled · USD"
                  : "Sandbox · Simulated holdings and balances · USD"}
              </small>
            </div>
            {["overview", "wallet"].includes(view) && (
              <div className="actions">
                <Button
                  variant="outline"
                  onClick={() => statement(a.transactions)}
                >
                  <Download /> Export
                </Button>
                {features.readOnlyFinance ? (
                  <Button asChild>
                    <Link href="/calculator">Explore projections</Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild>
                      <Link href="/dashboard/withdraw">
                        <ArrowUpRight /> Withdraw
                      </Link>
                    </Button>
                    <Button asChild>
                      <Link href="/dashboard/deposit">
                        <Plus /> Deposit
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
          {view === "overview" && (
            <>
              <Overview a={a} quotes={quotes} hide={hide} />
              {p.synthetic && (
                <label>
                  <input
                    type="checkbox"
                    checked={activity}
                    onChange={(e) => setActivity(e.target.checked)}
                  />{" "}
                  Show my recent sandbox activity every 30–60 seconds on this
                  page
                </label>
              )}
            </>
          )}
          {view === "markets" && (
            <Markets
              initial={features.markets ? "EUR" : "SP500"}
              available={features.markets}
              dark
            />
          )}
          {view === "portfolios" && <PlanList plans={catalog} inside />}
          {view === "invest" && plan && (
            <div className="two">
              <Detail p={plan} inside />
              {features.readOnlyFinance ? (
                <section className="panel stack">
                  <h2>Explore this portfolio</h2>
                  <p>
                    Orders and transfers are disabled. Use the calculator to
                    explore hypothetical outcomes without committing funds.
                  </p>
                  <Button asChild>
                    <Link href={"/calculator?plan=" + plan.id}>
                      Calculate projections
                    </Link>
                  </Button>
                </section>
              ) : (
                <Order a={a} plan={plan} kind="investment" />
              )}
            </div>
          )}
          {view === "investments" && <Holdings a={a} />}
          {view === "wallet" && (
            <div className="panel">
              <h3>Wallet cash</h3>
              <dl>
                {[
                  ["Settled cash", a.cash],
                  [
                    "Pending deposits",
                    a.transactions
                      .filter(
                        (t) => t.kind === "deposit" && t.status === "pending",
                      )
                      .reduce((s, x) => s + x.amount, 0),
                  ],
                  ["Withdrawal holds", a.held],
                  ["Available", a.cash - a.held],
                ].map(([name, n]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{hide ? "••••" : dollars(+n)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {["wallet", "transactions"].includes(view) && (
            <Transactions a={a} hide={hide} />
          )}
          {["deposit", "withdraw"].includes(view) &&
            (features.readOnlyFinance ? (
              <section className="panel stack">
                <h2>Transfers disabled</h2>
                <p>No money can be sent or received in this sandbox.</p>
                <Link href="/dashboard/wallet">View wallet →</Link>
              </section>
            ) : (
              <Order
                a={a}
                kind={view === "deposit" ? "deposit" : "withdrawal"}
              />
            ))}
          {view === "support" && (
            <Tickets {...a} id={p.id} uploads={features.uploads} />
          )}
          {view === "notifications" && (
            <section className="panel stack">
              {a.notices.map((n) => (
                <div key={n.id} className="between">
                  <div>
                    <h3>
                      {n.kind}
                      {n.seen ? "" : " · New"}
                    </h3>
                    <p>{n.body}</p>
                    <small>{dateAt(n.at, p.locale, p.timezone)}</small>
                  </div>
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() =>
                      run({ action: "read", id: n.id, seen: !n.seen })
                    }
                  >
                    Mark {n.seen ? "unread" : "read"}
                  </Button>
                </div>
              ))}
              {!a.notices.length && <Empty>No notifications yet.</Empty>}
            </section>
          )}
          {view === "settings" && <Preferences a={a} features={features} />}
          {view === "security" && (
            <div className="two">
              <div className="panel stack">
                <h3>Account access</h3>
                {p.synthetic ? (
                  <p>
                    Practice accounts are temporary. Use a dedicated verified
                    account for MFA and recovery.
                  </p>
                ) : (
                  <>
                    <StepUp />
                    {features.passkey && <Passkey register />}
                    {features.sms && <StepUp phone />}
                    <Link href="/recover">Reset password</Link>
                  </>
                )}
                <Button onClick={() => signout(true)}>
                  Revoke all sessions
                </Button>
              </div>
              <div className="panel stack">
                <h3>Recent sign-ins · {p.timezone}</h3>
                {a.logins.map((l) => (
                  <p key={l.at}>{dateAt(l.at, p.locale, p.timezone)}</p>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
      {view !== "support" && <SupportWidget signed />}
    </div>
  );
}
