import { database } from "@/lib/database";
import { current, originOK, identify } from "@/lib/session";
import { bounded, ensure, limit, PolicyError } from "@/lib/security";
import { apply } from "@/lib/actions";
import { ZodError } from "zod";
export async function POST(r: Request) {
  try {
    ensure(originOK(r));
    const db = await database(),
      u = await current(db.q);
    ensure(u, "Your session has expired. Sign in again.", 401);
    await limit(db.q, "action" + u.id, 35);
    const data = JSON.parse(await bounded(r, 1450000));
    const result = await db.tx(async (q) => {
      const verified = await identify(q, u.token);
      ensure(verified && verified.id === u.id);
      return apply(q, verified, data);
    });
    return Response.json(result);
  } catch (e) {
    const status =
      e instanceof PolicyError
        ? e.status
        : e instanceof ZodError || e instanceof SyntaxError
          ? 400
          : 409;
    if (status === 403 || status === 409)
      try {
        await (
          await database()
        ).q("insert into security_events(event) values($1)", [
          status === 403
            ? "Access denied"
            : "Operation conflict or database error",
        ]);
      } catch {}
    return Response.json(
      {
        error:
          e instanceof PolicyError
            ? e.message
            : status === 400
              ? "Check all fields. Messages must be plain text without links."
              : "Request could not be committed. Check existing records before retrying.",
      },
      { status },
    );
  }
}
