import { series } from "@/lib/market";
import { instruments } from "@/lib/instruments";
export async function GET(r: Request) {
  const key = new URL(r.url).searchParams.get("symbol") || "";
  if (!Object.hasOwn(instruments, key))
    return Response.json(null, { status: 404 });
  return Response.json(await series(key));
}
