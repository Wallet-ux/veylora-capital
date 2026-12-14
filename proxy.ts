import { NextResponse, type NextRequest } from "next/server";
import { publicPreview, hostedSandbox } from "./lib/release";
export function proxy(request: NextRequest) {
  if (hostedSandbox && request.nextUrl.pathname === "/api/webhooks/bank")
    return new NextResponse(null, { status: 404 });
  if (publicPreview) {
    const path = request.nextUrl.pathname;
    if (
      !["GET", "HEAD"].includes(request.method) ||
      (/^\/(?:api|auth|admin|dashboard)(?:\/|$)/.test(path) &&
        path !== "/api/markets")
    ) {
      return new NextResponse(null, {
        status: 404,
        headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-store" },
      });
    }
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${process.env.NODE_ENV === "development" ? "'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ${process.env.NODE_ENV === "development" ? "ws:" : ""}; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  headers.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  if (
    /^\/(admin|dashboard|auth|api|login|register|recover|reset|onboarding|verify)/.test(
      request.nextUrl.pathname,
    )
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:webp|png|svg|woff2)$).*)",
  ],
};
