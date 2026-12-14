// Only these provider identifiers are permitted. Never proxy client URLs.
export const symbols = [
  "SP500",
  "NASDAQ100",
  "DJIA",
  "DGS10",
  "XAU",
  "XAG",
  "EUR",
  "GBP",
  "IRLTLT01DEM156N",
];
async function get(url) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    redirect: "error",
  });
  if (!r.ok) throw Error("Market source unavailable");
  return r;
}
export async function history(key) {
  if (!symbols.includes(key)) throw Error("Unknown instrument");
  let pts;
  if (["EUR", "GBP", "XAU", "XAG"].includes(key)) {
    const rates = await (
      await get(
        "https://api.frankfurter.dev/v2/rates?from=2016-01-01&base=" +
          key +
          "&quotes=USD" +
          (["EUR", "GBP"].includes(key) ? "&providers=ECB" : ""),
      )
    ).json();
    pts = rates
      .filter((x) => x.quote === "USD" && x.base === key)
      .map((x) => [x.date, x.rate]);
  } else {
    const csv = await (
      await get("https://fred.stlouisfed.org/graph/fredgraph.csv?id=" + key)
    ).text();
    const [header, ...lines] = csv.trim().split(/\r?\n/);
    if (!header.endsWith("," + key)) throw Error("Unexpected source");
    pts = lines
      .map((l) => l.split(","))
      .filter(([, v]) => v !== "" && v !== ".")
      .map(([day, v]) => [day, Number(v)]);
  }
  if (
    pts.length < 2 ||
    pts.some(
      ([day, v], i) =>
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        !Number.isFinite(v) ||
        day > new Date().toISOString().slice(0, 10) ||
        (i && day <= pts[i - 1][0]),
    )
  )
    throw Error("Invalid series");
  return pts;
}
export async function fx() {
  const data = await (
    await get(
      "https://api.frankfurter.dev/v2/rates?base=USD&quotes=EUR,GBP&providers=ECB",
    )
  ).json();
  const find = (key) =>
    data.find(
      (x) => x.base === "USD" && x.quote === key && x.rate > 0 && x.rate < 10,
    );
  const eur = find("EUR"),
    gbp = find("GBP");
  if (
    !eur ||
    !gbp ||
    eur.date !== gbp.date ||
    !/^\d{4}-\d{2}-\d{2}$/.test(eur.date)
  )
    throw Error("Reference rate unavailable");
  return { USD: 1, EUR: eur.rate, GBP: gbp.rate, date: eur.date };
}

// One base and one fixing per day. Keep the five ECB quotes aligned.
export async function eurHistory(from) {
  const quotes = ["USD", "GBP", "CHF", "JPY", "CAD"];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw Error("Invalid date");
  const url =
    "https://api.frankfurter.dev/v2/rates?base=EUR&quotes=" +
    quotes.join(",") +
    "&providers=ECB&from=" +
    from;
  const r = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  if (!r.ok) throw Error("ECB series unavailable");
  const series = new Map();
  const today = new Date().toISOString().slice(0, 10);
  for (const item of await r.json()) {
    if (
      item.base !== "EUR" ||
      !quotes.includes(item.quote) ||
      !Number.isFinite(item.rate) ||
      item.rate <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
      item.date > today ||
      item.date < from
    )
      continue;
    if (!series.has(item.date)) series.set(item.date, new Map());
    series.get(item.date).set(item.quote, item.rate);
  }
  return [...series.keys()]
    .sort()
    .filter((day) => series.get(day).size === quotes.length)
    .map((day) => [day, ...quotes.map((q) => series.get(day).get(q))]);
}
