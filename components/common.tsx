"use client";
import {
  createContext,
  useContext,
  useState,
  useId,
  type ReactNode,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import { Field, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import type { Rates } from "@/lib/instruments";
export function Brand() {
  return (
    <Link href="/" aria-label="Veylora Capital home" className="brand">
      <Image src="/veylora.png" alt="" width={54} height={54} priority />
      <span>
        VEYLORA<small>CAPITAL</small>
      </span>
    </Link>
  );
}
export type Currency = "USD" | "EUR" | "GBP";
const Context = createContext<{
  currency: Currency;
  change: (c: Currency) => void;
  money: (n: number, compact?: boolean) => string;
  rates: Rates;
}>({ currency: "USD", change: () => {}, money: () => "", rates: {} as Rates });
export function CurrencyProvider({
  children,
  rates,
}: {
  children: ReactNode;
  rates: Rates;
}) {
  const [currency, change] = useState<Currency>("USD");
  const money = (n: number, compact = false) =>
    ((n * rates[currency]) / 100).toLocaleString(
      currency === "USD" ? "en-US" : currency === "EUR" ? "en-IE" : "en-GB",
      {
        style: "currency",
        currency,
        minimumFractionDigits:
          compact && currency === "USD" && n % 100 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      },
    );
  return (
    <Context.Provider value={{ currency, change, money, rates }}>
      {children}
    </Context.Provider>
  );
}
export const useMoney = () => useContext(Context);
export function TextField({
  label,
  ...props
}: React.ComponentProps<"input"> & { label: string }) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} {...props} />
    </Field>
  );
}
export function Select({
  label,
  children,
  ...props
}: React.ComponentProps<"select"> & { label: string }) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select id={id} {...props}>
        {children}
      </select>
    </Field>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
export async function post<T = Record<string, string>>(
  body: object,
  url = "/api/action",
): Promise<T> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Please try again.");
  return result;
}
export function problem(e: unknown) {
  toast.error(e instanceof Error ? e.message : "Unable to complete request.");
}
export function csv(title: string, rows: (string | number)[][]) {
  const data = rows
    .map((row) =>
      row
        .map((cell) => {
          const v = String(cell).replaceAll('"', '""');
          return '"' + (/^[\s]*[=+@-]/.test(v) ? "'" : "") + v + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([data], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = title + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
