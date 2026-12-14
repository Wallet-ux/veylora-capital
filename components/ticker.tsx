"use client";
import Link from "next/link";
import { useId } from "react";
import {
  type Series,
  instruments,
  delta,
  formatPrice,
} from "@/lib/instruments";
export function Spark({ s }: { s: Series }) {
  const id = useId(),
    vals = s.points.map((p) => p[1]),
    min = Math.min(...vals),
    range = Math.max(...vals) - min || 1;
  const d = vals
    .map(
      (v, i) =>
        (i ? "L" : "M") +
        (i * 95) / (vals.length - 1) +
        " " +
        (30 - (27 * (v - min)) / range),
    )
    .join(" ");
  return (
    <svg viewBox="0 0 96 36" aria-hidden className="spark">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".16" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + " L95 36 L0 36 Z"} fill={"url(#" + id + ")"} />
      <path d={d} stroke="currentColor" strokeWidth="1.6" fill="none" />
    </svg>
  );
}
export function Ticker({ quotes }: { quotes: Series[] }) {
  if (!quotes.length)
    return (
      <div className="ticker">
        <Link href="/markets">
          Market history unavailable · View market sources
        </Link>
      </div>
    );
  return (
    <section className="ticker" aria-label="Latest historical observations">
      <div>
        {quotes.map((s) => {
          const diff = delta(s.points),
            last = s.points.at(-1)!;
          return (
            <Link
              key={s.key}
              className="quote"
              href={"/markets?symbol=" + s.key}
              title={s.source + " · " + last[0]}
            >
              <div>
                <b>{instruments[s.key]}</b>
                <strong>{formatPrice(s.key, last[1])}</strong>
              </div>
              <span className={diff >= 0 ? "up" : "down"}>
                {diff >= 0 ? "▲ +" : "▼ "}
                {diff.toFixed(2)}%<Spark s={s} />
              </span>
            </Link>
          );
        })}
      </div>
      <Link className="quoteDate" href="/markets">
        As of
        <br />
        {[...new Set(quotes.map((s) => s.points.at(-1)![0]))]
          .sort()
          .map((d) =>
            new Date(d + "T12:00Z").toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            }),
          )
          .join(" / ")}
      </Link>
    </section>
  );
}
