import { database } from "@/lib/database";
import { published } from "@/lib/release";
import { bounded, ensure, signature, PolicyError } from "@/lib/security";
import { reconcile } from "@/lib/administration";
export async function POST(r: Request) {
  if (published) return new Response(null, { status: 404 });
  try {
    const raw = await bounded(r);
    ensure(
      signature(
        raw,
        r.headers.get("x-timestamp") || "",
        r.headers.get("x-signature") || "",
        process.env.BANK_WEBHOOK_SECRET || "",
      ),
    );
    await (await database()).tx((q) => reconcile(q, JSON.parse(raw)));
    return Response.json({ accepted: true });
  } catch (e) {
    return Response.json(
      { accepted: false },
      { status: e instanceof PolicyError ? e.status : 400 },
    );
  }
}
