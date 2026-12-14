import { provider } from "@/lib/session";
import { NextResponse } from "next/server";
export async function GET(request: Request) {
  const url = new URL(request.url),
    code = url.searchParams.get("code");
  let target = "/login?error=callback";
  if (code && code.length < 1024)
    try {
      const auth = await provider();
      const result = await auth.exchangeCodeForSession(code);
      if (!result.error)
        target =
          url.searchParams.get("flow") === "recover" ? "/reset" : "/verify";
    } catch {}
  return NextResponse.redirect(
    new URL(target, process.env.APP_ORIGIN || "http://127.0.0.1:3000"),
  );
}
