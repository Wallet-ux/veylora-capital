import { z } from "zod";
import type { Query } from "./database";
import type { Principal } from "./session";
import { administer, can } from "./administration";
import { startCheck } from "./identity";
import { order } from "./finance";
import { audit, ensure, notify } from "./security";
import { locales } from "./domain";
import { published } from "./release";
const content = z
  .string()
  .trim()
  .min(1)
  .max(3000)
  .refine((s) => !/[\u0000-\u0008\u000b-\u001f]|https?:\/\/|www\./i.test(s));
const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("ticket"),
    subject: content.refine((v) => v.length <= 120),
    category: z.enum(["Investing", "Wallet", "Security", "Privacy", "Other"]),
    body: content,
  }),
  z.strictObject({
    action: z.literal("reply"),
    ticket: z.uuid(),
    body: content,
    internal: z.boolean(),
    attachment: z.string().optional(),
  }),
  z.strictObject({
    action: z.literal("manage"),
    ticket: z.uuid(),
    priority: z.enum(["low", "normal", "urgent"]),
    status: z.enum(["open", "closed"]),
    assign: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("read"),
    id: z.uuid(),
    seen: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("settings"),
    locale: z.enum(locales),
    zone: z
      .string()
      .refine(
        (v) => Intl.supportedValuesOf("timeZone").includes(v) || v === "UTC",
      ),
    email: z.boolean(),
    markets: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("privacy"),
    kind: z.enum(["deletion", "export"]),
  }),
  z.strictObject({ action: z.literal("kyc") }),
]);
export const uploadsEnabled = () =>
  !!(
    process.env.SCAN_ENDPOINT?.startsWith("https://") &&
    process.env.SCAN_TOKEN &&
    process.env.DOWNLOAD_SECRET &&
    process.env.DOWNLOAD_SECRET.length >= 32
  );
async function attachment(q: Query, message: string, data: string) {
  ensure(uploadsEnabled(), "Document screening is offline.", 503);
  const match =
    /^data:(image\/png|image\/jpeg|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(
      data,
    );
  ensure(match, "Only PNG, JPEG and PDF files are supported.", 400);
  const buffer = Buffer.from(match[2], "base64"),
    mime = match[1];
  ensure(
    buffer.length <= 1048576 &&
      buffer
        .subarray(0, 8)
        .toString("hex")
        .startsWith(
          mime === "image/png"
            ? "89504e470d0a1a0a"
            : mime === "image/jpeg"
              ? "ffd8ff"
              : "255044462d",
        ),
    "Invalid file.",
    400,
  );
  const r = await fetch(process.env.SCAN_ENDPOINT!, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + process.env.SCAN_TOKEN,
      "Content-Type": mime,
    },
    body: new Uint8Array(buffer),
    signal: AbortSignal.timeout(5000),
  });
  ensure(
    r.ok && (await r.json()).clean === true,
    "Unable to clear this file.",
    400,
  );
  await q(
    "insert into attachments(message,mime,content) values($1,$2,decode($3,'base64'))",
    [message, mime, match[2]],
  );
}
export async function apply(q: Query, u: Principal, input: unknown) {
  const { action } = z.object({ action: z.string() }).parse(input);
  if (published)
    ensure(
      ![
        "deposit",
        "withdrawal",
        "investment",
        "redemption",
        "adjust",
        "approve",
        "reject",
      ].includes(action),
      "Financial transactions are disabled in the account sandbox.",
      403,
    );
  if (["investment", "deposit", "withdrawal", "redemption"].includes(action))
    return { id: await order(q, u, input) };
  if (u.staff && !["reply", "manage"].includes(action)) {
    await administer(q, u, input);
    return {};
  }
  const x = schema.parse(input);
  let target = u.id;
  if (x.action === "reply" || x.action === "manage" || x.action === "ticket") {
    ensure(!u.staff || can(u, "tickets"));
    if (x.action === "ticket") {
      const [t] = await q(
        "insert into support_tickets(user_id,category,subject) values($1,$2,$3) returning id",
        [u.id, x.category, x.subject],
      );
      target = t.id;
      await q(
        "insert into support_messages(ticket,author,body) values($1,$2,$3)",
        [target, u.id, x.body],
      );
    } else {
      const [t] = await q(
        "select * from support_tickets where id=$1 for update",
        [x.ticket],
      );
      ensure(t && (u.staff || t.user_id === u.id));
      target = x.ticket;
      if (x.action === "manage") {
        ensure(u.staff);
        await q(
          "update support_tickets set priority=$1,status=$2,assigned=case when $3 then $4 else assigned end where id=$5",
          [x.priority, x.status, x.assign, u.id, target],
        );
      } else {
        ensure(t.status === "open" && (!x.internal || u.staff));
        const [m] = await q(
          "insert into support_messages(ticket,author,body,internal) values($1,$2,$3,$4) returning id",
          [target, u.id, x.body, x.internal],
        );
        if (x.attachment) await attachment(q, m.id, x.attachment);
        if (u.staff && !x.internal)
          await notify(q, t.user_id, "Support", "New reply · " + t.subject);
      }
    }
  } else if (x.action === "read") {
    const result = await q(
      "update notifications set seen=$1 where id=$2 and user_id=$3 returning id",
      [x.seen, x.id, u.id],
    );
    ensure(result.length);
    target = x.id;
  } else if (x.action === "privacy") {
    await q("insert into privacy_requests(user_id,kind) values($1,$2)", [
      u.id,
      x.kind,
    ]);
    await notify(
      q,
      u.id,
      "Privacy",
      "Your " + x.kind + " request has been recorded for review.",
    );
  } else if (x.action === "kyc") {
    const url = await startCheck(q, u);
    if (url) return { id: u.id, url };
  } else if (x.action === "settings") {
    ensure(!x.email || !!process.env.RESEND_API_KEY);
    await q(
      "update profiles set locale=$1,timezone=$2,email_alerts=$3,market_alerts=$4 where id=$5",
      [x.locale, x.zone, x.email, x.markets, u.id],
    );
  }
  await audit(q, u.id, action, target);
  return { id: target };
}
