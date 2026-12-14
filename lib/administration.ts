import { z } from "zod";
import type { Admin } from "./domain";
import { inbox } from "./account";
import type { Query } from "./database";
import type { Principal } from "./session";
import { audit, notify, ensure } from "./security";
import { balance, lock, postPair, status, transaction } from "./finance";
export function can(u: Principal, key: string) {
  return !!u.staff && !u.synthetic && u.permissions.includes(key);
}
export async function consoleData(q: Query, u: Principal): Promise<Admin> {
  ensure(u.staff && !u.synthetic && u.permissions.length);
  const [metrics] =
    await q(`select (select count(*) from profiles) users,(select count(*) from identity_verification where status='pending') pending_checks,(select count(*) from identity_verification where verified_at is not null and status='reviewed') verified,
 (select count(*) from support_tickets where status='open') open_tickets,
 (select count(*) from security_events where at>now()-interval '24 hours') alerts,
 (select count(*) from login_activity where at>now()-interval '24 hours') logins,
 (select count(distinct i.user_id) from investments i where not exists(select 1 from transactions where related=i.id)) investors`);
  const money = can(u, "money") || can(u, "audit"),
    review = can(u, "review");
  if (money)
    Object.assign(
      metrics,
      (
        await q(`select coalesce(sum(t.amount) filter(where kind='deposit' and s.status='completed'),0)/100.0 deposits_usd,coalesce(sum(t.amount) filter(where kind='withdrawal' and s.status='completed'),0)/100.0 withdrawals_usd,count(*) filter(where kind='withdrawal' and s.status='pending') pending_withdrawals,
 coalesce(sum(t.amount) filter(where kind='fee' and s.status='completed'),0)/100.0 fees_usd,
 (select coalesce(sum(round(t.amount::numeric*(select nav from portfolio_valuations where plan_id=i.plan_id order by day desc limit 1)/i.entry_nav)),0)/100.0 from investments i join transactions t on i.id=t.id where not exists(select 1 from transactions where related=i.id)) invested_value_usd
 from transactions t cross join lateral(select status from transaction_events where tx=t.id order by id desc limit 1)s`)
      )[0],
    );
  return {
    role: u.role,
    id: u.id,
    permissions: u.permissions,
    metrics,
    users:
      review || can(u, "money")
        ? await q(
            `select p.id,p.username,p.country,p.email,case when suspended then 'Suspended' else 'Active' end state,coalesce(v.status,'None') verification from profiles p left join identity_verification v on v.user_id=p.id where not exists(select 1 from user_roles where user_id=p.id) order by p.username`,
          )
        : [],
    money: money
      ? await q(
          `select t.id,t.user_id,t.amount::text,t.kind,t.at,s.status,a.reason,a.evidence,(select count(*) from approvals where tx=t.id) approvals,case when r.tx is null then 'unmatched' else 'matched' end reconciliation from transactions t cross join lateral(select status from transaction_events where tx=t.id order by id desc limit 1)s left join financial_adjustments a on a.tx=t.id left join reconciliations r on r.tx=t.id order by t.at desc`,
        )
      : [],
    audit: can(u, "audit")
      ? await q(
          "select actor,action,target,detail::text,at from audit_logs order by at desc limit 500",
        )
      : [],
    alerts:
      review || can(u, "audit")
        ? await q(
            "select event,user_id,at from security_events order by at desc limit 200",
          )
        : [],
    ...(can(u, "tickets")
      ? await inbox(q, u.id, true)
      : { tickets: [], messages: [] }),
  };
}
const id = z.uuid(),
  text = z.string().trim().min(1).max(1200);
