import { NextResponse, type NextRequest } from "next/server";
import { isMainHost, normalizeHost } from "@/lib/host";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

/**
 * Routing by Host header:
 * - main app domain: normal app, /dashboard requires a session
 * - any other host (a user's custom domain): /f/<slug> serves forms, everything
 *   else is rewritten to /cd/<host>/<path> which resolves short links.
 */
export async function middleware(req: NextRequest) {
  const host = normalizeHost(req.headers.get("host") ?? req.headers.get("x-forwarded-host"));
  const { pathname } = req.nextUrl;

  if (!isMainHost(host)) {
    if (pathname.startsWith("/f/") || pathname.startsWith("/api/public/")) return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = `/cd/${encodeURIComponent(host)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  if (pathname.startsWith("/dashboard")) {
    const userId = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
    if (!userId) {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
