import { db } from "@/lib/db";
import { appHostname, normalizeHost } from "@/lib/host";

// Used by Caddy's on-demand TLS ("ask" endpoint): only issue certificates for
// the app's own hostname and verified custom domains.
export async function GET(req: Request) {
  const domain = normalizeHost(new URL(req.url).searchParams.get("domain"));
  if (!domain) return new Response("missing domain", { status: 400 });
  if (domain === appHostname()) return new Response("ok");
  const found = await db.domain.findUnique({ where: { hostname: domain }, select: { verified: true } });
  return found?.verified ? new Response("ok") : new Response("not allowed", { status: 404 });
}
