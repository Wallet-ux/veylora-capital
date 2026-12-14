import type { Query } from "./database";
import type {
  Account,
  Holding,
  Notice,
  Profile,
  Ticket,
  Message,
  Tx,
  Point,
} from "./domain";
import { balance } from "./finance";
export async function inbox(q: Query, id: string, staff = false) {
  const [tickets, messages] = await Promise.all([
    q<Ticket>(
      "select * from support_tickets where user_id=$1 or $2 order by at desc limit 200",
      [id, staff],
    ),
    q<Message>(
      `select m.*,a.id file from support_messages m join support_tickets t on t.id=m.ticket left join attachments a on a.message=m.id where (t.user_id=$1 and not m.internal) or $2 order by m.at limit 2000`,
      [id, staff],
    ),
  ]);
  return { tickets, messages };
}
export async function account(q: Query, id: string): Promise<Account> {
  const [
    [profile],
    b,
    holdings,
    transactions,
    notices,
    tickets,
    [kyc],
    values,
    logins,
  ] = await Promise.all([
    q<Profile>(
      "select id,email,first_name,last_name,username,country,suitability,locale,timezone,synthetic,email_alerts,market_alerts from profiles where id=$1",
      [id],
    ),
    balance(q, id),
    q<Holding>(
      `select i.id,i.plan_id,i.allocation,p.name,t.amount::int,t.at,coalesce(r.amount,round(t.amount::numeric*(select nav from portfolio_valuations v where v.plan_id=i.plan_id order by day desc limit 1)/i.entry_nav))::int as value,r.id is not null as closed from investments i join transactions t on t.id=i.id join investment_plans p on p.id=i.plan_id left join transactions r on r.related=i.id and r.kind='redemption' where i.user_id=$1 order by t.at desc`,
      [id],
    ),
    q<Tx>(
      `select t.id,t.amount::int,t.kind,t.at,(select status from transaction_events where tx=t.id order by id desc limit 1) status,coalesce(d.rail,w.rail) rail from transactions t left join deposits d on d.tx=t.id left join withdrawals w on w.tx=t.id where t.user_id=$1 order by t.at desc`,
      [id],
    ),
    q<Notice>(
      "select id,kind,body,seen,at from notifications where user_id=$1 order by at desc limit 250",
      [id],
    ),
    inbox(q, id),
    q("select status from identity_verification where user_id=$1", [id]),
    q(
      `select day::text,sum(round(t.amount::numeric*v.nav/i.entry_nav)) value from investments i join transactions t on i.id=t.id join portfolio_valuations v on v.plan_id=i.plan_id and v.day>=t.at::date left join transactions r on r.related=i.id and r.kind='redemption' where i.user_id=$1 and (r.id is null or v.day<r.at::date) group by day order by day`,
      [id],
    ),
    q<{ at: string }>(
      "select at from login_activity where user_id=$1 order by at desc limit 12",
      [id],
    ),
  ]);
  return {
    profile,
    ...b,
    holdings,
    transactions,
    notices,
    ...tickets,
    verification: kyc?.status || "Not requested",
    history: values.map((v) => [v.day, +v.value / 100] as Point),
    logins,
  };
}
