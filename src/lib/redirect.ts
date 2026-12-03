import "server-only";
import { NextResponse } from "next/server";
import { db } from "./db";

function notFound(message = "This link does not exist.") {
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a}main{text-align:center}h1{font-size:4rem;margin:0;color:#4f46e5}p{color:#475569}</style>
</head><body><main><h1>404</h1><p>${message}</p></main></body></html>`;
  return new NextResponse(html, { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
}

/** Resolve a short link for a host ("" = main domain) and redirect, counting the click. */
export async function resolveShortLink(host: string, alias: string) {
  const link = await db.link.findUnique({ where: { host_alias: { host, alias } } });
  if (!link) return notFound();

  // Count the click without making the visitor wait on it.
  db.link
    .update({ where: { id: link.id }, data: { clicks: { increment: 1 }, lastClickedAt: new Date() } })
    .catch(() => {});

  return NextResponse.redirect(link.targetUrl, {
    status: 302,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function resolveCustomDomain(host: string, path: string[]) {
  const domain = await db.domain.findUnique({ where: { hostname: host } });
  if (!domain || !domain.verified) return notFound("This domain is not configured.");

  if (path.length === 0) {
    if (domain.rootRedirect) return NextResponse.redirect(domain.rootRedirect, 302);
    return notFound("Nothing here yet.");
  }
  if (path.length > 1) return notFound();
  return resolveShortLink(host, decodeURIComponent(path[0]));
}
