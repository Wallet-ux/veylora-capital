"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  banks,
  cents,
  dateAt,
  dollars,
  type Account,
  type Plan,
  type Tx,
} from "@/lib/domain";
import { csv, TextField, Select, Empty } from "./common";
import { Button } from "./ui/button";
import { useAction } from "./service";
export function statement(list: Tx[]) {
  csv("Veylora-USD-sandbox", [
    ["UTC", "Reference", "Transaction", "Status", "Amount USD", "Rail"],
    ...list.map((t) => [
      new Date(t.at).toISOString(),
      t.id,
      t.kind,
      t.status,
      (t.amount / 100).toFixed(2),
      t.rail || "",
    ]),
  ]);
}
export function Transactions({
  a,
  mini = false,
  hide = false,
}: {
  a: Account;
  mini?: boolean;
  hide?: boolean;
}) {
  const [filter, set] = useState("All"),
    [query, search] = useState("");
  const list = a.transactions.filter(
    (t) =>
      (filter === "All" || t.status === filter) &&
      (t.id + " " + t.kind).includes(query.trim().toLowerCase()),
  );
  return (
    <section className="panel stack">
      <div className="between">
        <h3>{mini ? "Recent transactions" : "Transaction history"}</h3>
        {mini ? (
          <Link href="/dashboard/transactions">View all ↗</Link>
        ) : (
          <Button onClick={() => statement(list)}>Download CSV</Button>
        )}
      </div>
      {!mini && (
        <div className="two">
          <TextField
            label="Type or reference"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <Select
            label="Status"
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            {["All", "pending", "completed", "failed", "reversed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
      )}
      {!list.length && <Empty>No matching transactions.</Empty>}
      <div>
        {list.slice(0, mini ? 4 : list.length).map((t) => (
          <details key={t.id} className="receipt">
            <summary className="between">
              <div>
                <strong>{t.kind}</strong>
                <small>
                  {dateAt(t.at, a.profile.locale, a.profile.timezone)}
                </small>
              </div>
              <div>
                <b>{hide ? "••••" : dollars(t.amount)}</b>
                <small>{t.status}</small>
              </div>
            </summary>
            <div className="stack">
              <code>{t.id}</code>
              <p>
                {t.rail || "Portfolio ledger"} · Sandbox · {a.profile.timezone}
              </p>
              <button className="gold" onClick={() => statement([t])}>
                Download receipt ↓
              </button>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
export function Order({
  a,
  plan,
  kind,
}: {
  a: Account;
  plan?: Plan;
  kind: "deposit" | "withdrawal" | "investment";
}) {
  const rails = banks(a.profile.country);
  const [rail, setRail] = useState(rails[0]),
    [amount, setAmount] = useState(String(plan ? plan.minimum / 100 : 300)),
    [key, review] = useState("");
  const { run, busy } = useAction();
  const value = cents(amount),
    available = a.cash - a.held;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!key) {
      review(crypto.randomUUID());
      return;
    }
    const body = plan
      ? { action: kind, amount, request: key, plan: plan.id }
      : { action: kind, amount, request: key, rail, confirm: true };
    await run(
      body,
      plan ? "Portfolio opened" : "Request recorded",
      "/dashboard/transactions",
    );
  }
  const eligible =
    !plan || (plan.available && a.profile.suitability >= plan.risk);
  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>
        {plan
          ? "Invest in " + plan.name
          : kind === "withdrawal"
            ? "Request withdrawal"
            : "Request deposit"}
      </h2>
      <p>Available cash · {dollars(available)}</p>
      {eligible ? (
        <>
          {!key ? (
            <>
              {!plan && (
                <Select
                  label="Sandbox bank transfer"
                  value={rail}
                  onChange={(e) => setRail(e.target.value as typeof rail)}
                >
                  {rails.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </Select>
              )}
              <TextField
                type="number"
                step="0.01"
                label="Amount in USD"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min={plan ? plan.minimum / 100 : 0.01}
                max={
                  kind === "deposit"
                    ? 100000
                    : Math.min(100000, available / 100)
                }
                required
              />
            </>
          ) : (
            <>
              <h3>
                {dollars(value)} · {plan?.name || rail}
              </h3>
              <p>Confirm this {kind} in the virtual ledger.</p>
              <button type="button" className="gold" onClick={() => review("")}>
                Edit amount
              </button>
            </>
          )}
          {!plan && (
            <small>
              Destination · linked test account only. USD ledger. No real
              banking details are collected. Requests stay pending until a
              matching sandbox event and two approvals. Daily limit $100,000.
            </small>
          )}
          {kind === "withdrawal" && !a.profile.synthetic && (
            <Link href="/dashboard/security" className="gold">
              Confirm identity before withdrawing →
            </Link>
          )}
          <Button
            disabled={
              busy || !value || (kind !== "deposit" && value > available)
            }
          >
            {key ? "Confirm " + kind : "Review " + kind}
          </Button>
          {kind !== "deposit" && value > available && (
            <p role="alert">Amount exceeds available cash.</p>
          )}
        </>
      ) : (
        <p>This plan is paused or exceeds your current risk limit.</p>
      )}
    </form>
  );
}
export function Holdings({ a }: { a: Account }) {
  const { run, busy } = useAction(),
    [position, set] = useState("");
  return (
    <div className="two">
      {!a.holdings.length && (
        <Link href="/dashboard/portfolios">Explore portfolios →</Link>
      )}
      {a.holdings.map((h) => (
        <div key={h.id} className="panel stack">
          <div className="between">
            <h3>{h.name}</h3>
            <small>{h.closed ? "Completed" : "Active"}</small>
          </div>
          <p>
            Cost {dollars(h.amount)} · {h.closed ? "Redeemed" : "Value"}{" "}
            {dollars(h.value)}
          </p>
          <small>Simulated gain or loss · {dollars(h.value - h.amount)}</small>
          {!h.closed &&
            (position === h.id ? (
              <div className="actions">
                <Button
                  disabled={busy}
                  onClick={() =>
                    run(
                      {
                        action: "redemption",
                        position: h.id,
                        request: crypto.randomUUID(),
                      },
                      "Position redeemed",
                    )
                  }
                >
                  Confirm full redemption
                </Button>
                <button onClick={() => set("")}>Cancel</button>
              </div>
            ) : (
              <button className="gold" onClick={() => set(h.id)}>
                Redeem position →
              </button>
            ))}
        </div>
      ))}
    </div>
  );
}
