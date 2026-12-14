export const instruments: Record<string, string> = {
  SP500: "S&P 500",
  NASDAQ100: "Nasdaq 100",
  FTSE: "FTSE 100",
  DJIA: "Dow Jones",
  XAU: "Gold",
  EUR: "EUR/USD",
  RUT: "Russell 2000",
  DGS10: "US 10Y yield",
  VNQ: "US REITs",
  SX5E: "EURO STOXX 50",
  DAX: "DAX",
  CAC: "CAC 40",
  SXXP: "STOXX Europe 600",
  IRLTLT01DEM156N: "German 10Y yield",
  XAG: "Silver",
  VT: "Global ETF",
  VEU: "International equities",
  REET: "Global REITs",
  GBP: "GBP/USD",
  EURGBP: "EUR/GBP",
  EURCHF: "EUR/CHF",
  EURJPY: "EUR/JPY",
  EURCAD: "EUR/CAD",
};
export const publicFx = ["EUR", "EURGBP", "EURCHF", "EURJPY", "EURCAD"];
export const ranges = ["1D", "1W", "1M", "3M", "6M", "1Y", "5Y", "ALL"];
export type Bar = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};
export type Series = {
  key: string;
  source: string;
  link: string;
  points: [string, number][];
  bars?: Bar[];
  state?: string;
};
export type Rates = { USD: number; EUR: number; GBP: number; date: string };
export function digits(key: string) {
  return key === "EURJPY" ? 2 : publicFx.includes(key) || key === "GBP" ? 4 : 2;
}
export function formatPrice(key: string, n: number) {
  return (
    n.toLocaleString("en-US", {
      minimumFractionDigits: digits(key),
      maximumFractionDigits: digits(key),
    }) + (key === "DGS10" || key === "IRLTLT01DEM156N" ? "%" : "")
  );
}
export function delta(pts: [string, number][]) {
  const a = pts.at(-2)?.[1],
    b = pts.at(-1)?.[1];
  return a && b != null ? ((b - a) / Math.abs(a)) * 100 : 0;
}
