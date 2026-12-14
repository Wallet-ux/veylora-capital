"use client";
import { useState } from "react";
import type { Admin, Plan, Row } from "@/lib/domain";
import { assets, cents, dollars } from "@/lib/domain";
import { TextField, Select, csv, Brand, Empty } from "./common";
import { Button } from "./ui/button";
import { Tickets, useAction } from "./service";
import { StepUp, signout } from "./workspace";
const roles: Record<string, string> = {
  super: "Super Administrator",
  finance: "Financial Administrator",
  compliance: "Compliance Officer",
  support: "Customer Support Agent",
  content: "Content Manager",
  auditor: "Read-only Auditor",
};
function Records({ rows }: { rows: Row[] }) {
  return rows.length ? (
    <div className="stack">
      {rows.map((row, i) => (
        <div key={i} className="panel">
          <dl>
            {Object.entries(row).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>
                  <code>{String(v ?? "—")}</code>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  ) : (
    <Empty>No records to show.</Empty>
  );
}
function EditPlan({ plan }: { plan: Plan }) {
  const { busy, run } = useAction();
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(
          new FormData(e.currentTarget),
        ) as Record<string, string>;
        run({
          action: "plan",
          id: plan.id,
          name: values.name,
          objective: values.objective,
          minimum: cents(values.minimum),
          available: !!values.available,
          fee: +values.fee,
          projection: +values.projection,
          weights: assets.map((k) => +values[k]),
        });
      }}
    >
      <TextField label="Name" name="name" defaultValue={plan.name} required />
      <TextField
        label="Objective"
        name="objective"
        defaultValue={plan.objective}
        required
      />
      <TextField
        label="Minimum USD"
        type="number"
        name="minimum"
        min={300}
        step=".01"
        defaultValue={plan.minimum / 100}
        required
      />
      <div className="two">
        <TextField
          label="Fee in basis points"
          type="number"
          name="fee"
          min="0"
          max="500"
          defaultValue={plan.fee_bps}
        />
        <TextField
          label="Projection in basis points"
          name="projection"
          type="number"
          min="-5000"
          max="2000"
          defaultValue={plan.projection_bps}
        />
      </div>
      <div className="two">
        {assets.map((a, i) => (
          <TextField
            key={a}
            label={a + " %"}
            name={a}
            type="number"
            min={1}
            max={96}
            required
            defaultValue={plan.weights[i]}
          />
        ))}
      </div>
      <small>
        Weights must total 100%. Existing positions retain their original
        allocation.
      </small>
      <label>
        <input
          name="available"
          type="checkbox"
          defaultChecked={plan.available}
        />{" "}
        Available
      </label>
      <Button disabled={busy}>Save plan</Button>
    </form>
  );
}
export function AdminConsole({
  readOnlyFinance,
  data,
  plans,
  uploads,
}: {
  readOnlyFinance: boolean;
  data: Admin;
  plans: Plan[];
  uploads: boolean;
}) {
  const { run, busy } = useAction();
  const can = (p: string) => data.permissions.includes(p);
  const [view, show] = useState("Overview"),
    [query, filter] = useState(""),
    [planId, setPlan] = useState(1);
  const menus = [
    "Overview",
    ...(can("review") || can("money") ? ["Accounts"] : []),
    ...(can("money") || can("audit") ? ["Finance"] : []),
    ...(can("publish") ? ["Plans", "Publishing"] : []),
    ...(can("tickets") ? ["Support"] : []),
    ...(can("audit") ? ["Audit"] : []),
    ...(can("audit") || can("review") ? ["Alerts"] : []),
    "Security",
  ];
  const match = (r: Row) =>
    Object.values(r).join(" ").toLowerCase().includes(query.toLowerCase());
  const money = data.money.filter(match);
  return (
    <div className="desk">
      <div className="deskBody">
        <header className="deskBar between">
          <Brand />
          <span>{roles[data.role]}</span>
          <button onClick={() => signout()}>Log out</button>
        </header>
        <main className="deskMain stack" id="main">
          <h1>Administration · Sandbox</h1>
          <nav className="switches">
            {menus.map((m) => (
              <button
                key={m}
                aria-pressed={m === view}
                onClick={() => {
                  show(m);
                  filter("");
                }}
              >
                {m}
              </button>
            ))}
          </nav>
          {view === "Overview" && (
            <div className="metrics">
              {Object.entries(data.metrics).map(([k, v]) => (
                <div key={k} className="panel stat">
                  {k.replaceAll("_", " ")}
                  <strong>
                    {Number(v).toLocaleString("en-US", {
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </div>
              ))}
            </div>
          )}
          {["Accounts", "Finance", "Audit", "Alerts"].includes(view) && (
            <TextField
              label="Search or filter by status, reference or name"
              type="search"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
          )}
          {view === "Accounts" && (
            <div className="two">
              {data.users.filter(match).map((u) => (
                <section className="panel stack" key={u.id}>
                  <h3>
                    {u.username} · {u.country}
                  </h3>
                  <p>
                    {u.email} · {u.state} · Verification {u.verification}
                  </p>
                  <code>{u.id}</code>
                  {can("review") && (
                    <>
                      <div className="actions">
                        <Button
                          disabled={busy}
                          onClick={() =>
                            run({
                              action:
                                u.state === "Active" ? "suspend" : "reactivate",
                              id: u.id,
                            })
                          }
                        >
                          {u.state === "Active" ? "Suspend" : "Reactivate"}
                        </Button>
                        {u.verification === "pending" &&
                          ["reviewed", "declined"].map((action) => (
                            <button
                              key={action}
                              onClick={() => run({ action, id: u.id })}
                            >
                              Mark {action}
                            </button>
                          ))}
                      </div>
                      <form
                        className="stack"
                        onSubmit={(e) => {
                          e.preventDefault();
                          run({
                            action: "direct",
                            id: u.id,
                            body: new FormData(e.currentTarget).get("body"),
                          });
                        }}
                      >
                        <TextField
                          label="Account notification"
                          name="body"
                          required
                        />
                        <Button disabled={busy}>Send notification</Button>
                      </form>
                    </>
                  )}
                </section>
              ))}
            </div>
          )}
          {view === "Finance" && (
            <>
              {readOnlyFinance && (
                <p>
                  Reports only. Deposits, withdrawals, orders and adjustments
                  are disabled.
                </p>
              )}
              {!money.length && <p>No matching transactions.</p>}
              <Button
                onClick={() =>
                  csv("Sandbox-finance", [
                    Object.keys(money[0] || {}),
                    ...money.map((x) => Object.values(x).map((v) => v ?? "")),
                  ])
                }
                disabled={!money.length}
              >
                Export report in cents
              </Button>
              <div className="two">
                {money.map((t) => (
                  <article className="panel stack" key={t.id}>
                    <h3>
                      {t.kind} · {dollars(+t.amount)} · {t.status}
                    </h3>
                    <code>{t.id}</code>
                    <p>
                      Owner <code>{t.user_id}</code>
                    </p>
                    <p>
                      {t.at} ·{" "}
                      {t.reason
                        ? t.reason + " · " + t.evidence
                        : t.reconciliation}{" "}
                      · {t.approvals} approvals
                    </p>
                    {!readOnlyFinance &&
                      can("money") &&
                      t.status === "pending" && (
                        <div className="actions">
                          {["approve", "reject"].map((action) => (
                            <Button
                              disabled={busy}
                              key={action}
                              onClick={() => run({ action, id: t.id })}
                            >
                              {action}
                            </Button>
                          ))}
                        </div>
                      )}
                    {!readOnlyFinance &&
                      can("money") &&
                      t.status === "completed" &&
                      ["deposit", "fee", "withdrawal"].includes(t.kind) && (
                        <details>
                          <summary>Propose adjustment</summary>
                          <form
                            className="stack"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const v = Object.fromEntries(
                                new FormData(e.currentTarget),
                              ) as Record<string, string>;
                              run({
                                ...v,
                                action: "adjust",
                                amount: cents(v.amount),
                                id: t.id,
                                request: crypto.randomUUID(),
                              });
                            }}
                          >
                            <Select label="Type" name="kind">
                              {(t.kind === "fee"
                                ? ["refund"]
                                : t.kind === "deposit"
                                  ? ["fee", "correction", "reversal"]
                                  : ["reversal"]
                              ).map((k) => (
                                <option key={k}>{k}</option>
                              ))}
                            </Select>
                            <TextField
                              name="amount"
                              label="USD · corrections debit cash"
                              type="number"
                              min=".01"
                              step=".01"
                              max="10000"
                              required
                            />
                            <TextField
                              name="reason"
                              label="Documented reason"
                              required
                              minLength={10}
                            />
                            <TextField
                              name="evidence"
                              label="Supporting reference"
                              required
                              minLength={6}
                            />
                            <Button disabled={busy}>
                              Submit for dual approval
                            </Button>
                          </form>
                        </details>
                      )}
                  </article>
                ))}
              </div>
            </>
          )}
          {view === "Plans" && (
            <>
              <Select
                label="Plan"
                value={planId}
                onChange={(e) => setPlan(+e.target.value)}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
              <EditPlan
                key={planId}
                plan={plans.find((p) => p.id === planId)!}
              />
            </>
          )}
          {view === "Publishing" &&
            ["announce", "about"].map((action) => (
              <form
                key={action}
                className="panel stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  run({
                    action,
                    body: new FormData(e.currentTarget).get("body"),
                  });
                }}
              >
                <label>
                  {action === "announce"
                    ? "Investor announcement"
                    : "About page introduction"}
                  <textarea required maxLength={1200} name="body" />
                </label>
                <Button disabled={busy}>Publish</Button>
              </form>
            ))}
          {view === "Audit" && <Records rows={data.audit.filter(match)} />}
          {view === "Alerts" && <Records rows={data.alerts.filter(match)} />}
          {view === "Support" && (
            <Tickets
              id={data.id}
              tickets={data.tickets}
              messages={data.messages}
              staff
              uploads={uploads}
            />
          )}
          {view === "Security" && (
            <section className="panel stack">
              <h3>Confirm access for the next five minutes</h3>
              <StepUp />
              <Button onClick={() => signout(true)}>Revoke all sessions</Button>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
