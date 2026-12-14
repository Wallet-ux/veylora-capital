import { current } from "@/lib/session";
import { database } from "@/lib/database";
import { can } from "@/lib/administration";
import { uploadsEnabled } from "@/lib/actions";
import { audit, ensure } from "@/lib/security";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
export async function GET(r: Request) {
  try {
    const q = (await database()).q,
      user = await current(q);
    ensure(user && uploadsEnabled());
    const params = new URL(r.url).searchParams,
      id = z.uuid().parse(params.get("id"));
    const [file] = await q(
      `select a.mime,encode(a.content,'base64') bytes from attachments a join support_messages m on m.id=a.message join support_tickets t on t.id=m.ticket where a.id=$1 and ((t.user_id=$2 and not m.internal) or $3)`,
      [id, user.id, can(user, "tickets")],
    );
    ensure(file);
    const until = params.get("until") || String(Date.now() + 60000);
    const sig = createHmac("sha256", process.env.DOWNLOAD_SECRET!)
      .update(id + ":" + until + ":" + user.token)
      .digest("hex");
    if (!params.has("until"))
      return new Response(null, {
        status: 303,
        headers: {
          Location:
            "/api/documents?id=" + id + "&until=" + until + "&sig=" + sig,
        },
      });
    ensure(
      +until > Date.now() &&
        timingSafeEqual(Buffer.from(sig), Buffer.from(params.get("sig") || "")),
    );
    await audit(q, user.id, "Download attachment", id);
    return new Response(new Uint8Array(Buffer.from(file.bytes, "base64")), {
      headers: {
        "Content-Disposition":
          'attachment; filename="support.' +
          (file.mime === "application/pdf"
            ? "pdf"
            : file.mime === "image/png"
              ? "png"
              : "jpg") +
          '"',
        "Content-Type": "application/octet-stream",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response(null, { status: 403 });
  }
}
