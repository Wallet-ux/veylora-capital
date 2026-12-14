"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronsUpDown,
  Globe,
  Layers,
  TrendingUp,
  ChartNoAxesCombined,
  Crown,
  Diamond,
  Landmark,
  Shield,
  Compass,
  Gem,
} from "lucide-react";
import {
  assets,
  colors,
  risks,
  type Plan,
  type Point,
  dollars,
} from "@/lib/domain";
import { useMoney, Select } from "./common";
import { Button } from "./ui/button";
import { Chart } from "./chart";
const icons = [
  Globe,
  Layers,
  TrendingUp,
  ChartNoAxesCombined,
  Compass,
  Crown,
  Landmark,
  Gem,
  Diamond,
  Shield,
];
export function Allocation({
  weights,
  small = false,
  dark = false,
  center = "",
}: {
  weights: number[];
  small?: boolean;
  dark?: boolean;
  center?: string;
}) {
  const [active, focus] = useState(-1);
  const palette = dark
    ? ["#11c594", "#4083ff", "#9562e9", "#a6a5a1", "#f5b947"]
    : colors;

  return (
    <div className={small ? "allocation miniature" : "allocation"}>
      <div className="donut">
        <svg viewBox="0 0 100 100" aria-label="Portfolio allocation" role="img">
          {weights.map((v, i) => {
            const d = weights.slice(0, i).reduce((s, w) => s + w, 0);
            return (
              <circle
                key={i}
                cx="50"
                cy="50"
                r="40"
                pathLength={100}
                fill="none"
                stroke={palette[i]}
                strokeWidth={active === i ? 20 : 17}
                strokeDasharray={
                  Math.max(0, v - 0.4) + " " + (100 - Math.max(0, v - 0.4))
                }
                strokeDashoffset={-d}
                transform="rotate(-90 50 50)"
                onMouseEnter={() => focus(i)}
                onMouseLeave={() => focus(-1)}
              />
            );
          })}
        </svg>
        {!small && (
          <b>
            {active < 0 ? center || "100%" : weights[active].toFixed(1) + "%"}
          </b>
        )}
      </div>
      <div>
        {weights.map((v, i) =>
          small ? (
            <div key={i} className="legendLine">
              <i style={{ background: palette[i] }} />
              {assets[i]}
              <span>{+v.toFixed(1)}%</span>
            </div>
          ) : (
            <button
              key={i}
              aria-pressed={active === i}
              onClick={() => focus(active === i ? -1 : i)}
              onFocus={() => focus(i)}
              onBlur={() => focus(-1)}
            >
              <i style={{ background: palette[i] }} />
              {assets[i]}
              <span>{+v.toFixed(1)}%</span>
            </button>
          ),
        )}
      </div>
    </div>
  );
}
export function PlanList({
  plans,
  home = false,
  inside = false,
}: {
  plans: Plan[];
  home?: boolean;
  inside?: boolean;
}) {
  const [sort, set] =
      useState<
        keyof Pick<Plan, "name" | "minimum" | "risk" | "horizon" | "id">
      >("id"),
    [dir, flip] = useState(1);
  const { money, rates } = useMoney();
  function head(label: string, k: typeof sort) {
    return (
      <button
        onClick={() => {
          set(k);
          flip(sort === k ? -dir : 1);
        }}
      >
        {label}
        <ChevronsUpDown />
      </button>
    );
  }
  return (
    <section className="stack">
      <div className="between">
        {home ? <h2>Investment portfolios</h2> : <h2>Choose a portfolio</h2>}
        <Link className="gold" href="/compare">
          Compare plans <ArrowRight />
        </Link>
      </div>
      <div className="planRows">
        <div className="planRow captions">
          {head("Portfolio", "name")}
          <span>Allocation</span>
          {head("Horizon", "horizon")}
          {head("Risk level", "risk")}
          {head("Minimum investment", "minimum")}
        </div>
        {[...plans]
          .sort(
            (a, b) =>
              dir *
              (sort === "name"
                ? a.name.localeCompare(b.name)
                : a[sort] - b[sort]),
          )
          .slice(0, home ? 4 : 10)
          .map((p) => {
            const Icon = icons[p.id - 1] || Globe;
            return (
              <div key={p.id} className="planRow">
                <div className="planName">
                  <Icon />
                  <div>
                    <h3>{p.name}</h3>
                    <p>{p.objective}</p>
                  </div>
                </div>
                <Allocation small weights={p.weights} />
                <span>{p.horizon}+ years</span>
                <div className="risk">
                  <div>
                    {[1, 2, 3, 4, 5].map((v) => (
                      <i key={v} className={p.risk >= v ? "filled" : ""} />
                    ))}
                  </div>
                  {risks[p.risk]}
                </div>
                <strong>{money(p.minimum, true)}</strong>
                <Button asChild>
                  <Link
                    href={
                      (inside ? "/dashboard/invest/" : "/portfolios/") + p.id
                    }
                  >
                    {p.available ? "View plan" : "Paused"} <ArrowRight />
                  </Link>
                </Button>
              </div>
            );
          })}
      </div>
      <small>
        USD minimums · Display conversions use ECB reference rates via
        Frankfurter, {rates.date}. All plans are illustrative.
      </small>
      {home && (
        <Link className="gold" href="/portfolios">
          View all portfolios <ArrowRight />
        </Link>
      )}
    </section>
  );
}
export function Detail({ p, inside = false }: { p: Plan; inside?: boolean }) {
  const { rates, money } = useMoney();
  return (
    <article className="panel stack">
      <div className="between">
        <h2>{p.name}</h2>
        <span>{p.available ? "Model portfolio" : "Paused"}</span>
      </div>
      <p>{p.objective}</p>
      <Allocation weights={p.weights} />
      <dl>
        {[
          ["Minimum", money(p.minimum, true)],
          [
            "USD · EUR · GBP",
            [
              dollars(p.minimum),
              ...(["EUR", "GBP"] as const).map((k) =>
                ((p.minimum * rates[k]) / 100).toLocaleString("en-GB", {
                  style: "currency",
                  currency: k,
                }),
              ),
            ].join(" · "),
          ],
          ["Risk", risks[p.risk]],
          ["Suggested horizon", p.horizon + "+ years"],
          ["Illustrative annual fee", p.fee_bps / 100 + "%"],
          ["Assumed gross return", p.projection_bps / 100 + "% per year"],
        ].map(([a, b]) => (
          <div key={a}>
            <dt>{a}</dt>
            <dd>{b}</dd>
          </div>
        ))}
      </dl>
      <small>
        ECB reference rates · {rates.date}. Returns are hypothetical and can be
        negative. Equities, property and metals may decline together. Rising
        rates can reduce bond values. Currency movements can amplify losses.
      </small>
      <p>
        Full redemption at the latest simulated valuation. Withdrawal requests
        require review. No live orders.
      </p>
      {!inside && (
        <div className="actions">
          <Button asChild>
            <Link href={"/performance?plan=" + p.id}>View simulation</Link>
          </Button>
          <Link href={"/calculator?plan=" + p.id}>Calculate growth →</Link>
        </div>
      )}
    </article>
  );
}
export function Compare({ plans }: { plans: Plan[] }) {
  const [pair, set] = useState([1, 4]);
  return (
    <div className="two">
      {pair.map((id, i) => (
        <div key={i} className="stack">
          <Select
            label={"Portfolio " + (i + 1)}
            value={id}
            onChange={(e) =>
              set(pair.map((x, j) => (j === i ? +e.target.value : x)))
            }
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id} disabled={pair[1 - i] === p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Detail p={plans.find((p) => p.id === id)!} />
        </div>
      ))}
    </div>
  );
}
export function Performance({ p, points }: { p: Plan; points: Point[] }) {
  return (
    <div className="panel stack">
      <div className="between">
        <h2>Portfolio performance</h2>
        <Link className="gold" href="/portfolios">
          {p.name} ↗
        </Link>
      </div>
      <p>
        Simulated unit values in USD · Illustrative history only. These figures
        do not represent investment results or predict future returns.
      </p>
      <Chart points={points} unit="$" precision={4} />
    </div>
  );
}
