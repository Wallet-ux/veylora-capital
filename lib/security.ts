import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Query } from "./database";
export class PolicyError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function ensure(
  ok: unknown,
  message = "Access denied.",
  status = 403,
): asserts ok {
  if (!ok) throw new PolicyError(message, status);
}
export function hash(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}
export async function audit(
  q: Query,
  actor: string | null,
  action: string,
  target: string,
  detail: object = {},
) {
  await q(
    "insert into audit_logs(actor,action,target,detail) values($1,$2,$3,$4)",
    [actor, action, target, JSON.stringify(detail)],
  );
}
export async function notify(
  q: Query,
  user: string,
  kind: string,
  body: string,
) {
  await q("insert into notifications(user_id,body,kind) values($1,$2,$3)", [
    user,
    body,
    kind,
  ]);
}
export async function limit(q: Query, scope: string, n: number) {
  const key = hash(scope);
  const [r] = await q<{ hits: number }>(
    `insert into rate_limits values($1,1,now()+ interval '1 minute') on conflict(bucket) do update set hits=case when rate_limits.ends<now() then 1 else rate_limits.hits+1 end, ends=case when rate_limits.ends<now() then now()+interval '1 minute' else rate_limits.ends end returning hits`,
    [key],
  );
  if (r.hits === n + 1)
    await q(
      "insert into security_events(event) values('Request threshold exceeded')",
    );
  ensure(r.hits <= n, "Too many requests. Wait one minute and try again.", 429);
}
export function signature(
  raw: string,
  stamp: string,
  sig: string,
  secret: string,
) {
  if (
    secret.length < 32 ||
    !/^\d{10}$/.test(stamp) ||
    Math.abs(Date.now() / 1000 - Number(stamp)) > 300 ||
    !/^([a-f0-9]{64})$/.test(sig)
  )
    return false;
  return timingSafeEqual(
    createHmac("sha256", secret)
      .update(stamp + "." + raw)
      .digest(),
    Buffer.from(sig, "hex"),
  );
}
export async function bounded(r: Request, maximum = 16384) {
  ensure(r.body, "Missing body.", 400);
  const reader = r.body.getReader(),
    parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maximum) {
      await reader.cancel();
      throw new PolicyError("Request too large.", 413);
    }
    parts.push(value);
  }
  return Buffer.concat(parts).toString();
}
