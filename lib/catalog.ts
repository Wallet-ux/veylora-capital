import type { Query } from "./database";
import type { Plan, Point } from "./domain";
export async function plans(q: Query) {
  return q<Plan>(
    "select p.*,p.minimum::int as minimum,array_agg(a.weight order by asset_id) weights from investment_plans p join portfolio_allocations a on a.plan_id=p.id group by p.id order by p.id",
  );
}
export async function valuations(q: Query, id: number) {
  const data = await q<{ day: string; nav: number }>(
    "select day::text,nav from portfolio_valuations where plan_id=$1 order by day",
    [id],
  );
  return data.map((x) => [x.day, x.nav / 10000] as Point);
}