export const management = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.enum(["suspend", "reactivate", "reviewed", "declined"]),
    id,
  }),
  z.strictObject({ action: z.enum(["announce", "about"]), body: text }),
  z.strictObject({ action: z.literal("direct"), id, body: text }),
  z.strictObject({
    action: z.literal("plan"),
    id: z.number().int(),
    name: z.string().trim().min(2).max(70),
    objective: text,
    minimum: z.number().int().min(30000).max(10000000),
    available: z.boolean(),
    weights: z
      .array(z.number().int().positive())
      .length(5)
      .refine((a) => a.reduce((s, v) => s + v, 0) === 100),
    projection: z.number().int().min(-5000).max(2000),
    fee: z.number().int().min(0).max(500),
  }),
  z.strictObject({
    action: z.literal("adjust"),
    id,
    reason: text.refine((s) => s.length >= 10),
    evidence: z.string().trim().min(6).max(100),
    kind: z.enum(["fee", "refund", "correction", "reversal"]),
    amount: z.number().int().positive().max(1000000),
    request: id,
  }),
  z.strictObject({ action: z.enum(["approve", "reject"]), id }),
]);
export async function administer(q: Query, u: Principal, raw: unknown) {
  const x = management.parse(raw);
  if (x.action === "plan") {
    ensure(can(u, "publish") && u.fresh);
    const [before] = await q(
      "select * from investment_plans where id=$1 for update",
      [x.id],
    );
    ensure(before);
    await q(
      "update investment_plans set name=$2,objective=$3,minimum=$4,available=$5,fee_bps=$6,projection_bps=$7 where id=$1",
      [x.id, x.name, x.objective, x.minimum, x.available, x.fee, x.projection],
    );
    for (const [i, value] of x.weights.entries())
      await q(
        "update portfolio_allocations set weight=$1 where plan_id=$2 and asset_id=$3",
        [value, x.id, i + 1],
      );
    await audit(q, u.id, "Edit plan", String(x.id), { before, after: x });
    return;
  }
  if (x.action === "announce" || x.action === "about") {
    ensure(can(u, "publish"));
    if (x.action === "about")
      await q(
        "insert into platform_settings values('about',$1) on conflict(key) do update set value=excluded.value",
        [x.body],
      );
    else
      await q(
        "insert into notifications(user_id,body,kind) select id,$1,'Announcement' from profiles where not suspended",
        [x.body],
      );
  } else if (x.action === "direct") {
    ensure(can(u, "review"));
    await notify(q, x.id, "Account", x.body);
  } else if (x.action === "adjust") {
    ensure(can(u, "money") && u.fresh);
    await q("select pg_advisory_xact_lock(hashtextextended($1,0))", [x.id]);
    const [original] = await q(
      "select t.* from transactions t where id=$1 and (select status from transaction_events where tx=t.id order by id desc limit 1)='completed'",
      [x.id],
    );
    ensure(original && original.user_id !== u.id);
    const refund = x.kind === "refund" || x.kind === "reversal";
    ensure(
      refund
        ? x.amount === +original.amount &&
            (x.kind === "refund"
              ? original.kind === "fee"
              : original.kind === "deposit" || original.kind === "withdrawal")
        : x.amount <= +original.amount && original.kind === "deposit",
      "Adjustment must match a supported source transaction.",
      400,
    );
    const tx = await transaction(
      q,
      original.user_id,
      x.kind,
      x.amount,
      x.request,
      x.id,
    );
    await q(
      "insert into financial_adjustments(tx,reason,evidence,initiator) values($1,$2,$3,$4)",
      [tx, x.reason, x.evidence, u.id],
    );
    await status(q, tx, "pending");
    await audit(q, u.id, "Proposed " + x.kind, tx, {
      reason: x.reason,
      evidence: x.evidence,
    });
    return;
  } else if (x.action === "approve" || x.action === "reject") {
    ensure(
      can(u, "money") && u.fresh,
      "Financial access and recent authentication required.",
    );
    await q("select pg_advisory_xact_lock(hashtextextended($1,0))", [x.id]);
    const [t] = await q("select * from transactions where id=$1", [x.id]);
    ensure(t && t.user_id !== u.id);
    const [event] = await q(
      "select status from transaction_events where tx=$1 order by id desc limit 1",
      [t.id],
    );
    ensure(event.status === "pending", "Request already resolved.", 409);
    const [adj] = await q("select * from financial_adjustments where tx=$1", [
      t.id,
    ]);
    ensure(adj?.initiator !== u.id, "A different reviewer is required.");
    const b = await lock(q, t.user_id);
    if (x.action === "reject") {
      await status(q, t.id, "failed");
      await notify(q, t.user_id, "Wallet", "Request rejected · " + t.id);
    } else {
      if (!adj)
        ensure(
          (
            await q("select 1 from reconciliations where tx=$1 and amount=$2", [
              t.id,
              t.amount,
            ])
          ).length,
          "Signed reconciliation is required.",
          409,
        );
      await q("insert into approvals values($1,$2,now())", [t.id, u.id]);
      const signers = await q("select actor from approvals where tx=$1", [
        t.id,
      ]);
      if (signers.length >= 2) {
        let incoming = t.kind === "deposit" || t.kind === "refund";
        if (t.kind === "reversal" || t.kind === "refund") {
          const [source] = await q(
            "select kind from transactions where id=$1",
            [t.related],
          );
          if (t.kind === "reversal") incoming = source.kind === "withdrawal";
          await status(q, t.related, "reversed");
        }
        const other =
          t.kind === "fee" || t.kind === "refund"
            ? "fees"
            : t.kind === "correction"
              ? "reserve"
              : "clearing";
        ensure(
          incoming ||
            (t.kind === "withdrawal" ? b.cash : b.available) >= +t.amount,
          "Insufficient cash.",
          409,
        );
        await postPair(
          q,
          t.user_id,
          t.id,
          incoming ? "cash" : other,
          incoming ? other : "cash",
          +t.amount,
        );
        await status(q, t.id, "completed");
        const after = await balance(q, t.user_id);
        await audit(q, u.id, "Settled " + t.kind, t.id, {
          previous: b.cash,
          updated: after.cash,
          signers,
          adjustment: adj,
        });
        await notify(
          q,
          t.user_id,
          "Wallet",
          "Sandbox " + t.kind + " completed · " + t.id,
        );
      }
    }
  } else if ("id" in x) {
    ensure(can(u, "review") && u.fresh);
    ensure(
      (
        await q(
          "select 1 from profiles where id=$1 and not exists(select 1 from user_roles where user_id=$1)",
          [x.id],
        )
      ).length,
    );
    if (x.action === "suspend" || x.action === "reactivate") {
      await q("update profiles set suspended=$1 where id=$2", [
        x.action === "suspend",
        x.id,
      ]);
      await q("delete from sessions where user_id=$1", [x.id]);
    } else
      await q(
        "update identity_verification set status=$1 where user_id=$2 and status='pending'",
        [x.action, x.id],
      );
  }
  await audit(q, u.id, x.action, "id" in x ? String(x.id) : "platform");
}
export async function reconcile(q: Query, input: unknown) {
  const x = z
    .strictObject({
      event: z.uuid(),
      transaction: z.uuid(),
      amount: z.number().int().positive(),
      currency: z.literal("USD"),
      environment: z.literal("sandbox"),
      rail: z.string().max(30),
    })
    .parse(input);
  await q("select pg_advisory_xact_lock(hashtextextended($1,0))", [
    x.transaction,
  ]);
  const [t] = await q(
    `select t.id from transactions t left join withdrawals w on w.tx=t.id left join deposits d on d.tx=t.id where t.id=$1 and t.amount=$2 and coalesce(w.rail,d.rail)=$3 and (select status from transaction_events where tx=t.id order by id desc limit 1)='pending'`,
    [x.transaction, x.amount, x.rail],
  );
  ensure(t, "Unmatched transaction.", 409);
  const result = await q(
    "insert into reconciliations(tx,event_id,amount) values($1,$2,$3) on conflict do nothing returning tx",
    [x.transaction, x.event, x.amount],
  );
  ensure(result.length, "Event already processed.", 409);
  await audit(q, null, "Matched sandbox event", x.transaction, {
    event: x.event,
  });
}
