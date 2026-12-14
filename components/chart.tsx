"use client";
import { useEffect, useState, useRef } from "react";
import { ranges, type Bar } from "@/lib/instruments";
import type { Point } from "@/lib/domain";
import { Skeleton } from "./ui/skeleton";
export function Chart({
  points,
  bars,
  dark = false,
  unit = "",
  initial = "1Y",
  precision = 2,
}: {
  points: Point[];
  bars?: Bar[];
  dark?: boolean;
  unit?: string;
  initial?: string;
  precision?: number;
}) {
  const [range, set] = useState(initial),
    [candles, style] = useState(false),
    [hover, show] = useState(""),
    [loaded, ready] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let disposed = false,
      remove = () => {};
    import("lightweight-charts").then(
      ({
        createChart,
        AreaSeries,
        CandlestickSeries,
        ColorType,
        LineStyle,
      }) => {
        if (!ref.current || disposed || !points.length) return;
        const chart = createChart(ref.current, {
          autoSize: true,
          layout: {
            background: { type: ColorType.Solid, color: "transparent" },
            textColor: dark ? "#bbc6cb" : "#506073",
            fontSize: 12,
          },
          grid: {
            vertLines: { visible: false },
            horzLines: { color: dark ? "#2a3239" : "#e9edf1" },
          },
          rightPriceScale: { borderVisible: false },
          timeScale: {
            borderVisible: false,
            fixLeftEdge: true,
            fixRightEdge: true,
          },
          handleScroll: false,
          handleScale: false,
        });
        const last = Date.parse(points.at(-1)![0]),
          days = [1, 7, 31, 92, 183, 366, 1827, Infinity][
            ranges.indexOf(range)
          ];
        const start =
          range === "1D"
            ? Math.max(0, points.length - 2)
            : Math.max(
                0,
                Math.min(
                  points.length - 2,
                  points.findIndex(
                    (p) => Date.parse(p[0]) >= last - days * 86400000,
                  ),
                ),
              );
        const color = dark ? "#14d39b" : "#164874",
          opts = {
            priceLineStyle: LineStyle.Dotted,
            priceLineVisible: false,
            priceFormat: {
              type: "price" as const,
              precision,
              minMove: 10 ** -precision,
            },
          };
        if (candles && bars)
          chart.addSeries(CandlestickSeries, opts).setData(bars.slice(start));
        else
          chart
            .addSeries(AreaSeries, {
              ...opts,
              lineColor: color,
              lineWidth: 2,
              topColor: dark ? "#0ace904d" : "#275e942e",
              bottomColor: dark ? "#0ace9000" : "#275e9400",
            })
            .setData(
              points.slice(start).map(([time, value]) => ({ time, value })),
            );
        chart.timeScale().fitContent();
        chart
          .timeScale()
          .subscribeSizeChange(() => chart.timeScale().fitContent());
        chart.subscribeCrosshairMove((e) => {
          const i = (e.logical ?? -1) as number,
            p = points[i + start],
            bar = bars?.[i + start];
          show(
            e.time && p
              ? p[0] +
                  " · " +
                  (candles && bar
                    ? "O " +
                      bar.open +
                      "  H " +
                      bar.high +
                      "  L " +
                      bar.low +
                      "  C " +
                      bar.close +
                      (bar.volume ? "  Vol " + bar.volume : "")
                    : unit + p[1].toFixed(precision))
              : "",
          );
        });
        remove = () => chart.remove();
        ready(true);
      },
    );
    return () => {
      disposed = true;
      remove();
    };
  }, [points, bars, range, candles, dark, unit, precision]);
  if (!points.length) return <p>No valuations recorded yet.</p>;
  return (
    <div className="graph">
      <div className="switches">
        {ranges.map((x) => (
          <button key={x} aria-pressed={range === x} onClick={() => set(x)}>
            {x}
          </button>
        ))}
        {bars && (
          <button onClick={() => style(!candles)}>
            {candles ? "Line" : "Candles"}
          </button>
        )}
      </div>
      <div
        className="plot"
        role="group"
        aria-label={"Chart ending " + points.at(-1)?.join(" at ")}
      >
        {!loaded && <Skeleton className="absolute inset-0" />}
        <div ref={ref} className="absolute inset-0" />
      </div>
      <small>
        {hover ||
          "Latest · " +
            points.at(-1)![0] +
            " · " +
            unit +
            points.at(-1)![1].toFixed(precision)}
      </small>
    </div>
  );
}
