import { database, local } from "@/lib/database";
import { hash, ensure } from "@/lib/security";
import { timingSafeEqual } from "node:crypto";
import { ticker } from "@/lib/market";
import { instruments, formatPrice } from "@/lib/instruments";
// Run only from a protected scheduler. Never include transaction details in mail.
export async function POST(request: Request) {
  try {
    const secret = process.env.MAINTENANCE_SECRET;
    ensure(
      !local &&
        secret &&
        secret.length >= 32 &&
        timingSafeEqual(
          Buffer.from(hash("Bearer " + secret)),
          Buffer.from(hash(request.headers.get("authorization") || "")),
        ),
    );
  } catch {
    return new Response(null, { status: 403 });
  }
  const db = await database();
  try {
    const quotes = await ticker();
    await db.tx(async (q) => {
      await q(
        "delete from sessions where created_at<now()-interval '12 hours'",
      );
      await q("delete from rate_limits where ends<now()");
      for (const quote of quotes) {
        const [day, v] = quote.points.at(-1)!;
        const added = await q(
          "insert into market_data values($1,$2,$3,$4) on conflict do nothing returning symbol",
          [quote.key, day, v, quote.source],
        );
        if (added.length)
          await q(
            "insert into notifications(user_id,body,kind) select id,$1,'Market' from profiles where market_alerts and not suspended",
            [
              instruments[quote.key] +
                " · " +
                formatPrice(quote.key, v) +
                " · " +
                day +
                " · " +
                quote.source,
            ],
          );
      }
      const [gap] = await q(
        `select count(*) total from transactions t where exists(select 1 from transaction_events where tx=t.id and status='completed') and not exists(select 1 from ledger_entries where tx=t.id)`,
      );
      if (+gap.total > 0)
        await q(
          "insert into security_events(event) values('Ledger reconciliation requires review')",
        );
    });
    const key = process.env.RESEND_API_KEY,
      from = process.env.MAIL_FROM;
    let sent = 0;
    if (key && from) {
      const queue = await db.q(
        `select n.id,n.kind,p.email from notifications n join profiles p on p.id=n.user_id where n.emailed_at is null and not p.synthetic and not p.suspended and (p.email_alerts or n.kind='Security') and n.at>now()-interval '24 hours' order by n.at limit 25`,
      );
      for (const n of queue) {
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          redirect: "error",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
            "Idempotency-Key": n.id,
          },
          body: JSON.stringify({
            from,
            to: [n.email],
            subject: "Veylora Capital · " + n.kind,
            text:
              "There is a new " +
              n.kind.toLowerCase() +
              " notification. Sign in directly to your Veylora Capital sandbox to review it. Never share your verification codes.",
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (!r.ok) throw Error();
        await db.q("update notifications set emailed_at=now() where id=$1", [
          n.id,
        ]);
        sent++;
      }
    }
    return Response.json({ sent });
  } catch {
    return Response.json({ error: "Maintenance failed." }, { status: 503 });
  }
}
