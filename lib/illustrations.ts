import type { Plan, Point } from "./domain";
import snapshot from "./illustrations.json";
export const illustrations: Plan[] = snapshot.products;
export function illustration(id: number): Point[] {
  const values: Record<string, number[]> = snapshot.values;
  const nav = values[id] || [];
  const last = Date.parse(snapshot.ending + "T00:00:00Z");
  return nav.map((v, i) => [
    new Date(last - (nav.length - 1 - i) * 86400000).toISOString().slice(0, 10),
    v,
  ]);
}
