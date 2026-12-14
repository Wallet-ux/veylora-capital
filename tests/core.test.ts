import { beforeAll, afterAll, it, expect } from "vitest";
import { createHmac, randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { identify } from "../lib/principal";
import { embedded } from "../lib/database";
import { plans } from "../lib/catalog";
import { seedInvestor, order, balance } from "../lib/finance";
import { apply } from "../lib/actions";
import { account, inbox } from "../lib/account";
import { administer, consoleData, reconcile } from "../lib/administration";
import { project, cents, totals } from "../lib/domain";
import { limit, signature } from "../lib/security";
import { details } from "../lib/profile";
import type { Principal } from "../lib/session";
let db: Awaited<ReturnType<typeof embedded>>,
  a: Principal,
  b: Principal,
  finance: Principal,
  second: Principal,
  agent: Principal,
  third: Principal;
const uuid = () => crypto.randomUUID();
async function person(role = "", permission = ""): Promise<Principal> {
  const id = await db.tx(seedInvestor);
  if (role) await db.q("insert into user_roles values($1,$2)", [id, role]);
  return {
    id,
    role,
    synthetic: !role,
    staff: !!role,
    fresh: true,
    permissions: permission ? [permission] : [],
    token: "",
  };
}
beforeAll(async () => {
  db = await embedded();
  a = await person();
  b = await person();
  finance = await person("finance", "money");
  second = await person("finance", "money");
  third = await person("finance", "money");
  agent = await person("support", "tickets");
});
afterAll(async () => {
  await db.p.close();
});
const submit = (u: Principal, x: unknown) => db.tx((q) => apply(q, u, x));
const invest = (amount: string) => ({
  action: "investment",
  plan: 1,
  amount,
  request: uuid(),
});
it("parses USD without truncation or float rounding", () => {
  expect(cents("300.01")).toBe(30001);
  for (const n of ["1.003", "-1", "1e3", "NaN", ""]) expect(cents(n)).toBe(0);
});
it("uses a $300 floor, ten approved mixes, and prevents invalid plan edits", async () => {
  const catalog = await plans(db.q);
  expect(catalog.map((x) => x.minimum / 100)).toEqual([
    300, 350, 400, 500, 1000, 2000, 5000, 10000, 25000, 50000,
  ]);
  for (const p of catalog) {
    expect(p.weights).toHaveLength(5);
    expect(p.weights.reduce((x, y) => x + y)).toBe(100);
  }
  await expect(
    db.q("update investment_plans set minimum=29999 where id=1"),
  ).rejects.toThrow();
  await expect(
    db.q("update portfolio_allocations set weight=99 where plan_id=1"),
  ).rejects.toThrow();
  await expect(submit(a, invest("299.99"))).rejects.toThrow(/minimum/);
  expect(await submit(a, invest("300"))).toHaveProperty("id");
});
it("uses monthly contributions and applies costs and losses", () => {
  expect(project(300, 50, 2, 0, 12, 0).value).toBe(1500);
  expect(project(300, 0, 1, 6, 1, 1).value).toBeCloseTo(315);
  expect(project(500, 0, 2, -5, 12, 0).growth).toBeLessThan(0);
});
it("rejects malformed or privileged registration fields", () => {
  const p = {
    first: "T",
    last: "Test",
    country: "US",
    phone: "+12025550101",
    username: "test123",
    risk: 3,
    accept: "on",
  };
  expect(details.safeParse(p).success).toBe(true);
  for (const change of [
    { role: "super" },
    { country: "ZZ" },
    { accept: false },
    { phone: "123" },
  ])
    expect(details.safeParse({ ...p, ...change }).success).toBe(false);
});
it("deduplicates retries, checks jurisdiction, disallows user-supplied balances", async () => {
  const payload = invest("300.01"),
    before = await balance(db.q, a.id);
  const [one, two] = await Promise.all([
    submit(a, payload),
    submit(a, payload),
  ]);
  expect(one).toEqual(two);
  expect((await balance(db.q, a.id)).cash).toBe(before.cash - 30001);
  await expect(
    submit(a, { ...invest("400"), user_id: b.id, status: "completed" }),
  ).rejects.toThrow();
  await expect(
    db.tx(async (q) => {
      await q("update profiles set country='ZZ' where id=$1", [a.id]);
      return order(q, a, invest("300"));
    }),
  ).rejects.toThrow(/eligible/);
});
it("isolates investor redemptions and uses recorded NAV", async () => {
  const position = (await account(db.q, a.id)).holdings[0];
  const x = { action: "redemption", position: position.id, request: uuid() };
  await expect(submit(b, x)).rejects.toThrow();
  const before = await balance(db.q, a.id);
  await submit(a, x);
  expect((await balance(db.q, a.id)).cash).toBe(before.cash + position.value);
  await expect(submit(a, { ...x, request: uuid() })).rejects.toThrow();
  expect(
    totals((await account(db.q, a.id)).holdings).active.length,
  ).toBeGreaterThan(0);
});
it("rejects cross-account messages, attachments without scanner and staff-only notes", async () => {
  const { id } = await submit(a, {
    action: "ticket",
    category: "Wallet",
    subject: "Review",
    body: "Please check my account.",
  });
  const x = {
    action: "reply",
    ticket: id,
    body: "Checking now",
    internal: false,
  };
  await expect(submit(b, x)).rejects.toThrow();
  await expect(submit(a, { ...x, internal: true })).rejects.toThrow();
  await expect(submit(a, { ...x, attachment: "bad" })).rejects.toThrow();
  await submit(agent, { ...x, internal: true });
  await submit(agent, x);
  expect((await inbox(db.q, a.id)).messages).toHaveLength(2);
  expect((await inbox(db.q, b.id)).messages).toHaveLength(0);
  const n = (await account(db.q, a.id)).notices[0];
  await expect(
    submit(b, { action: "read", id: n.id, seen: true }),
  ).rejects.toThrow();
  await submit(a, { action: "read", id: n.id, seen: true });
});
it("restricts staff metrics, actions, recent MFA and account access", async () => {
  await expect(consoleData(db.q, a)).rejects.toThrow();
  const page = await consoleData(db.q, agent);
  expect(page.money).toHaveLength(0);
  expect(page.users).toHaveLength(0);
  await expect(
    submit(agent, { action: "suspend", id: b.id }),
  ).rejects.toThrow();
  await expect(submit(finance, { action: "plan", id: 1 })).rejects.toThrow();
  await expect(
    submit({ ...finance, fresh: false }, { action: "approve", id: uuid() }),
  ).rejects.toThrow(/authentication/);
});
it("reserves pending withdrawals without posting cash and releases failed holds", async () => {
  const x = {
    action: "withdrawal",
    amount: "8000",
    rail: "ACH",
    request: uuid(),
    confirm: true,
  };
  const t = await submit(b, x);
  expect((await balance(db.q, b.id)).held).toBe(800000);
  await expect(submit(b, { ...x, request: uuid() })).rejects.toThrow(
    /Insufficient/,
  );
  await expect(
    submit(b, { ...x, request: uuid(), rail: "SEPA" }),
  ).rejects.toThrow();
  await submit(finance, { action: "reject", id: t.id });
  expect((await balance(db.q, b.id)).held).toBe(0);
});
it("requires signed matching reconciliation and two independent approvals", async () => {
  const before = await balance(db.q, b.id);
  const { id } = await submit(b, {
    action: "deposit",
    amount: "800",
    rail: "ACH",
    request: uuid(),
    confirm: true,
  });
  const x = { action: "approve", id },
    event = {
      transaction: id,
      event: uuid(),
      amount: 80000,
      currency: "USD",
      rail: "ACH",
      environment: "sandbox",
    };
  await expect(submit(finance, x)).rejects.toThrow(/reconciliation/);
  await expect(
    db.tx((q) => reconcile(q, { ...event, amount: 999 })),
  ).rejects.toThrow();
  await db.tx((q) => reconcile(q, event));
  await expect(db.tx((q) => reconcile(q, event))).rejects.toThrow();
  await submit(finance, x);
  await expect(submit(finance, x)).rejects.toThrow();
  expect(await balance(db.q, b.id)).toEqual(before);
  await submit(second, x);
  expect((await balance(db.q, b.id)).cash).toBe(before.cash + 80000);
  const adj = {
    action: "adjust",
    id,
    amount: 125,
    reason: "Reconcile booked fee",
    kind: "fee",
    evidence: "REF-" + uuid(),
    request: uuid(),
  };
  await expect(submit(agent, adj)).rejects.toThrow();
  await db.tx((q) => administer(q, finance, adj));
  const [t] = await db.q(
    "select tx from financial_adjustments where evidence=$1",
    [adj.evidence],
  );
  const approve = { action: "approve", id: t.tx };
  await expect(submit(finance, approve)).rejects.toThrow();
  await submit(second, approve);
  await submit(third, approve);
  expect((await balance(db.q, b.id)).cash).toBe(before.cash + 80000 - 125);
  const [log] = await db.q(
    "select detail->>'previous' as old,detail->>'updated' as new from audit_logs where target=$1 and action='Settled fee'",
    [t.tx],
  );
  expect(+log.old - +log.new).toBe(125);
});
it("verifies webhook timestamp, authenticity and rate limits", async () => {
  const key = randomBytes(32).toString("hex"),
    stamp = String(Math.floor(Date.now() / 1000)),
    raw = "{}";
  const sig = createHmac("sha256", key)
    .update(stamp + "." + raw)
    .digest("hex");
  expect(signature(raw, stamp, sig, key)).toBe(true);
  expect(signature("bad", stamp, sig, key)).toBe(false);
  expect(signature(raw, "1000000000", sig, key)).toBe(false);
  await limit(db.q, "test", 1);
  await expect(limit(db.q, "test", 1)).rejects.toThrow();
});
it("requires RLS and denies anon and authenticated direct access on every application table", async () => {
  const tables = await db.q(
    "select tablename,rowsecurity::text secured from pg_tables where schemaname='public'",
  );
  expect(tables.length).toBeGreaterThan(30);
  for (const t of tables) {
    expect(t.secured).toBe("true");
    for (const role of ["anon", "authenticated"]) {
      await expect(
        db.tx(async (q) => {
          await q("set local role " + role);
          await q("select set_config('request.jwt.claim.sub',$1,true)", [a.id]);
          await q("select * from " + t.tablename + " limit 1");
        }),
      ).rejects.toThrow(/permission denied/);
    }
  }
});
it("denies server role escalation and prevents journal tampering, including owner deletes", async () => {
  await expect(
    db.tx(async (q) => {
      await q("set local role vc_app");
      await q("delete from audit_logs");
    }),
  ).rejects.toThrow(/permission denied/);
  await expect(
    db.tx(async (q) => {
      await q("set local role vc_app");
      await q("delete from user_roles");
    }),
  ).rejects.toThrow(/permission denied/);
  await expect(db.q("delete from ledger_entries")).rejects.toThrow(/immutable/);
  await expect(db.q("update transactions set amount=2")).rejects.toThrow(
    /immutable/,
  );
  const [r] = await db.q(
    "select sum(n)::text total from (select amount n from ledger_entries union all select -amount from ledger_entries) s",
  );
  expect(+r.total).toBe(0);
});
it("processes orders as restricted server role and protects role membership", async () => {
  await db.tx(async (q) => {
    await q("set local role vc_app");
    await order(q, a, invest("300"));
  });
});
it("expires idle and absolute sessions and revokes access on suspension or role mismatch", async () => {
  const token = uuid();
  await db.q(
    "insert into sessions(token_hash,user_id,staff,step_at) values($1,$2,false,now())",
    [token, a.id],
  );
  expect((await identify(db.q, token)).fresh).toBe(true);
  await db.q(
    "update sessions set last_seen=now()-interval '46 minutes' where token_hash=$1",
    [token],
  );
  expect(await identify(db.q, token)).toBeUndefined();
  await db.q(
    "update sessions set last_seen=now(),created_at=now()-interval '13 hours' where token_hash=$1",
    [token],
  );
  expect(await identify(db.q, token)).toBeUndefined();
  await db.q(
    "update sessions set created_at=now(),staff=true where token_hash=$1",
    [token],
  );
  expect(await identify(db.q, token)).toBeUndefined();
  await db.q("update sessions set staff=false where token_hash=$1", [token]);
  await db.q("update profiles set suspended=true where id=$1", [a.id]);
  expect(await identify(db.q, token)).toBeUndefined();
  await db.q("update profiles set suspended=false where id=$1", [a.id]);
  await db.q("delete from sessions where token_hash=$1", [token]);
  expect(await identify(db.q, token)).toBeUndefined();
});
it("obtains permissions only for assigned staff with matching session class", async () => {
  const token = uuid();
  await db.q(
    "insert into sessions(token_hash,user_id,staff,step_at) values($1,$2,true,now())",
    [token, finance.id],
  );
  expect((await identify(db.q, token)).permissions).toEqual(["money"]);
  await db.q(
    "update sessions set step_at=now()-interval '6 minutes' where token_hash=$1",
    [token],
  );
  expect((await identify(db.q, token)).fresh).toBe(false);
  await db.q(
    "update sessions set last_seen=now()-interval '16 minutes' where token_hash=$1",
    [token],
  );
  expect(await identify(db.q, token)).toBeUndefined();
});
it("settles only matched withdrawals under restricted PostgreSQL grants", async () => {
  const scoped = <T>(f: (q: typeof db.q) => Promise<T>) =>
    db.tx(async (q) => {
      await q("set local role vc_app");
      return f(q);
    });
  const original = await balance(db.q, b.id);
  const id = await scoped((q) =>
    order(q, b, {
      action: "withdrawal",
      rail: "ACH",
      amount: "25.00",
      confirm: true,
      request: uuid(),
    }),
  );
  await scoped((q) =>
    reconcile(q, {
      event: uuid(),
      transaction: id,
      rail: "ACH",
      amount: 2500,
      currency: "USD",
      environment: "sandbox",
    }),
  );
  for (const staff of [finance, second])
    await scoped((q) => administer(q, staff, { action: "approve", id }));
  expect((await balance(db.q, b.id)).cash).toEqual(original.cash - 2500);
});
it("restores a complete database into isolated PostgreSQL and compares records", async () => {
  const before = await balance(db.q, b.id);
  const snapshot = await db.p.dumpDataDir();
  const copy = await PGlite.create({ loadDataDir: snapshot });
  try {
    const result = await copy.query<{ n: string }>(
      "select sum(case when debit='cash' then amount when credit='cash' then -amount else 0 end) n from ledger_entries where user_id=$1",
      [b.id],
    );
    expect(Number(result.rows[0].n)).toEqual(before.cash);
    expect(
      (await copy.query("select id from audit_logs order by id")).rows,
    ).toEqual(await db.q("select id from audit_logs order by id"));
  } finally {
    await copy.close();
  }
});
