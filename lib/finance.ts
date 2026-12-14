import { z } from "zod";
import type { Query } from "./database";
import { banks, rails, cents, dollars } from "./domain";
import { audit, ensure, notify } from "./security";
import { createProfile } from "./profile";
import type { Principal } from "./session";
const amount = z
    .string()
    .transform(cents)
    .pipe(z.number().int().min(1).max(10000000)),
  request = z.uuid();
export const orders = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("investment"),
    plan: z.number().int().positive(),
    amount,
    request,
  }),
  z.strictObject({
    action: z.literal("redemption"),
    position: z.uuid(),
    request,
  }),
  z.strictObject({
    action: z.enum(["deposit", "withdrawal"]),
    amount,
    rail: z.enum(rails),
    confirm: z.literal(true),
    request,
  }),
]);
export async function balance(q: Query, id: string) {
  const [r] = await q(
    `select coalesce(sum(case when debit='cash' then amount when credit='cash' then -amount else 0 end),0) cash,
 (select coalesce(sum(t.amount),0) from transactions t where t.user_id=$1 and t.kind='withdrawal' and (select status from transaction_events where tx=t.id order by id desc limit 1)='pending') held from ledger_entries where user_id=$1`,
    [id],
  );
  return {
    cash: Number(r.cash),
    held: Number(r.held),
    available: Number(r.cash) - Number(r.held),
  };
}
export async function lock(q: Query, id: string) {
  ensure(
    (
      await q(
        "select 1 from profiles p join wallets w on w.user_id=p.id where p.id=$1 and not p.suspended for update of p",
        [id],
      )
    ).length,
  );
  return balance(q, id);
}
export async function transaction(
  q: Query,
  id: string,
  kind: string,
  amount: number,
  request: string,
  related: string | null = null,
  days = 0,
) {
  return (
    await q(
      "insert into transactions(user_id,kind,amount,request_id,related,at) values($1,$2,$3,$4,$5,clock_timestamp()-$6::integer*interval '1 day') returning id",
      [id, kind, amount, request, related, days],
    )
  )[0].id;
}
export async function postPair(
  q: Query,
  id: string,
  tx: string,
  debit: string,
  credit: string,
  amount: number,
) {
  ensure(Number.isSafeInteger(amount) && amount > 0);
  await q(
    "insert into ledger_entries(user_id,tx,debit,credit,amount) values($1,$2,$3,$4,$5)",
    [id, tx, debit, credit, amount],
  );
}
export async function status(q: Query, tx: string, state: string) {
  await q("insert into transaction_events(tx,status) values($1,$2)", [
    tx,
    state,
  ]);
}
export async function order(q: Query, u: Principal, input: unknown) {
  ensure(!u.staff);
  const x = orders.parse(input);
  const id = u.id;
  const b = await lock(q, id);
  const prior = await q(
    "select id from transactions where user_id=$1 and request_id=$2",
    [id, x.request],
  );
  if (prior.length) return prior[0].id;
  const [p] = await q(
    "select country,suitability from profiles where id=$1 and not suspended",
    [id],
  );
  ensure(p);
  const kind = x.action;
  let tx: string, n: number;
  if (x.action === "investment") {
    const [plan] = await q<{
      minimum: string;
      risk: number;
      nav: number;
      weights: string;
    }>(
      `select p.minimum,p.risk,(select nav from portfolio_valuations where plan_id=p.id order by day desc limit 1) nav,(select array_agg(weight order by asset_id)::text from portfolio_allocations where plan_id=p.id) weights from investment_plans p join eligibility e on e.plan_id=p.id where p.available and p.id=$1 and e.country=$2 for share of p`,
      [x.plan, p.country],
    );
    ensure(
      plan && plan.nav && plan.risk <= +p.suitability,
      "This plan is not eligible for your profile.",
    );
    n = x.amount;
    ensure(
      n >= Math.max(30000, +plan.minimum),
      "Amount is below the portfolio minimum.",
      400,
    );
    ensure(b.available >= n, "Insufficient available cash.", 400);
    tx = await transaction(q, id, kind, n, x.request);
    await q("insert into investments values($1,$2,$3,$4,$5)", [
      tx,
      id,
      x.plan,
      plan.nav,
      plan.weights,
    ]);
    await postPair(q, id, tx, "custody", "cash", n);
  } else if (x.action === "redemption") {
    const [position] = await q(
      `select t.amount,round(t.amount::numeric*(select nav from portfolio_valuations where plan_id=i.plan_id order by day desc limit 1)/i.entry_nav) value from investments i join transactions t on t.id=i.id where i.user_id=$1 and i.id=$2 and not exists(select 1 from transactions where related=i.id)`,
      [id, x.position],
    );
    ensure(position, "No active position.");
    n = +position.value;
    tx = await transaction(q, id, kind, n, x.request, x.position);
    const cost = +position.amount;
    await postPair(q, id, tx, "cash", "custody", Math.min(n, cost));
    if (n > cost) await postPair(q, id, tx, "cash", "pnl", n - cost);
    if (n < cost) await postPair(q, id, tx, "pnl", "custody", cost - n);
  } else {
    n = x.amount;
    ensure(banks(p.country).includes(x.rail));
    if (kind === "withdrawal") {
      ensure(
        u.synthetic || u.fresh,
        "Confirm your authenticator in Security first.",
      );
      ensure(b.available >= n, "Insufficient available cash.", 400);
    }
    const [daily] = await q(
      "select coalesce(sum(amount),0) total from transactions where user_id=$1 and kind=$2 and at>now()-interval '24 hours'",
      [id, kind],
    );
    ensure(+daily.total + n <= 10000000, "Daily sandbox limit exceeded.", 400);
    tx = await transaction(q, id, kind, n, x.request);
    if (kind === "deposit")
      await q("insert into deposits(tx,rail) values($1,$2)", [tx, x.rail]);
    else
      await q(
        "insert into withdrawals(tx,rail,destination) values($1,$2,'sandbox-linked')",
        [tx, x.rail],
      );
    if (n >= 1000000)
      await q(
        "insert into security_events(user_id,event) values($1,'Large sandbox transfer requested')",
        [id],
      );
  }
  const state =
    kind === "withdrawal" || kind === "deposit" ? "pending" : "completed";
  await status(q, tx, state);
  await audit(q, id, kind, tx, { amount: n, state });
  await notify(
    q,
    id,
    "Wallet",
    "Sandbox " + kind + " · " + dollars(n) + " · " + state,
  );
  return tx;
}
export async function seedInvestor(q: Query) {
  const id = crypto.randomUUID();
  await q("insert into auth.users values($1)", [id]);
  await createProfile(
    q,
    id,
    id + "@example.invalid",
    {
      first: "Alex",
      last: "Morgan",
      phone: "",
      country: "US",
      username: "practice_" + id.slice(0, 12),
      risk: 5,
      accept: "on",
    },
    true,
  );
  const opening = await transaction(
    q,
    id,
    "deposit",
    6250000,
    crypto.randomUUID(),
    null,
    182,
  );
  await q("insert into deposits(tx,rail) values($1,'ACH')", [opening]);
  await postPair(q, id, opening, "cash", "clearing", 6250000);
  await status(q, opening, "completed");
  for (const [plan, amount] of [
    [4, 2400000],
    [2, 1200000],
    [6, 1000000],
    [3, 500000],
  ]) {
    const tx = await transaction(
      q,
      id,
      "investment",
      amount,
      crypto.randomUUID(),
      null,
      180,
    );
    await q(
      `insert into investments select $1,$2,$3,nav,(select array_agg(weight order by asset_id) from portfolio_allocations where plan_id=$3) from portfolio_valuations where plan_id=$3 and day=current_date-180`,
      [tx, id, plan],
    );
    await postPair(q, id, tx, "custody", "cash", amount);
    await status(q, tx, "completed");
  }
  await notify(
    q,
    id,
    "Portfolio",
    "Your virtual portfolio is ready. All balances and holdings are simulated.",
  );
  return id;
}
