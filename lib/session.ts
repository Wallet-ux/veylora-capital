import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { randomBytes } from "node:crypto";
import { local, loopback, type Query } from "./database";
import { audit, ensure, hash, notify } from "./security";
export const cookie = {
  httpOnly: true,
  secure: !local,
  sameSite: "lax" as const,
  path: "/",
};
export const sessionName = local ? "vc-local" : "__Host-vc";
export async function provider() {
  const jar = await cookies();
  const url = process.env.SUPABASE_URL?.trim(),
    key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  ensure(
    !local && url?.startsWith("https://") && key,
    "Dedicated authentication is not connected.",
    503,
  );
  const auth = {
    experimental: { passkey: process.env.PASSKEYS === "enabled" },
  };
  return createServerClient(url!, key!, {
    auth,
    cookieOptions: cookie,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => {
        for (const { name, value, options } of items)
          try {
            jar.set(name, value, { ...options, ...cookie });
          } catch {
            /* Server components are read-only. */
          }
      },
    },
  }).auth;
}
import { identify } from "./principal";
export { identify, type Principal } from "./principal";
export async function current(q: Query) {
  const raw = (await cookies()).get(sessionName)?.value;
  if (!raw) return null;
  const user = await identify(q, hash(raw));
  if (!user || local !== user.synthetic || (user.synthetic && user.staff))
    return null;
  if (!local) {
    const auth = await provider();
    const { data } = await auth.getUser();
    if (data.user?.id !== user.id || !data.user.email_confirmed_at) return null;
    const aal = await auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal.data?.currentLevel !== "aal2") return null;
  }
  await q("update sessions set last_seen=now() where token_hash=$1", [
    user.token,
  ]);
  return user;
}
export async function issue(
  q: Query,
  id: string,
  staff: boolean,
  device: string,
) {
  const jar = await cookies(),
    token = randomBytes(32).toString("base64url");
  const known = await q(
    "select 1 from login_activity where user_id=$1 and device=$2 limit 1",
    [id, device],
  );
  await q(
    "insert into sessions(token_hash,user_id,staff,step_at) values($1,$2,$3,now())",
    [hash(token), id, staff],
  );
  await q("insert into login_activity(user_id,device,staff) values($1,$2,$3)", [
    id,
    device,
    staff,
  ]);
  if (!known.length || staff) {
    const msg = staff ? "Administrator sign-in" : "Sign-in from a new browser";
    await notify(q, id, "Security", msg);
    await q("insert into security_events(user_id,event) values($1,$2)", [
      id,
      msg,
    ]);
  }
  if (staff) await audit(q, id, "Admin login", id);
  jar.set(sessionName, token, { ...cookie, maxAge: staff ? 7200 : 43200 });
}
export function originOK(r: Request) {
  const origin = r.headers.get("origin") || "";
  const base = local ? new URL(r.url).origin : process.env.APP_ORIGIN?.trim();
  return (
    (local
      ? loopback(origin) && new URL(origin).host === r.headers.get("host")
      : !!base?.startsWith("https://") && origin === base) &&
    r.headers.get("content-type")?.split(";")[0] === "application/json"
  );
}
