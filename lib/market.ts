import "server-only";
import { readFile } from "node:fs/promises";
import { history, fx, symbols, eurHistory } from "./history.mjs";
import { publicPreview } from "./release";
import snapshot from "./ecb.json";
import { publicFx } from "./instruments";
import type { Series, Rates } from "./instruments";
import { instruments } from "./instruments";
import { z } from "zod";
import { local } from "./database";
const mem = new Map<string, { data: Promise<Series | null>; until: number }>();
type Fixing = [string, number, number, number, number, number];
const saved = snapshot as Fixing[];
let fixingCache: { until: number; result: Promise<Fixing[]> } | undefined;
function fixings() {
  if (!fixingCache || fixingCache.until < Date.now()) {
    const start = saved.at(-1)![0];
    const result = eurHistory(start)
      .then((rows) => saved.concat(rows.filter((row) => row[0] > start)))
      .catch(() => saved);
    fixingCache = { result, until: Date.now() + 3600000 };
  }
  return fixingCache.result;
}
export function publicSymbols() {
  return Object.keys(instruments).filter(
    (k) =>
      publicFx.includes(k) ||
      !!(process.env.TWELVE_DATA_KEY && process.env["TD_" + k]) ||
      (process.env.REFERENCE_FEEDS === "approved" && symbols.includes(k)),
  );
}
const candle = z.object({
  datetime: z.iso.date(),
  open: z.coerce.number(),
  high: z.coerce.number(),
  low: z.coerce.number(),
  close: z.coerce.number(),
  volume: z.coerce.number().optional(),
});
async function loadSeries(key: string): Promise<Series | null> {
  if (!Object.hasOwn(instruments, key)) return null;
  const column = publicFx.indexOf(key) + 1;
  if (column && (publicPreview || column > 1)) {
    const data = await fixings();
    return {
      key,
      source: "European Central Bank via Frankfurter",
      link: "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
      points: data.map((row) => [row[0], Number(row[column])]),
    };
  }
  const api = process.env.TWELVE_DATA_KEY;
  const symbol = process.env["TD_" + key];
  if (api && symbol) {
    try {
      const r = await fetch(
        "https://api.twelvedata.com/time_series?interval=1day&outputsize=5000&symbol=" +
          encodeURIComponent(symbol),
        {
          headers: { Authorization: "apikey " + api },
          redirect: "error",
          signal: AbortSignal.timeout(6000),
        },
      );
      const bars = z
        .array(candle)
        .min(2)
        .parse((await r.json()).values)
        .reverse()
        .map(({ datetime, ...b }) => ({ ...b, time: datetime }));
      if (
        bars.every(
          (x, i) =>
            x.low <= Math.min(x.open, x.close) &&
            x.high >= Math.max(x.open, x.close) &&
            (!i || bars[i - 1].time < x.time),
        )
      )
        return {
          key,
          bars,
          points: bars.map((x) => [x.time, x.close]),
          source: "Twelve Data · daily",
          link: "https://twelvedata.com",
        };
    } catch {}
  }
  if (
    !symbols.includes(key) ||
    (!local && process.env.REFERENCE_FEEDS !== "approved")
  )
    return null;
  const metal = ["XAU", "XAG"].includes(key),
    ff = metal || ["EUR", "GBP"].includes(key);
  const ref = {
    key,
    source: ff
      ? metal
        ? "Frankfurter · reference"
        : "ECB via Frankfurter"
      : "FRED · historical",
    link: ff
      ? "https://frankfurter.dev"
      : "https://fred.stlouisfed.org/series/" + key,
  };
  if (local)
    try {
      const pts = z
        .array(z.tuple([z.iso.date(), z.number()]))
        .min(2)
        .parse(
          JSON.parse(
            await readFile(
              process.cwd() + "/.sandbox/" + key + ".json",
              "utf8",
            ),
          ),
        );
      if (Date.now() - Date.parse(pts.at(-1)![0]) < 4 * 86400000)
        return { ...ref, points: pts };
      try {
        return { ...ref, points: await history(key) };
      } catch {
        return { ...ref, points: pts };
      }
    } catch {}
  try {
    return { ...ref, points: await history(key) };
  } catch {
    return null;
  }
}
export async function series(key: string) {
  const cached = mem.get(key);
  if (cached && cached.until > Date.now()) return cached.data;
  const data = loadSeries(key);
  mem.set(key, { data, until: Date.now() + 900000 });
  return data;
}
export async function ticker() {
  if (publicPreview) {
    const allowed = publicSymbols();
    const keys = [
      ...new Set(
        ["SP500", "NASDAQ100", "FTSE", "DJIA", "XAU", ...publicFx].filter((k) =>
          allowed.includes(k),
        ),
      ),
    ];
    const quotes = await Promise.all(keys.map(series));
    return quotes
      .filter((s): s is Series => !!s)
      .slice(0, 5)
      .map(({ points, key, link, source }) => ({
        points: points.slice(-40),
        key,
        link,
        source,
      }));
  }
  const quotes = await Promise.all(
    ["SP500", "NASDAQ100", "FTSE", "XAU", "EUR", "DJIA"].map(series),
  );
  const valid = quotes.filter((s): s is Series => !!s);
  if (!quotes[2] && quotes[5]) valid.splice(2, 0, ...valid.splice(-1));
  return valid.slice(0, 5).map(({ points, key, link, source }) => ({
    points: points.slice(-40),
    key,
    link,
    source,
  }));
}
let reference: { at: number; rates: Rates } | undefined;
export async function rates() {
  if (publicPreview) {
    const [date, usd, gbp] = (await fixings()).at(-1)!;
    return { USD: 1, EUR: 1 / usd, GBP: gbp / usd, date };
  }
  if (reference && Date.now() - reference.at < 3600000) return reference.rates;
  try {
    reference = {
      rates: await Promise.race([
        fx(),
        new Promise<never>((_, reject) => setTimeout(reject, 2200)),
      ]),
      at: Date.now(),
    };
    return reference.rates;
  } catch {
    return (
      reference?.rates ?? {
        USD: 1,
        EUR: 0.92421,
        GBP: 0.77177,
        date: "2026-12-11",
      }
    );
  }
}
export async function headlines() {
  if (!process.env.FINNHUB_KEY) return [];
  try {
    const r = await fetch("https://finnhub.io/api/v1/news?category=general", {
      headers: { "X-Finnhub-Token": process.env.FINNHUB_KEY },
      redirect: "error",
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 900 },
    });
    return z
      .array(
        z.object({
          headline: z.string(),
          source: z.string(),
          url: z.url({ protocol: /^https$/ }),
          datetime: z.number(),
        }),
      )
      .parse(await r.json())
      .slice(0, 5);
  } catch {
    return [];
  }
}
