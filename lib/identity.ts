import Stripe from "stripe";
import type { Principal } from "./session";
import type { Query } from "./database";
import { audit, ensure } from "./security";
export async function startCheck(q: Query, u: Principal) {
  ensure(!u.staff);
  await q(
    "insert into identity_verification(user_id,status) values($1,'pending') on conflict do nothing",
    [u.id],
  );
  const [v] = await q(
    "select * from identity_verification where user_id=$1 for update",
    [u.id],
  );
  if (
    v.status !== "pending" ||
    v.verified_at ||
    u.synthetic ||
    !process.env.STRIPE_IDENTITY_TEST_KEY
  )
    return;
  ensure(
    /^sk_test_/.test(process.env.STRIPE_IDENTITY_TEST_KEY) &&
      process.env.APP_ORIGIN?.startsWith("https://"),
  );
  const client = new Stripe(process.env.STRIPE_IDENTITY_TEST_KEY, {
    timeout: 6000,
    maxNetworkRetries: 0,
  });
  const sessions = client.identity.verificationSessions;
  const session = v.provider_ref
    ? await sessions.retrieve(v.provider_ref)
    : await sessions.create(
        {
          type: "document",
          return_url: process.env.APP_ORIGIN + "/dashboard/settings",
        },
        { idempotencyKey: "identity-" + u.id },
      );
  ensure(!session.livemode);
  await q(
    "update identity_verification set provider_ref=$1,verified_at=case when $2 then now() else null end where user_id=$3",
    [session.id, session.status === "verified", u.id],
  );
  await audit(q, u.id, "Sandbox identity " + session.status, u.id);
  if (
    session.url &&
    new URL(session.url).origin === "https://verify.stripe.com"
  )
    return session.url;
}
