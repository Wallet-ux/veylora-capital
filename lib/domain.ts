export const assets = ["Equities", "ETFs", "Real estate", "Metals", "Bonds"];
export const colors = ["#112844", "#bb9554", "#6685a9", "#a5b2c0", "#e2d2b3"];
export const regions =
  "US GB AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS NO LI CH".split(
    " ",
  );
export const locales = ["en-US", "en-GB", "de-DE", "fr-FR", "es-ES", "it-IT"];
export const rails = [
  "ACH",
  "US wire",
  "SEPA",
  "Faster Payments",
  "SWIFT",
] as const;
export const banks = (country: string) =>
  rails.filter(
    (r) =>
      r === "SWIFT" ||
      (country === "US"
        ? r === "ACH" || r === "US wire"
        : r === "SEPA" || (country === "GB" && r === "Faster Payments")),
  );
export const risks = [
  "",
  "Lower",
  "Lower–moderate",
  "Moderate",
  "Higher",
  "High",
];
export const paths = {
  portfolios: "Investment portfolios",
  plans: "Investment plans",
  compare: "Compare plans",
  markets: "Market intelligence",
  performance: "Portfolio performance",
  calculator: "Investment calculator",
  about: "About Veylora Capital",
  "how-it-works": "How it works",
  risk: "Risk disclosures",
  faq: "Frequently asked questions",
  support: "Customer support",
  contact: "Contact us",
  privacy: "Privacy policy",
  terms: "Terms and conditions",
  "withdrawal-policy": "Withdrawal policy",
  security: "Security",
  login: "Log in",
  register: "Create your account",
  recover: "Account recovery",
  reset: "Reset password",
  onboarding: "Complete your profile",
  verify: "Two-factor authentication",
  "admin-login": "Administrator sign in",
};
export type Plan = {
  id: number;
  name: string;
  minimum: number;
  risk: number;
  objective: string;
  horizon: number;
  fee_bps: number;
  projection_bps: number;
  available: boolean;
  weights: number[];
};
export type Point = [string, number];
export type Profile = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  country: string;
  username: string;
  suitability: number;
  locale: string;
  timezone: string;
  synthetic: boolean;
  market_alerts: boolean;
  email_alerts: boolean;
};
export type Tx = {
  id: string;
  kind: string;
  amount: number;
  status: string;
  at: string;
  rail?: string;
};
export type Holding = {
  id: string;
  plan_id: number;
  name: string;
  amount: number;
  value: number;
  closed: boolean;
  allocation: number[];
  at: string;
};
export type Notice = {
  id: string;
  kind: string;
  body: string;
  at: string;
  seen: boolean;
};
export type Ticket = {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  at: string;
  status: string;
  assigned: string | null;
  priority: string;
};
export type Message = {
  id: string;
  ticket: string;
  author: string;
  body: string;
  at: string;
  internal: boolean;
  file: string | null;
};
export type Account = {
  profile: Profile;
  cash: number;
  held: number;
  holdings: Holding[];
  transactions: Tx[];
  notices: Notice[];
  tickets: Ticket[];
  messages: Message[];
  verification: string;
  history: Point[];
  logins: { at: string }[];
};
export type Row = Record<string, string>;
export type Admin = {
  role: string;
  permissions: string[];
  users: Row[];
  money: Row[];
  audit: Row[];
  alerts: Row[];
  metrics: Row;
  tickets: Ticket[];
  messages: Message[];
  id: string;
};
export function cents(value: string) {
  if (value.length > 9 || !/^\d{1,6}$|^\d{1,6}\.\d{1,2}$/.test(value)) return 0;
  const [a, b = ""] = value.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
}
export function project(
  initial: number,
  monthly: number,
  years: number,
  rate: number,
  frequency: number,
  fee: number,
) {
  const monthlyFactor =
    (1 + (rate - fee) / 100 / frequency) ** (frequency / 12);
  let value = initial;
  const series = [initial];
  for (let i = 1; i <= years * 12; i++) {
    value = value * monthlyFactor + monthly;
    if (i % 12 === 0) series.push(value);
  }
  const contributed = initial + monthly * 12 * years;
  return { series, value, contributed, growth: value - contributed };
}
export function dateAt(s: string, locale = "en-US", timeZone = "UTC") {
  return new Date(s).toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });
}
export function dollars(n: number) {
  return (n / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}
export function totals(positions: Holding[]) {
  const active = positions.filter((x) => !x.closed);
  const cost = active.reduce((s, x) => s + x.amount, 0),
    value = active.reduce((s, x) => s + x.value, 0);
  const realized = positions.reduce(
    (s, x) => s + (x.closed ? x.value - x.amount : 0),
    0,
  );
  const invested = positions.reduce((s, x) => s + x.amount, 0);
  return {
    active,
    cost,
    value,
    realized,
    unrealized: value - cost,
    roi: invested ? ((realized + value - cost) / invested) * 100 : 0,
    allocation: assets.map(
      (_, i) =>
        active.reduce((s, x) => s + x.allocation[i] * x.value, 0) /
        (value || 1),
    ),
  };
}
