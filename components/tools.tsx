"use client";
import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { dollars, project, type Plan, type Point } from "@/lib/domain";
import {
  type Series,
  delta,
  digits,
  formatPrice,
  instruments,
} from "@/lib/instruments";
import { Select, TextField } from "./common";
import { Chart } from "./chart";
import { Skeleton } from "./ui/skeleton";
export function Calculator({ p }: { p: Plan }) {
  const [v, set] = useState([
    p.minimum / 100,
    100,
    10,
    p.projection_bps / 100,
    12,
    p.fee_bps / 100,
  ]);
  const [initial, monthly, years, rate, freq, fee] = v;
  const year = new Date().getFullYear();
  const bounds = [
    [300, 10000000],
    [0, 100000],
    [1, 50],
    [-50, 30],
    [1, 12],
    [0, 10],
  ];
  const valid =
    v.every((n, i) => n >= bounds[i][0] && n <= bounds[i][1]) &&
    Number.isInteger(years);
  const run = (r: number) =>
    project(initial, monthly, valid ? years : 1, valid ? r : 0, freq, fee);
  const mid = run(rate),
    fmt = (n: number) => dollars(Math.round(n * 100));
  function change(i: number, n: number) {
    set(v.map((x, j) => (j === i ? n : x)));
  }
  return (
    <div className="split">
      <div className="panel stack">
        <h3>Planning assumptions</h3>
        {[
          "Initial investment (USD)",
          "Monthly contribution (USD)",
          "Duration in years",
          "Assumed annual return (%)",
          "Compounding",
          "Annual fee (%)",
        ].map((label, i) =>
          i === 4 ? (
            <Select
              key={i}
              label={label}
              value={freq}
              onChange={(e) => change(i, +e.target.value)}
            >
              {["Annual", "Semiannual", "Quarterly", "Monthly"].map(
                (name, j) => (
                  <option key={name} value={[1, 2, 4, 12][j]}>
                    {name}
                  </option>
                ),
              )}
            </Select>
          ) : (
            <TextField
              key={i}
              label={label}
              type="number"
              min={bounds[i][0]}
              max={bounds[i][1]}
              step={i === 2 ? 1 : 0.01}
              value={Number.isNaN(v[i]) ? "" : v[i]}
              onChange={(e) => change(i, e.target.valueAsNumber)}
            />
          ),
        )}
      </div>
      <div className="panel stack">
        {valid ? (
          <>
            <h3>Estimated future value</h3>
            <h2>{fmt(mid.value)}</h2>
            <Chart
              unit="$"
              initial="ALL"
              points={mid.series.map(
                (x, i) => [year + i + "-01-01", x] as Point,
              )}
            />
            <dl>
              {[
                ["Capital contributed", mid.contributed],
                ["Estimated growth", mid.growth],
                [
                  "Optimistic (" + (rate + 3).toFixed(2) + "%)",
                  run(rate + 3).value,
                ],
                ["Moderate (" + rate + "%)", mid.value],
                [
                  "Downside (" + Math.min(-5, rate - 3) + "%)",
                  run(Math.min(-5, rate - 3)).value,
                ],
              ].map(([k, n]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{fmt(+n)}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p role="alert">
            Enter a minimum of $300, a whole duration of 1–50 years and values
            within the indicated limits.
          </p>
        )}
        <small>
          Hypothetical projection with end-of-month contributions. The annual
          fee reduces the nominal rate before compounding. Taxes and inflation
          are excluded. You could lose money.
        </small>
      </div>
    </div>
  );
}
export function Markets({
  initial,
  dark = false,
  available,
}: {
  initial: string;
  dark?: boolean;
  available?: string[];
}) {
  const [key, set] = useState(initial),
    [s, update] = useState<Series | null>(),
    [filter, search] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/markets?symbol=" + key, { signal: controller.signal })
      .then((r) => r.json())
      .then(update)
      .catch(() => {
        if (!controller.signal.aborted) update(null);
      });
    return () => controller.abort();
  }, [key]);
  const list = useMemo(
    () =>
      Object.entries(instruments).filter(
        ([id, name]) =>
          (!available || available.includes(id)) &&
          name.toLowerCase().includes(filter.toLowerCase()),
      ),
    [filter, available],
  );
  return (
    <div className="split">
      <div className="panel stack">
        <TextField
          label="Search markets"
          type="search"
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
        <div className="marketList">
          {list.map(([k, name]) => (
            <button
              key={k}
              aria-pressed={k === key}
              onClick={() => {
                if (k !== key) {
                  set(k);
                  update(undefined);
                }
              }}
            >
              {name}
            </button>
          ))}
          {!list.length && <p>No matching markets.</p>}
        </div>
      </div>
      <section className="panel stack">
        <h2>{instruments[key]}</h2>
        {s === undefined ? (
          <Skeleton className="h-72" />
        ) : s ? (
          <>
            <div className="actions">
              <h2>{formatPrice(key, s.points.at(-1)![1])}</h2>
              <b className={delta(s.points) >= 0 ? "up" : "down"}>
                {delta(s.points).toFixed(2)}% vs prior observation
              </b>
            </div>
            <Chart
              key={key}
              points={s.points}
              bars={s.bars}
              dark={dark}
              precision={digits(key)}
            />
            <p>
              <a
                className="gold"
                href={s.link}
                rel="noreferrer"
                target="_blank"
              >
                {s.source} ↗
              </a>{" "}
              · As of {s.points.at(-1)![0]}
            </p>
            <small>
              Historical observations. 1D compares the last two observations.
              ALL shows available history.{" "}
              {available
                ? "Reference rates are indicative and may be delayed."
                : "Commodity references are USD per troy ounce. Yields are annual percentages."}
            </small>
          </>
        ) : (
          <p>
            The authorized feed for this instrument is unavailable. Choose
            another market to view recorded observations.
          </p>
        )}
        <Link className="gold" href="/risk">
          Understand market risk →
        </Link>
      </section>
    </div>
  );
}
