// Standalone demonstration. The DB is always a new in-memory instance.
import { embedded } from "../lib/database";
import { balance, order, seedInvestor } from "../lib/finance";
import { administer, reconcile } from "../lib/administration";
import { identify } from "../lib/principal";
import { randomUUID } from "node:crypto";
async function demo() {
  const db = await embedded();
  try {
    async function participant(staff = false) {
      const id = await db.tx(seedInvestor),
        token = randomUUID();
      if (staff) {
        await db.q("update profiles set synthetic=false where id=$1", [id]);
        await db.q("insert into user_roles values($1,'finance')", [id]);
      }
      await db.q(
        "insert into sessions(token_hash,user_id,staff,step_at) values($1,$2,$3,now())",
        [token, id, staff],
      );
      return identify(db.q, token);
    }
    const investor = await participant(),
      one = await participant(true),
      two = await participant(true);
    async function display(step: string) {
      console.log(step, await balance(db.q, investor.id));
    }
    await display("Isolated sandbox, USD cents");
    await db.tx((q) =>
      order(q, investor, {
        action: "investment",
        plan: 1,
        amount: "300",
        request: randomUUID(),
      }),
    );
    await display("Opened Essential");
    const id = await db.tx((q) =>
      order(q, investor, {
        action: "withdrawal",
        amount: "100",
        rail: "ACH",
        request: randomUUID(),
        confirm: true,
      }),
    );
    await display("Reserved withdrawal");
    await db.tx((q) =>
      reconcile(q, {
        transaction: id,
        event: randomUUID(),
        currency: "USD",
        amount: 10000,
        rail: "ACH",
        environment: "sandbox",
      }),
    );
    for (const [i, reviewer] of [one, two].entries()) {
      await db.tx((q) => administer(q, reviewer, { action: "approve", id }));
      await display("Approval " + (i + 1));
    }
    console.table(await db.q("select action,at from audit_logs order by at"));
  } finally {
    await db.p.close();
  }
}
demo().catch(() => {
  console.error("Sandbox demonstration failed.");
  process.exitCode = 1;
});
